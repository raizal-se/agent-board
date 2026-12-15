import DOMPurify from 'dompurify';
import { memo, useEffect, useMemo, useState } from 'react';
import { loadMermaid, mermaidReady, renderMermaidFence } from '../../blocks/markdown';

/**
 * Renders a standalone `.mmd` Mermaid diagram using Pele (loaded lazily via `blocks/markdown.ts`).
 * Output is sanitized with DOMPurify and cached by source inside Pele's diagram cache.
 */
export const MermaidDiagram = memo(function MermaidDiagram({ text }: { text: string }) {
  const [ready, setReady] = useState(mermaidReady);
  useEffect(() => {
    if (!ready) void loadMermaid().then(() => setReady(true));
  }, [ready]);

  const html = useMemo(() => {
    const raw = renderMermaidFence(text);
    return DOMPurify.sanitize(raw, {
      USE_PROFILES: { html: true, svg: true, svgFilters: true },
      FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select'],
    });
  }, [text, ready]);

  return <div className="v2-diagram-body" data-testid="mermaid-diagram" dangerouslySetInnerHTML={{ __html: html }} />;
});
