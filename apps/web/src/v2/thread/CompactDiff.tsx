import { lineDiff, type DiffRow } from '@agent-board/model';
import './thread.css';

/** One line to show, or a run of hidden unchanged lines. */
export type CompactItem =
  | { kind: 'same'; text: string }
  | { kind: 'removed'; text: string }
  | { kind: 'added'; text: string }
  | { kind: 'changed'; left: string; right: string }
  | { kind: 'gap'; count: number };

/**
 * Only the changed lines, with `context` unchanged lines around each change; every other run of
 * unchanged lines becomes one "N unchanged lines" item.
 */
export function compactRows(rows: readonly DiffRow[], context = 1): CompactItem[] {
  const keep = rows.map((r) => r.kind !== 'same');
  const near = rows.map((_, i) => {
    for (let d = -context; d <= context; d++) if (keep[i + d]) return true;
    return false;
  });
  const items: CompactItem[] = [];
  let hidden = 0;
  rows.forEach((r, i) => {
    if (!near[i]) {
      hidden += 1;
      return;
    }
    if (hidden > 0) items.push({ kind: 'gap', count: hidden });
    hidden = 0;
    if (r.kind === 'same') items.push({ kind: 'same', text: r.right });
    else if (r.kind === 'removed') items.push({ kind: 'removed', text: r.left });
    else if (r.kind === 'added') items.push({ kind: 'added', text: r.right });
    else items.push({ kind: 'changed', left: r.left, right: r.right });
  });
  if (hidden > 0) items.push({ kind: 'gap', count: hidden });
  return items;
}

const TOKEN = /\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu;

/**
 * Splits two versions of a line into common start, changed middle and common end, by words, so
 * "Pay for your oder" -> "Pay for your order" marks only "oder" and "order".
 */
export function wordChange(left: string, right: string): { start: string; left: string; right: string; end: string } {
  const a = left.match(TOKEN) ?? [];
  const b = right.match(TOKEN) ?? [];
  let s = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let e = 0;
  while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  return {
    start: a.slice(0, s).join(''),
    left: a.slice(s, a.length - e).join(''),
    right: b.slice(s, b.length - e).join(''),
    end: a.slice(a.length - e).join(''),
  };
}

/** Long unchanged text around a word change is cut to its last / first few characters. */
const KEEP = 28;
function cutStart(text: string): string {
  const t = text.replace(/^\s+/, '');
  return t.length > KEEP ? `…${t.slice(t.length - KEEP)}` : t;
}
function cutEnd(text: string): string {
  return text.length > KEEP ? `${text.slice(0, KEEP)}…` : text;
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** A compact unified diff: changed lines with a line of context, changed words marked. */
export function CompactDiff({ before, after, context = 1 }: { before: string; after: string; context?: number }) {
  const items = compactRows(lineDiff(before, after), context);
  if (!items.some((it) => it.kind !== 'same' && it.kind !== 'gap')) {
    return <div className="v2-cd v2-cd-none">No line changes</div>;
  }
  return (
    <div className="v2-cd" data-testid="compact-diff">
      {items.map((it, i) => {
        switch (it.kind) {
          case 'gap':
            return (
              <div key={i} className="v2-cd-gap">
                {plural(it.count, 'unchanged line')}
              </div>
            );
          case 'same':
            return (
              <div key={i} className="v2-cd-line v2-cd-same">
                <span className="v2-cd-sign" aria-hidden="true" />
                <code>{it.text.trim()}</code>
              </div>
            );
          case 'removed':
            return (
              <div key={i} className="v2-cd-line v2-cd-del">
                <span className="v2-cd-sign" aria-label="removed">−</span>
                <code>{it.text.trim()}</code>
              </div>
            );
          case 'added':
            return (
              <div key={i} className="v2-cd-line v2-cd-add">
                <span className="v2-cd-sign" aria-label="added">+</span>
                <code>{it.text.trim()}</code>
              </div>
            );
          case 'changed': {
            const w = wordChange(it.left, it.right);
            return (
              <div key={i} className="v2-cd-pair">
                <div className="v2-cd-line v2-cd-del">
                  <span className="v2-cd-sign" aria-label="before">−</span>
                  <code>
                    {cutStart(w.start)}
                    <del>{w.left}</del>
                    {cutEnd(w.end)}
                  </code>
                </div>
                <div className="v2-cd-line v2-cd-add">
                  <span className="v2-cd-sign" aria-label="after">+</span>
                  <code>
                    {cutStart(w.start)}
                    <ins>{w.right}</ins>
                    {cutEnd(w.end)}
                  </code>
                </div>
              </div>
            );
          }
        }
      })}
    </div>
  );
}
