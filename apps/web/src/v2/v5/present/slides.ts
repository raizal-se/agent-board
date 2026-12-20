import { v2 } from '@agent-board/model';

export interface Slide {
  id: string;
  sectionId: v2.SectionId | null;
  kicker: string;
  title: string;
  subtitle: string;
  body: string;
  bullets: string[];
  notes: string;
  /** Strictly one of the 13 status words, or null (never set on §10 or §11). */
  status: v2.SectionStatus | v2.PlanStatusV5 | v2.StoryStatus | null;
  owner: string | null;
  openCount: number;
  kind: 'cover' | 'section' | 'plan';
}

export interface PresentationMeta {
  title: string;
  briefVersion: number;
  planStatus: v2.PlanStatusV5;
  storyHeadline: string | null;
  storyStatus: v2.StoryStatus | null;
  totalBlocks: number;
}

export interface PresentationDeck {
  meta: PresentationMeta;
  slides: Slide[];
}

const ROLE_LABELS: Record<v2.Role, string> = {
  product: 'Product',
  engineering: 'Engineering',
  qa: 'QA',
};

export function roleLabel(role: v2.Role | null): string | null {
  return role ? ROLE_LABELS[role] : null;
}

/** Strip basic inline markdown and HTML comments for clean slide/PPTX text. */
export function stripInlineMarkdown(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/(?<!\w)\*([^*]+)\*(?!\w)/g, '$1')
    .replace(/(?<!\w)_([^_]+)_(?!\w)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Split plain prose into sentences. */
export function splitSentences(text: string): string[] {
  const clean = stripInlineMarkdown(text);
  if (!clean) return [];
  return clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Extract the `# Headline` line from a story-vN.md attachment. */
export function extractStoryHeadline(markdown: string): string | null {
  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith('# ')) {
      const headline = stripInlineMarkdown(line.slice(2));
      if (headline) return headline;
    }
  }
  return null;
}

