import DOMPurify from 'dompurify';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { loadMermaid, mermaidReady, renderMermaidFence } from '../../blocks/markdown';

/** Reads an SVG element's natural width and height from its viewBox (or width/height attributes). */
export function svgNaturalSize(svg: SVGSVGElement): { width: number; height: number } | null {
  const vb = svg.getAttribute('viewBox');
  if (vb) {
    const parts = vb
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && Number.isFinite(parts[2]) && Number.isFinite(parts[3]) && parts[2]! > 0 && parts[3]! > 0) {
      return { width: parts[2]!, height: parts[3]! };
    }
  }
  const w = Number.parseFloat(svg.getAttribute('width') ?? '');
  const h = Number.parseFloat(svg.getAttribute('height') ?? '');
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
    return { width: w, height: h };
  }
  return null;
}

/**
 * Renders a standalone `.mmd` Mermaid diagram using Pele (loaded lazily via `blocks/markdown.ts`).
 * Output is sanitized with DOMPurify and cached by source inside Pele's diagram cache.
 */
export const MermaidDiagram = memo(function MermaidDiagram({
  text,
  onNaturalSize,
}: {
  text: string;
  onNaturalSize?: (size: { width: number; height: number }) => void;
}) {
  const [ready, setReady] = useState(mermaidReady);
  const bodyRef = useRef<HTMLDivElement | null>(null);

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

  useLayoutEffect(() => {
    const svg = bodyRef.current?.querySelector('svg');
    if (!svg) return;
    if (!svg.getAttribute('preserveAspectRatio')) {
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    }
    const natural = svgNaturalSize(svg);
    if (natural) onNaturalSize?.(natural);
  }, [html, onNaturalSize]);

  return (
    <div
      ref={bodyRef}
      className="v2-diagram-body"
      data-testid="mermaid-diagram"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});
