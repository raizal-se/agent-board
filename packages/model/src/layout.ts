import type * as Y from 'yjs';
import type { Layout } from './index';
import type { FileType } from './items';

/**
 * Sizes that the page and the CLI share. The page puts the cards of a frame in its slice columns
 * (design 16.3); a card has no free place. A note keeps its place, relative to its frame or the
 * board.
 */
export const BLOCK_W = 520;
/** A card grows to its content up to this; past it, the content scrolls inside the card. */
export const CARD_MAX_H = 1400;
export const CARD_MIN_H = 160;
export const STICKY_W = 200;
export const STICKY_H = 160;
/** Between two frames. */
export const FRAME_GAP = 400;

export function layoutMap(doc: Y.Doc): Y.Map<Layout> {
  return doc.getMap<Layout>('layout');
}

/** Roughly how tall a card is for this file, before the page measures it. */
export function estimateCardH(type: FileType, text: string): number {
  const chrome = 104;
  if (type === 'html') return Math.min(CARD_MAX_H, chrome + 560);
  let h = chrome + 24;
  for (const line of text.split('\n')) {
    const t = line.trim();
    h += t === '' ? 10 : t.startsWith('#') ? 40 : Math.ceil(t.length / 72) * 22;
  }
  return Math.max(CARD_MIN_H, Math.min(CARD_MAX_H, Math.round(h)));
}