function parseSectionBody(markdown: string): { prose: string[]; bullets: string[] } {
  const proseLines: string[] = [];
  const bullets: string[] = [];
  const cleaned = markdown.replace(/<!--[\s\S]*?-->/g, '');

  for (const rawLine of cleaned.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^#{1,6}\s+/.test(line)) {
      const heading = stripInlineMarkdown(line.replace(/^#{1,6}\s+/, ''));
      if (heading) proseLines.push(heading);
      continue;
    }
    const bulletMatch = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (bulletMatch) {
      const item = stripInlineMarkdown(bulletMatch[1] ?? '');
      if (item) bullets.push(item);
      continue;
    }
    const text = stripInlineMarkdown(line);
    if (text) proseLines.push(text);
  }

  return {
    prose: splitSentences(proseLines.join(' ')),
    bullets,
  };
}

function threadPromptText(state: v2.WithV5, item: ReturnType<typeof v2.briefItems>[number]): string {
  const firstMsg = state.messages.find((m) => m.thread === item.thread.id && !m.system);
  if (firstMsg?.text.trim()) return stripInlineMarkdown(firstMsg.text);
  if (item.assumption?.text.trim()) return stripInlineMarkdown(item.assumption.text);
  if (item.thread.decision?.text.trim()) return stripInlineMarkdown(item.thread.decision.text);
  return `Question #${item.thread.number}`;
}

function citeLabel(cites: readonly v2.SectionId[]): string {
  return cites.map((id) => `§${id.slice(1)}`).join(', ');
}

/**
 * Generate the full read-only slide deck from the canonical Brief, plus the Story headline
 * and Plan Contract status. All v5 data is read via `@agent-board/model`'s `v5.ts` functions.
 */
export function buildSlides(state: v2.WithV5): PresentationDeck {
  const v5 = v2.v5State(state);
  const items = v2.briefItems(state);
  const sourceList = v2.sources(state);
  const storyList = v2.stories(state);
  const latestStory = storyList[0] ?? null;
  const storyHeadline =
    latestStory && latestStory.file.encoding === 'utf8'
      ? extractStoryHeadline(latestStory.file.content)
      : null;
  const currentStoryStatus = v2.storyStatus(state);
  const currentPlanStatus = v2.planStatusV5(state);
  const epicTitle = state.epic?.title?.trim() || 'Brief';
  const totalBlocks = items.filter((it) => it.status === 'Blocks').length;

  const meta: PresentationMeta = {
    title: epicTitle,
    briefVersion: v5.brief.version,
    planStatus: currentPlanStatus,
    storyHeadline,
    storyStatus: currentStoryStatus,
    totalBlocks,
  };

  if (v5.brief.version <= 0) {
    return { meta, slides: [] };
  }

  const blocksBySection = new Map<v2.SectionId, ReturnType<typeof v2.briefItems>>();
  for (const item of items) {
    if (item.status !== 'Blocks' || !item.section) continue;
    const list = blocksBySection.get(item.section) ?? [];
    list.push(item);
    blocksBySection.set(item.section, list);
  }

  const slides: Slide[] = [];

  // 1. Cover slide: Epic title, §2 "Problem and why now" as one line, then a status line.
  const s2First = parseSectionBody(v5.brief.sections.s2?.text ?? '').prose[0] ?? '';
  const owned = v2.BRIEF_SECTIONS.filter((d) => d.owner !== null);
  const confirmed = owned.filter((d) => v2.sectionStatus(state, d.id) === 'Confirmed').length;
  const coverStatusLine = [
    `${confirmed} of ${owned.length} confirmed`,
    totalBlocks > 0 ? `${totalBlocks} open question${totalBlocks === 1 ? '' : 's'}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const coverNotesParts = [
    `Epic: ${epicTitle}`,
    `Brief v${v5.brief.version} · Plan: ${currentPlanStatus}`,
    storyHeadline || currentStoryStatus
      ? `Story: ${[storyHeadline, currentStoryStatus].filter(Boolean).join(' · ')}`
      : null,
    totalBlocks > 0
      ? `${totalBlocks} open blocking question${totalBlocks === 1 ? '' : 's'} remain.`
      : 'No open blocking questions.',
  ].filter(Boolean);

  slides.push({
    id: 'cover',
    sectionId: null,
    kicker: `Brief v${v5.brief.version}`,
    title: epicTitle,
    subtitle: s2First,
    body: coverStatusLine,
    bullets: [],
    notes: coverNotesParts.join('\n'),
    status: currentPlanStatus,
    owner: null,
    // The open-question count is part of the cover status line, not a separate badge.
    openCount: 0,
    kind: 'cover',
  });

  // 2. Brief section slides (§1–§11 in canonical order, 1–2 slides per section)
  for (const def of v2.BRIEF_SECTIONS) {
    const owner = roleLabel(def.owner);
    const status = def.owner ? v2.sectionStatus(state, def.id) : null;
    const kicker = owner ? `§${def.n} · ${owner}` : `§${def.n} · ${def.title}`;
    const sectionBlocks = blocksBySection.get(def.id) ?? [];

    if (def.id === 's10') {
      const openOrAssumed = items.filter((it) => it.status === 'Blocks' || it.status === 'Assumed');
      const bulletLines = openOrAssumed.map((it) => {
        const text = threadPromptText(state, it);
        const secTag = it.section ? `§${it.section.slice(1)} · ` : '';
        if (it.status === 'Assumed' && it.assumption) {
          return `${secTag}${it.status}: ${stripInlineMarkdown(it.assumption.text)} (${it.assumption.owner})`;
        }
        return `${secTag}${it.status}: ${text}`;
      });
      const notes = openOrAssumed.length
        ? `Open and assumed items (${totalBlocks} Blocks):\n${bulletLines.map((b) => `- ${b}`).join('\n')}`
        : 'Every unclear item has been answered.';
      slides.push({
        id: 's10-1',
        sectionId: 's10',
        kicker,
        title: def.title,
        subtitle: openOrAssumed.length
          ? `${totalBlocks} blocking · ${openOrAssumed.length} total`
          : 'No open questions.',
        body: openOrAssumed.length ? '' : 'Every unclear item has been answered.',
        bullets: bulletLines.slice(0, 6),
        notes,
        status: null,
        owner: null,
        openCount: totalBlocks,
        kind: 'section',
      });
      if (bulletLines.length > 6) {
        slides.push({
          id: 's10-2',
          sectionId: 's10',
          kicker: `${kicker} · Continued`,
          title: `${def.title} (continued)`,
          subtitle: `${totalBlocks} blocking · ${openOrAssumed.length} total`,
          body: '',
          bullets: bulletLines.slice(6, 12),
          notes,
          status: null,
          owner: null,
          openCount: totalBlocks,
          kind: 'section',
        });
      }
      continue;
    }

    if (def.id === 's11') {
      const checkedCount = sourceList.filter((s) => s.status === 'Checked').length;
      const bulletLines = sourceList.map((s) => `${s.file.name} (${s.status})`);
      const notes = sourceList.length
        ? `${checkedCount} Checked, ${sourceList.length - checkedCount} Not checked.`
        : 'No Workshop sources attached.';
      slides.push({
        id: 's11-1',
        sectionId: 's11',
        kicker,
        title: def.title,
        subtitle: `${sourceList.length} Workshop source${sourceList.length === 1 ? '' : 's'}`,
        body: sourceList.length ? '' : 'No Workshop sources attached.',
        bullets: bulletLines.slice(0, 6),
        notes,
        status: null,
        owner: null,
        openCount: sectionBlocks.length,
        kind: 'section',
      });
      if (bulletLines.length > 6) {
        slides.push({
          id: 's11-2',
          sectionId: 's11',
          kicker: `${kicker} · Continued`,
          title: `${def.title} (continued)`,
          subtitle: `${sourceList.length} Workshop sources`,
          body: '',
          bullets: bulletLines.slice(6, 12),
          notes,
          status: null,
          owner: null,
          openCount: sectionBlocks.length,
          kind: 'section',
        });
      }
      continue;
    }

    const sectionData = v5.brief.sections[def.id];
    const rawText = sectionData?.text ?? '';
    const parsed = parseSectionBody(rawText);

    const primaryBody = parsed.prose.slice(0, 2).join(' ');
    const allBullets =
      parsed.bullets.length > 0 ? parsed.bullets : parsed.prose.slice(2);
    const firstSlideBullets = allBullets.slice(0, 5);
    const overflowBullets = allBullets.slice(5, 11);

    const noteLines = [
      owner && status ? `Owner: ${owner} · Status: ${status}` : null,
      rawText.trim() ? stripInlineMarkdown(rawText) : 'No content yet.',
      sectionBlocks.length
        ? `Open blocking questions on §${def.n}:\n${sectionBlocks
            .map((b) => `- ${threadPromptText(state, b)}`)
            .join('\n')}`
        : null,
    ].filter(Boolean);
    const notes = noteLines.join('\n\n');

    slides.push({
      id: `${def.id}-1`,
      sectionId: def.id,
      kicker,
      title: def.title,
      subtitle: owner ?? '',
      body: primaryBody || (firstSlideBullets.length ? '' : 'No content yet.'),
      bullets: firstSlideBullets,
      notes,
      status,
      owner,
      openCount: sectionBlocks.length,
      kind: 'section',
    });

    if (def.id === 's9') {
      const namedAssumptions = v5.assumptions.map(
        (a) => `${stripInlineMarkdown(a.text)} — ${a.owner}`,
      );
      if (namedAssumptions.length > 0) {
        slides.push({
          id: 's9-2',
          sectionId: 's9',
          kicker: `${kicker} · Owners`,
          title: `${def.title} — Named owners`,
          subtitle: `${namedAssumptions.length} recorded assumption${namedAssumptions.length === 1 ? '' : 's'}`,
          body: '',
          bullets: namedAssumptions.slice(0, 6),
          notes: `Named assumption owners:\n${namedAssumptions.map((a) => `- ${a}`).join('\n')}`,
          status,
          owner,
          openCount: sectionBlocks.length,
          kind: 'section',
        });
      } else if (overflowBullets.length > 0) {
        slides.push({
          id: 's9-2',
          sectionId: 's9',
          kicker: `${kicker} · Continued`,
          title: `${def.title} (continued)`,
          subtitle: owner ?? '',
          body: '',
          bullets: overflowBullets,
          notes,
          status,
          owner,
          openCount: sectionBlocks.length,
          kind: 'section',
        });
      }
    } else if (overflowBullets.length > 0) {
      slides.push({
        id: `${def.id}-2`,
        sectionId: def.id,
        kicker: `${kicker} · Continued`,
        title: `${def.title} (continued)`,
        subtitle: owner ?? '',
        body: '',
        bullets: overflowBullets,
        notes,
        status,
        owner,
        openCount: sectionBlocks.length,
        kind: 'section',
      });
    }
  }

  // 3. Plan Contract summary slide (all 7 dimensions)
  const partSummaries = v2.PLAN_PARTS.map((part) => {
    const info = v2.partStatus(state, part.id);
    const cites = citeLabel(part.cites);
    const versionSuffix = info.agreedVersion != null ? ` (v${info.agreedVersion})` : '';
    return {
      bullet: `${part.title} (${cites}) — ${info.status}${versionSuffix}`,
      note: `${part.title}: ${info.status}${info.product ? ` · Product: ${info.product.person}` : ''}${info.engineering ? ` · Engineering: ${info.engineering.person}` : ''}`,
    };
  });

  slides.push({
    id: 'plan-summary',
    sectionId: null,
    kicker: 'Plan',
    title: 'Plan Contract',
    subtitle: `Brief v${v5.brief.version}`,
    body: '',
    bullets: partSummaries.map((p) => p.bullet),
    notes: [`Plan: ${currentPlanStatus}`, ...partSummaries.map((p) => `- ${p.note}`)].join('\n'),
    status: currentPlanStatus,
    owner: null,
    openCount: totalBlocks,
    kind: 'plan',
  });

  return { meta, slides };
}
