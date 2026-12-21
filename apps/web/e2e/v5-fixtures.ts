import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { v2 } from '@agent-board/model';
import * as Y from 'yjs';
import { startLocalNostrRelay, type LocalRelay } from '../../../packages/sync/src/testing/local-nostr-relay';
import { startWait, type RunningWait } from './cli';
import { HostCli, startApp, type Proc } from './peers';

/**
 * v5 e2e fixtures (lane G). Everything is seeded the way people and agents really do it:
 * - the board is a fresh v2 epic in the host's folder (no Brief, no records);
 * - agent output (workshop-brief-vN.md, story-vN.md, sources) is a file the host's agent writes
 *   into `<folder>/brief-attachments/`, which the CLI imports as an epic attachment;
 * - other people join with a personal invite (`agent-board invite --for <name> --side <side>`)
 *   opened in their own browser, so the name and side come from the ticket.
 *
 * People records (Confirm, Checked, Assumed, Agree) are only ever made in the UI by the person.
 * Every UI selector lives in this file, so when lanes D/E/F/P land, the tests adjust here.
 *
 * Spec: docs/plan/v5-integration-contract.md, docs/plan/v5-rubric.md.
 */

const BIN = fileURLToPath(new URL('../../cli/bin/agent-board.mjs', import.meta.url));
export const SIZE = { width: 1440, height: 900 };
export const EPIC_TITLE = 'Planning pipeline';

/** Rubric demo people (Q17). Ines is the host (Product) and owns the agent folder. */
export const PEOPLE = {
  Ines: 'product',
  Theo: 'engineering',
  Kai: 'engineering',
  Lena: 'qa',
} as const;
export type PersonName = keyof typeof PEOPLE;
export type Side = (typeof PEOPLE)[PersonName];

// ---------- Brief markdown, as an agent writes it (contract §2) ----------

export type SectionTexts = Partial<Record<v2.SectionId, string>>;
export type ChangeKind = 'wording' | 'meaning';

/** Agent's first draft: every owned section with plain, recognisable text. */
export const DRAFT_V1: Record<v2.SectionId, string> = {
  s1: 'Everyone who opens the Epic sees all the work waiting for them.',
  s2: 'Theo misses review requests because the For you badge only counts some rows. The Q3 planning cycle starts in two weeks.',
  s3: 'Product, Engineering and QA leads see every action waiting on them in one list.',
  s4: 'Theo opens the Epic at 9:10, sees For you 3, and clicks straight to the first row.',
  s5: 'Count For you rows in the model from the same reads the pages use; no new storage.',
  s6: 'In: For you rows for every role.\nOut: email or push notifications.',
  s7: 'Every action waiting on a person shows in their For you list within one second.',
  s8: 'Ship by 30 January, Theo and Kai responsible.',
  s9: 'People open the board at least once a day.',
  s10: '',
  s11: 'requirements.md',
};

/** Render "# Title / ## N. Title" markdown. `changes` adds `<!-- change: … -->` markers. */
export function briefDraftMarkdown(texts: SectionTexts, changes: Partial<Record<v2.SectionId, ChangeKind>> = {}, title = EPIC_TITLE): string {
  const out = [`# ${title}`];
  for (const s of v2.BRIEF_SECTIONS) {
    out.push(`## ${s.n}. ${s.title}`);
    const kind = changes[s.id];
    if (kind) out.push(`<!-- change: ${kind} -->`);
    const text = texts[s.id];
    if (text) out.push(text);
  }
  return out.join('\n') + '\n';
}

