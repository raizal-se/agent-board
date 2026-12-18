import type { v2 } from '@agent-board/model';
import { Fragment, type ReactNode } from 'react';
import { ProvenanceItemView } from '../provenance/ProvenanceItemView';

export type CellAlign = 'left' | 'center' | 'right' | null;

export type BriefBlock =
  | { kind: 'p'; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'table'; head: string[]; align: CellAlign[]; rows: string[][] };

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_SEP = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

/** The cells of a GFM pipe-table row: outer pipes dropped, `\|` kept as a literal pipe. */
export function tableCells(line: string): string[] {
  const inner = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  return inner.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

function cellAlign(sep: string): CellAlign {
  const left = sep.startsWith(':');
  const right = sep.endsWith(':');
  return left && right ? 'center' : right ? 'right' : left ? 'left' : null;
}

/**
 * Splits brief text (from epic.md) into paragraphs, lists and GFM pipe tables. Lines starting with
 * "- ", "* " or "1. " are list items; a `| a | b |` line followed by a `| --- | --- |` line starts a
 * table that runs while lines start and end with `|`; a blank line ends a paragraph; other lines
 * join the paragraph (or, right after a list item, continue that item).
 */
export function parseBriefText(text: string): BriefBlock[] {
  const blocks: BriefBlock[] = [];
  let para: string[] = [];
  let list: { kind: 'ul' | 'ol'; items: string[] } | null = null;

  const endPara = () => {
    if (para.length) blocks.push({ kind: 'p', text: para.join(' ') });
    para = [];
  };
  const endList = () => {
    if (list) blocks.push(list);
    list = null;
  };

  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]!;
    const line = raw.trim();
    if (TABLE_ROW.test(raw) && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]!) && lines[i + 1]!.includes('-')) {
      endPara();
      endList();
      const head = tableCells(raw);
      const align = tableCells(lines[i + 1]!).map(cellAlign);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && TABLE_ROW.test(lines[i]!)) {
        const cells = tableCells(lines[i]!);
        rows.push(head.map((_, j) => cells[j] ?? ''));
        i++;
      }
      i--;
      blocks.push({ kind: 'table', head, align, rows });
      continue;
    }
    if (!line) {
      endPara();
      endList();
      continue;
    }
    const bullet = BULLET.exec(raw);
    const numbered = bullet ? null : NUMBERED.exec(raw);
    const kind = bullet ? 'ul' : numbered ? 'ol' : null;
    if (kind) {
      endPara();
      if (list && list.kind !== kind) endList();
      if (!list) list = { kind, items: [] };
      list.items.push((bullet ?? numbered)![1]!.trim());
      continue;
    }
    if (list) {
      const items: string[] = (list as { items: string[] }).items;
      items[items.length - 1] = `${items[items.length - 1]} ${line}`;
      continue;
    }
    para.push(line);
  }
  endPara();
  endList();
  return blocks;
}

const INLINE = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;
const SAFE_URL = /^(?:https?:|mailto:)/i;

/**
 * One line of brief text with its inline markdown: `[label](url)` links (http, https and mailto
 * only; they open in a new tab), `**bold**` and `` `code` ``. Everything else stays plain text.
 */
export function InlineText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const key = `${at}`;
    if (m[1] !== undefined) {
      const url = m[2]!;
      out.push(
        SAFE_URL.test(url) ? (
          <a key={key} href={url} target="_blank" rel="noopener noreferrer">
            {m[1]}
          </a>
        ) : (
          <Fragment key={key}>{m[1]}</Fragment>
        ),
      );
    } else if (m[3] !== undefined) out.push(<b key={key}>{m[3]}</b>);
    else out.push(<code key={key}>{m[4]}</code>);
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

export interface BriefProvenanceProps {
  attachments?: readonly v2.Attachment[];
  threads?: readonly v2.Thread[];
  canEdit?: boolean;
  onOpenAttachment?: (attachmentId: string) => void;
  onOpenThread?: (threadId: string) => void;
  onChangeItemKind?: (listItemIndex: number, kind: v2.ProvenanceKind | null) => void;
}

/** Brief text rendered as paragraphs, lists and tables, with inline links, bold, code, and optional provenance tags. */
export function BriefText({
  text,
  className,
  testId,
  fallback,
  provenance,
}: {
  text: string;
  className?: string;
  testId?: string;
  fallback?: string;
  provenance?: BriefProvenanceProps;
}) {
  const blocks = parseBriefText(text);
  let listItemOffset = 0;
  return (
    <div className={`ep-brief-text${className ? ` ${className}` : ''}`} data-testid={testId}>
      {blocks.length === 0 && fallback ? <p>{fallback}</p> : null}
      {blocks.map((b, i) => {
        if (b.kind === 'p') {
          return (
            <p key={i}>
              <InlineText text={b.text} />
            </p>
          );
        }
        if (b.kind === 'table') {
          return (
            <div key={i} className="ep-brief-table-wrap">
              <table className="ep-brief-table">
                <thead>
                  <tr>
                    {b.head.map((cell, j) => (
                      <th key={j} style={b.align[j] ? { textAlign: b.align[j]! } : undefined}>
                        <InlineText text={cell} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((row, r) => (
                    <tr key={r}>
                      {row.map((cell, j) => (
                        <td key={j} style={b.align[j] ? { textAlign: b.align[j]! } : undefined}>
                          <InlineText text={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        const startIdx = listItemOffset;
        listItemOffset += b.items.length;
        const renderItem = (item: string, j: number) => {
          const itemIdx = startIdx + j;
          if (!provenance) return <InlineText text={item} />;
          return (
            <ProvenanceItemView
              raw={item}
              attachments={provenance.attachments}
              threads={provenance.threads}
              canEdit={provenance.canEdit}
              onOpenAttachment={provenance.onOpenAttachment}
              onOpenThread={provenance.onOpenThread}
              onChangeKind={
                provenance.onChangeItemKind
                  ? (kind) => provenance.onChangeItemKind!(itemIdx, kind)
                  : undefined
              }
            />
          );
        };
        return b.kind === 'ul' ? (
          <ul key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{renderItem(item, j)}</li>
            ))}
          </ul>
        ) : (
          <ol key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{renderItem(item, j)}</li>
            ))}
          </ol>
        );
      })}
    </div>
  );
}
