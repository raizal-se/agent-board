export type BriefBlock =
  | { kind: 'p'; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] };

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;

/**
 * Splits brief text (from epic.md) into paragraphs and lists. Lines starting with "- ", "* " or
 * "1. " are list items; a blank line ends a paragraph; other lines join the paragraph (or, right
 * after a list item, continue that item).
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

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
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

/** Brief text rendered as paragraphs and lists. */
export function BriefText({
  text,
  className,
  testId,
  fallback,
}: {
  text: string;
  className?: string;
  testId?: string;
  fallback?: string;
}) {
  const blocks = parseBriefText(text);
  return (
    <div className={`ep-brief-text${className ? ` ${className}` : ''}`} data-testid={testId}>
      {blocks.length === 0 && fallback ? <p>{fallback}</p> : null}
      {blocks.map((b, i) =>
        b.kind === 'p' ? (
          <p key={i}>{b.text}</p>
        ) : b.kind === 'ul' ? (
          <ul key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ) : (
          <ol key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ol>
        ),
      )}
    </div>
  );
}