/** A story-vN.md as the agent writes it for UPDATE STORY (contract §2). `repeatOpening` reuses the today beat's opening in the after beat. */
export function storyMarkdown(
  basedOn: number,
  headline = 'Everyone who opens the Epic sees all the work waiting for them',
  o: { repeatOpening?: boolean; rich?: boolean } = {},
): string {
  if (o.rich) return [
    `Based on Brief v${basedOn}`,
    `# ${headline}`,
    '',
    'At 9:10 on Monday Theo opens the Epic and the badge says **3**, but these are missing:',
    '',
    '- the review Lena asked for',
    '- the sign-off from sales',
    '',
    'After the change the badge says 4, and the review Lena asked for is the first row.',
    '',
    '```mermaid',
    'flowchart LR',
    '  Ask[Lena asks] --> Row[First row]',
    '',
    '  Row --> Done[Theo reviews]',
    '```',
    '',
    'The next planning cycle starts in two weeks and reviews slip without it.',
    '',
    'Email and push notifications stay as they are.',
    '',
    'It ships by 30 January.',
    '',
  ].join('\n');
  return [
    `Based on Brief v${basedOn}`,
    `# ${headline}`,
    'At 9:10 on Monday Theo opens the Epic and the badge says 3, but the review Lena asked for is not in the list.',
    o.repeatOpening
      ? 'At 9:10 on Monday Theo opens the Epic, the badge says 4, and the review Lena asked for is the first row.'
      : 'After the change the badge says 4, and the review Lena asked for is the first row.',
    'The next planning cycle starts in two weeks and reviews slip without it.',
    'Email and push notifications stay as they are.',
    'It ships by 30 January.',
    '',
  ].join('\n');
}

export const SOURCE_REQUIREMENTS = '# Requirements\n\nFor you must count every action waiting on a person.\n';

// ---------- Board seed ----------

/** A fresh v2 epic with no Brief and no records, saved where `watch` loads it. */
export function seedFreshEpic(folder: string, title = EPIC_TITLE): void {
  const doc = v2.createEpicDoc({ title, problem: '', goal: '', limits: '', customerVoice: null }, { id: `v5-e2e-${Date.now()}` });
  const dir = join(folder, '.agent-board');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'board.ydoc'), Buffer.from(Y.encodeStateAsUpdate(doc)));
  doc.destroy();
}

// ---------- The team: relay, web app, host CLI (Ines), browser peers ----------

export class V5Team {
  relay!: LocalRelay;
  app!: Proc & { url: string };
  host!: HostCli;
  readonly errors: string[] = [];
  private readonly contexts: BrowserContext[] = [];
  private readonly pages = new Map<PersonName, Page>();

  private constructor(private readonly browser: Browser) {}

  /** Start relay + app + Ines's CLI on a fresh epic, with `sources` already in the folder. */
  static async start(browser: Browser, opts: { sources?: Record<string, string> } = {}): Promise<V5Team> {
    const t = new V5Team(browser);
    t.relay = await startLocalNostrRelay();
    t.app = await startApp();
    t.host = new HostCli(t.relay.url, `${t.app.url}/`, 'product', 'Ines');
    mkdirSync(t.host.folder, { recursive: true });
    seedFreshEpic(t.host.folder);
    for (const [name, text] of Object.entries(opts.sources ?? { 'requirements.md': SOURCE_REQUIREMENTS })) t.host.write(`brief-attachments/${name}`, text);
    t.host.invite();
    await t.host.start();
    return t;
  }

  /** A personal invite link for a person (side from PEOPLE; `qa` needs lane B). */
  inviteLink(name: Exclude<PersonName, 'Ines'>): string {
    const out = execFileSync(process.execPath, [BIN, 'invite', this.host.folder, '--app-url', `${this.app.url}/`, '--for', name, '--side', PEOPLE[name]], {
      env: { ...process.env, AGENT_BOARD_HOME: this.host.home, AGENT_BOARD_RELAYS: this.relay.url },
      encoding: 'utf8',
    });
    return out.split('\n')[0]!.trim();
  }

