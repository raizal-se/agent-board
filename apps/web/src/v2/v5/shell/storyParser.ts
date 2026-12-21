import type { v2 } from '@agent-board/model';

export type StoryBeatId = 'headline' | 'today' | 'after' | 'why-now' | 'not-doing' | 'when';

export interface StoryImage {
  alt: string;
  src: string;
  caption?: string;
}

export interface ParsedStoryBeat {
  id: StoryBeatId;
  text: string;
  image?: StoryImage;
  cites: readonly v2.SectionId[];
}

export interface ParsedStory {
  basedOn: number | null;
  beats: ParsedStoryBeat[];
}

/**
 * Contract §2 beat -> Brief section citations:
 * headline cites §1, today/after cite §2+§4, why-now cites §2, not-doing cites §6, when cites §8.
 */
export const BEAT_CITATIONS: Record<StoryBeatId, readonly v2.SectionId[]> = {
  headline: ['s1'],
  today: ['s2', 's4'],
  after: ['s2', 's4'],
  'why-now': ['s2'],
  'not-doing': ['s6'],
  when: ['s8'],
};

const BODY_BEAT_ORDER: readonly Exclude<StoryBeatId, 'headline'>[] = [
  'today',
  'after',
  'why-now',
  'not-doing',
  'when',
];

const IMG_LINE_RE = /^!\[([^\]]*)\]\(([^)]+)\)\s*$/;
/** Markdown that belongs to the prose before it: a fence, a list item, a table row or a quote. */
const CONTINUATION_RE = /^(`{3,}|~{3,}|[-*+]\s|\d+[.)]\s|\||>)/;
const ITALIC_LINE_RE = /^\*([^*]+)\*$|^_([^_]+)_$/;

interface RawBlock {
  textLines: string[];
  image?: StoryImage;
}

/**
 * Parses a story-vN.md document (contract §2) into its six beats:
 *   Based on Brief v3
 *   # Headline
 *   <today, optionally with ![alt](file.png) and italic caption>
 *   <after, optionally with ![alt](file.png) and italic caption>
 *   <why-now>
 *   <not-doing>
 *   <when>
 */
export function parseStoryMarkdown(markdown: string): ParsedStory {
  const normalized = markdown.replace(/\r\n/g, '\n').trim();
  if (!normalized) return { basedOn: null, beats: [] };

  const lines = normalized.split('\n');
  let cursor = 0;
  let basedOn: number | null = null;

  // Optional first line: "Based on Brief vN"
  const basisMatch = lines[0]?.trim().match(/^Based on Brief v(\d+)\b/i);
  if (basisMatch) {
    basedOn = Number(basisMatch[1]);
    cursor = 1;
    while (cursor < lines.length && !lines[cursor]!.trim()) cursor++;
  }

  // Headline: "# ..."
  let headlineText = '';
  if (cursor < lines.length && /^#\s+/.test(lines[cursor]!.trim())) {
    headlineText = lines[cursor]!.trim().replace(/^#\s+/, '').trim();
    cursor++;
  }

  // Split remaining lines into blank-line-separated paragraphs, attaching standalone
  // image+caption paragraphs to the preceding prose beat when appropriate.
  // A fenced block (``` or ~~~, e.g. a mermaid diagram) is one paragraph, blank lines and indentation kept.
  const rawParagraphs: string[][] = [];
  let current: string[] = [];
  let fence: string | null = null;
  for (let i = cursor; i < lines.length; i++) {
    const raw = lines[i]!;
    const line = raw.trim();
    if (fence) {
      current.push(raw);
      if (line.startsWith(fence) && line.replace(/[`~]/g, '') === '') fence = null;
      continue;
    }
    const open = line.match(/^(`{3,}|~{3,})/);
    if (open) {
      fence = open[1]!;
      current.push(line);
      continue;
    }
    if (!line) {
      if (current.length) {
        rawParagraphs.push(current);
        current = [];
      }
      continue;
    }
    current.push(line);
  }
  if (current.length) rawParagraphs.push(current);

  const blocks: RawBlock[] = [];
  for (const para of rawParagraphs) {
    const textLines: string[] = [];
    let image: StoryImage | undefined;

    for (let i = 0; i < para.length; i++) {
      const line = para[i]!;
      const imgMatch = line.match(IMG_LINE_RE);
      if (imgMatch && !image) {
        image = { alt: imgMatch[1]!.trim(), src: imgMatch[2]!.trim() };
        const nextLine = para[i + 1];
        const italicMatch = nextLine?.match(ITALIC_LINE_RE);
        if (italicMatch) {
          image.caption = (italicMatch[1] ?? italicMatch[2] ?? '').trim();
          i++;
        }
        continue;
      }
      textLines.push(line);
    }

    // Standalone image (+ optional italic caption) paragraph attaches to the previous prose block.
    if (textLines.length === 0 && image && blocks.length > 0 && !blocks[blocks.length - 1]!.image) {
      blocks[blocks.length - 1]!.image = image;
      continue;
    }

    // Standalone italic caption right after an image-bearing block attaches as its caption.
    if (
      textLines.length === 1 &&
      !image &&
      blocks.length > 0 &&
      blocks[blocks.length - 1]!.image &&
      !blocks[blocks.length - 1]!.image!.caption
    ) {
      const italicMatch = textLines[0]!.match(ITALIC_LINE_RE);
      if (italicMatch) {
        blocks[blocks.length - 1]!.image!.caption = (italicMatch[1] ?? italicMatch[2] ?? '').trim();
        continue;
      }
    }

    // A code fence, list, table or quote continues the beat before it instead of taking the next beat.
    if (!image && textLines.length > 0 && CONTINUATION_RE.test(textLines[0]!) && blocks.length > 0) {
      blocks[blocks.length - 1]!.textLines.push('', ...textLines);
      continue;
    }

    blocks.push({ textLines, image });
  }

  const beats: ParsedStoryBeat[] = [];
  if (headlineText) {
    beats.push({
      id: 'headline',
      text: headlineText,
      cites: BEAT_CITATIONS.headline,
    });
  }

  // Map up to 5 body blocks to the 5 body beats; if there are extra blocks, append to the last beat.
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]!;
    const text = block.textLines.join('\n').trim();
    if (i < BODY_BEAT_ORDER.length) {
      const id = BODY_BEAT_ORDER[i]!;
      beats.push({
        id,
        text,
        image: block.image,
        cites: BEAT_CITATIONS[id],
      });
    } else if (beats.length > 0) {
      const last = beats[beats.length - 1]!;
      if (text) last.text = last.text ? `${last.text}\n\n${text}` : text;
      if (block.image && !last.image) last.image = block.image;
    }
  }

  return { basedOn, beats };
}
