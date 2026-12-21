import { useEffect, useMemo, useState } from 'react';
import { hasMermaid, loadMermaid, mermaidReady, renderMarkdown } from '../../../blocks/markdown';

/**
 * Brief section text (or a whole draft) as markdown: bold, lists, links, code, tables, images from
 * Workshop sources and ```mermaid fences. Pele loads on first need; the body renders again then.
 */
export function BriefMarkdown({
  text,
  images,
  fallback,
  className,
  testId,
}: {
  text: string;
  images?: ReadonlyMap<string, string>;
  fallback?: string;
  className?: string;
  testId?: string;
}) {
  const [ready, setReady] = useState(mermaidReady);
  const waiting = !ready && hasMermaid(text);
  useEffect(() => {
    if (waiting) void loadMermaid().then(() => setReady(true));
  }, [waiting]);
  const html = useMemo(() => renderMarkdown(text, images), [text, images, ready]);
  if (!text.trim()) {
    return fallback ? <p className={`bf-muted ${className ?? ''}`.trim()} data-testid={testId}>{fallback}</p> : null;
  }
  return (
    <div
      className={`bf-md markdown-body${className ? ` ${className}` : ''}`}
      data-testid={testId}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