  /** The person's page on the Epic (Ines: her CLI's board; others: joined with a personal invite). */
  async page(name: PersonName): Promise<Page> {
    const have = this.pages.get(name);
    if (have) return have;
    const ctx = await this.browser.newContext({ viewport: SIZE });
    this.contexts.push(ctx);
    await ctx.addInitScript((url) => {
      if (window === window.top) localStorage.setItem('agent-board:relays', url);
    }, this.relay.url);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => this.errors.push(`${name}: ${e.message}`));
    await p.goto(name === 'Ines' ? this.host.url : this.inviteLink(name));
    await expect(sidebar(p)).toBeVisible({ timeout: 40_000 });
    this.pages.set(name, p);
    return p;
  }

  // ----- The host's agent (writes files the way `agent-board wait` tells it to) -----

  /** Agent writes `brief-attachments/workshop-brief-vN.md`. */
  agentWritesDraft(n: number, texts: SectionTexts, changes: Partial<Record<v2.SectionId, ChangeKind>> = {}): string {
    const name = `workshop-brief-v${n}.md`;
    this.host.write(`brief-attachments/${name}`, briefDraftMarkdown(texts, changes));
    return name;
  }

  /** Agent writes `brief-attachments/story-vN.md`. */
  agentWritesStory(n: number, basedOn: number, headline?: string, o: { repeatOpening?: boolean; rich?: boolean } = {}): string {
    const name = `story-v${n}.md`;
    this.host.write(`brief-attachments/${name}`, storyMarkdown(basedOn, headline, o));
    return name;
  }

  /** `agent-board wait` on Ines's folder, as her agent runs it (needs her device key). */
  agentWait(args: string[] = []): RunningWait {
    process.env.AGENT_BOARD_HOME = this.host.home;
    process.env.AGENT_BOARD_RELAYS = this.relay.url;
    return startWait({ folder: this.host.folder } as Parameters<typeof startWait>[0], args);
  }

  /** A person adds or revises a Workshop source from their folder. */
  writeSource(name: string, text: string): void {
    this.host.write(`brief-attachments/${name}`, text);
  }

  async stop(): Promise<void> {
    for (const c of this.contexts) await c.close().catch(() => {});
    await this.host?.stop();
    await this.app?.stop();
    await this.relay?.close();
  }
}

// ---------- Selectors (contract §6 names, §4 status words) ----------

export type Place = 'Story' | 'Workshop' | 'Brief' | 'Plan';
export const PLACES: readonly Place[] = ['Story', 'Workshop', 'Brief', 'Plan'];

function esc(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The app sidebar: exactly Story · Workshop · Brief · Plan. */
export function sidebar(page: Page): Locator {
  return page.getByRole('navigation').filter({ has: page.getByText('Workshop', { exact: true }) }).first();
}

export function sidebarEntry(page: Page, place: Place): Locator {
  const nav = sidebar(page);
  return nav.getByRole('link', { name: place, exact: true }).or(nav.getByRole('button', { name: place, exact: true })).first();
}

export async function go(page: Page, place: Place): Promise<void> {
  await sidebarEntry(page, place).click();
}

/** Header "For you" control (button or link), with its count. */
export function forYouButton(page: Page): Locator {
  return page.getByRole('button', { name: /^For you/ }).or(page.getByRole('link', { name: /^For you/ })).first();
}

/** The open For you list (dialog, popover or panel). */
export function forYouList(page: Page): Locator {
  return page.getByRole('dialog', { name: /For you/ }).or(page.getByRole('region', { name: /For you/ })).first();
}

export async function openForYou(page: Page): Promise<Locator> {
  await forYouButton(page).click();
  const list = forYouList(page);
  await expect(list).toBeVisible();
  return list;
}

/** The Brief section block for `id`, found by its "N. Title" heading (innermost container). */
export function briefSection(page: Page, id: v2.SectionId): Locator {
  return page.getByTestId(`brief-section-${id}`).last();
}

/** The one status word shown on a section / part / item. */
export function statusWord(scope: Locator, word: v2.SectionStatus | v2.PartStatus | v2.ItemStatus | v2.SourceStatus | v2.StoryStatus): Locator {
  return scope.getByText(word, { exact: true }).first();
}

export function confirmButton(section: Locator): Locator {
  return section.getByRole('button', { name: /^Confirm\b/ });
}

export async function confirm(page: Page, id: v2.SectionId): Promise<void> {
  const s = briefSection(page, id);
  await s.scrollIntoViewIfNeeded();
  await confirmButton(s).click();
  await expect(statusWord(s, 'Confirmed')).toBeVisible();
}

/** Owner edits a section. `wordingOnly` ticks "Wording only". */
export async function editSection(page: Page, id: v2.SectionId, text: string, wordingOnly: boolean): Promise<void> {
  const s = briefSection(page, id);
  await s.scrollIntoViewIfNeeded();
  await s.getByRole('button', { name: 'Edit', exact: true }).click();
  await s.getByRole('textbox').first().fill(text);
  const box = s.getByRole('checkbox', { name: /Wording only/ });
  if (wordingOnly) await box.check();
  else if (await box.count()) await box.uncheck();
  await s.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(s.getByText(text.split('\n')[0]!)).toBeVisible();
}

/** "Brief vN" shown on the Brief page. */
export function briefVersion(page: Page, n: number): Locator {
  return page.getByText(new RegExp(`\\bBrief v${n}\\b|\\bv${n}\\b`)).first();
}

/** Raise a Blocks question on a section from the Brief. Returns the question's row locator. */
export async function raiseQuestion(page: Page, id: v2.SectionId, text: string): Promise<Locator> {
  const s = briefSection(page, id);
  await s.scrollIntoViewIfNeeded();
  await s.getByRole('button', { name: /Raise question/ }).click();
  await s.getByRole('textbox', { name: /question/i }).fill(text);
  await s.getByRole('button', { name: /^(Raise|Add|Save)( question)?$/ }).click();
  return openQuestion(page, text);
}

/** A question row in §10 Open questions. */
export function openQuestion(page: Page, text: string): Locator {
  return briefSection(page, 's10').locator('[data-item]').filter({ hasText: text }).first();
}

/** The Plan page's dimension (part) node for `id`, by its title. */
export function planPart(page: Page, id: v2.PartId): Locator {
  const def = v2.PLAN_PARTS.find((p) => p.id === id)!;
  const head = page.getByRole('heading', { name: def.title, exact: true }).or(page.getByText(def.title, { exact: true }));
  return page.locator('[data-part], [data-dimension], section, article, [role=group], [role=region]').filter({ has: head }).last();
}

/** Plan header status ("Plan" + Draft · Agreed · Changed). */
export function planHeader(page: Page): Locator {
  return page.getByRole('banner').or(page.locator('header')).filter({ hasText: /Draft|Agreed|Changed/ }).last();
}

export function agreeAs(page: Page, side: 'Product' | 'Engineering'): Locator {
  return page.getByRole('button', { name: `Agree as ${side}`, exact: true });
}

/** Story page status bar (Up to date · Out of date, Based on Brief vN, Update Story). */
export function storyStatusBar(page: Page): Locator {
  return page.getByText(/Up to date|Out of date/).first();
}

export function updateStoryButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Update Story', exact: true });
}

