/**
 * Sentence- and word-level LCS diff for Brief section proposals.
 * Ported from apps/web/prototype/v5/brief/index.js (`textDiff`).
 */

export interface WordDiffPart {
  op: '=' | '+' | '-';
  text: string;
}

export type DiffBlock =
  | { kind: 'same'; text: string }
  | { kind: 'del'; text: string }
  | { kind: 'add'; text: string }
  | { kind: 'chg'; parts: WordDiffPart[] };

function lcsOps(a: string[], b: string[]): Array<['=' | '+' | '-', string]> {
  const n = a.length;
  const m = b.length;
  const d: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    const row = d[i]!;
    const nextRow = d[i + 1]!;
    for (let j = m - 1; j >= 0; j--) {
      row[j] = a[i] === b[j] ? nextRow[j + 1]! + 1 : Math.max(nextRow[j]!, row[j + 1]!);
    }
  }
  const ops: Array<['=' | '+' | '-', string]> = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      ops.push(['=', a[i]!]);
      i++;
      j++;
    } else if (j < m && (i >= n || d[i]![j + 1]! >= d[i + 1]![j]!)) {
      ops.push(['+', b[j++]!]);
    } else {
      ops.push(['-', a[i++]!]);
    }
  }
  return ops;
}

function mergeParts(ops: Array<['=' | '+' | '-', string]>): WordDiffPart[] {
  const merged: WordDiffPart[] = [];
  for (const [op, text] of ops) {
    const prev = merged[merged.length - 1];
    if (prev && prev.op === op) {
      prev.text += text;
    } else {
      merged.push({ op, text });
    }
  }
  return merged;
}

function wordDiff(a: string, b: string): { parts: WordDiffPart[]; changed: number; words: number } {
  const ops = lcsOps(a.split(/(\s+)/), b.split(/(\s+)/));
  const changed = ops.filter(([o, t]) => o !== '=' && t.trim().length > 0).length;
  const words = Math.max(a.trim().split(/\s+/).length, b.trim().split(/\s+/).length);
  return { parts: mergeParts(ops), changed, words };
}

function splitSentences(text: string): string[] {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const matches = raw.match(/[^.!?\n]+(?:[.!?]+(?=\s|$)["”’)]*|$)/g);
  return (matches ?? [raw]).map((x) => x.trim()).filter(Boolean);
}

/**
 * Produces a structured sentence/word diff between `before` and `after`.
 * Small sentence edits render inline (`chg`); larger rewrites render as `del` + `add`.
 */
export function diffParagraphs(before: string, after: string): DiffBlock[] {
  const aSents = splitSentences(before);
  const bSents = splitSentences(after);
  if (!aSents.length && !bSents.length) return [];

  const ops = lcsOps(aSents, bSents);
  const out: DiffBlock[] = [];
  let same: string[] = [];
  let dels: string[] = [];
  let adds: string[] = [];

  const flushSame = () => {
    if (same.length) {
      out.push({ kind: 'same', text: same.join(' ') });
      same = [];
    }
  };

  const flushRun = () => {
    const k = Math.min(dels.length, adds.length);
    const maxLen = Math.max(dels.length, adds.length);
    for (let i = 0; i < maxLen; i++) {
      const w = i < k ? wordDiff(dels[i]!, adds[i]!) : null;
      if (w && w.changed <= 6 && w.changed <= w.words * 0.35) {
        out.push({ kind: 'chg', parts: w.parts });
      } else {
        if (i < dels.length) out.push({ kind: 'del', text: dels[i]! });
        if (i < adds.length) out.push({ kind: 'add', text: adds[i]! });
      }
    }
    dels = [];
    adds = [];
  };

  for (const [op, sentence] of ops) {
    if (op === '=') {
      flushRun();
      same.push(sentence);
    } else {
      flushSame();
      if (op === '-') dels.push(sentence);
      else adds.push(sentence);
    }
  }
  flushRun();
  flushSame();
  return out;
}