/** The 13 status words (contract §4). */
export const STATUS_WORDS = ['Draft', 'Confirmed', 'Changed', 'Agreed', 'Blocks', 'Assumed', 'Answered', 'Checked', 'Not checked', 'Up to date', 'Out of date'] as const;
/** Words the UI must never show as status (contract §4). */
export const BANNED_STATUS = ['Saved', 'Generated', 'Connected', 'Pending', 'Ready', 'Published', 'Approved', 'In review'] as const;

// ---------- Journeys used as setup by several specs ----------

/** Agent writes draft v1 and Ines adopts it as Brief v1. Returns Ines's page on the Brief. */
export async function adoptFirstDraft(team: V5Team, texts: SectionTexts = DRAFT_V1): Promise<Page> {
  const ines = await team.page('Ines');
  team.agentWritesDraft(1, texts);
  await go(ines, 'Brief');
  const adopt = ines.getByRole('button', { name: /Adopt|Use as Brief|Use this draft/ });
  await expect(adopt).toBeVisible({ timeout: 30_000 });
  await adopt.click();
  await expect(briefSection(ines, 's1')).toContainText(texts.s1 ?? '', { timeout: 15_000 });
  return ines;
}

/** Ines confirms every Product section; Theo §5 §8; Lena §7. Opens Theo and Lena. */
export async function confirmAll(team: V5Team): Promise<{ ines: Page; theo: Page; lena: Page }> {
  const ines = await team.page('Ines');
  const theo = await team.page('Theo');
  const lena = await team.page('Lena');
  await go(ines, 'Brief');
  for (const s of v2.BRIEF_SECTIONS.filter((d) => d.owner === 'product')) await confirm(ines, s.id);
  await go(theo, 'Brief');
  await confirm(theo, 's5');
  await confirm(theo, 's8');
  await go(lena, 'Brief');
  await confirm(lena, 's7');
  return { ines, theo, lena };
}

/** Pick a person in an owner <select> whose option text starts with their name ("Theo · Engineering"). */
export async function selectPerson(select: Locator, name: string): Promise<void> {
  const value = await select.locator('option').filter({ hasText: new RegExp(`^\\s*${esc(name)}\\b`) }).first().getAttribute('value');
  await select.selectOption(value ?? name);
}
