import type { v2 } from '@agent-board/model';
import { useEffect, useMemo, useRef, useState } from 'react';
import { hasMermaid, loadMermaid, mermaidReady, renderMarkdown } from '../../blocks/markdown';

export function briefImages(sources: v2.Attachment[]) {
  const images = new Map<string, string>();
  for (const file of sources) {
    if (file.encoding === 'base64' && /^image\/(png|jpeg|gif|webp|svg\+xml)$/.test(file.mime)) {
      images.set(file.name, `data:${file.mime};base64,${file.content}`);
    }
  }
  return images;
}

export function BriefBody({ text, sources }: { text: string; sources: v2.Attachment[] }) {
  const [ready, setReady] = useState(mermaidReady);
  const body = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    if (!ready && hasMermaid(text)) void loadMermaid().then(() => setReady(true));
  }, [ready, text]);
  const markup = useMemo(() => ({ __html: renderMarkdown(text, briefImages(sources)) }), [text, ready, sources]);

  useEffect(() => {
    const buttons: HTMLButtonElement[] = [];
    body.current!.querySelectorAll<HTMLElement>('.mermaid-block > svg, img').forEach((visual, i) => {
      const button = document.createElement('button');
      button.className = 'v2-btn ws-expand';
      button.textContent = 'Enlarge';
      const label = visual.getAttribute('alt') || `diagram ${i + 1}`;
      button.setAttribute('aria-label', `Enlarge ${label}`);
      button.onclick = () => {
        const copy = visual.cloneNode(true) as HTMLElement;
        surface.current!.replaceChildren(copy);
        setScale(window.innerWidth < 600 ? 2 : 1);
        viewer.current!.showModal();
        viewer.current!.querySelector('.ws-pan')!.scrollTo(0, 0);
      };
      const anchor = visual.closest('a') ?? visual;
      anchor.after(button);
      buttons.push(button);
    });
    return () => buttons.forEach(button => button.remove());
  }, [markup]);

  return <>
    <div className="markdown-body" ref={body} dangerouslySetInnerHTML={markup} />
    <dialog ref={viewer} className="ws-zoom" aria-label="Enlarged figure">
      <header className="ws-heading">
        <button className="v2-btn" disabled={scale <= 0.5} onClick={() => setScale(scale - 0.5)}>Zoom out</button>
        <output>{scale * 100}%</output>
        <button className="v2-btn" disabled={scale >= 4} onClick={() => setScale(scale + 0.5)}>Zoom in</button>
        <button className="v2-btn" onClick={() => viewer.current!.close()}>Back to brief</button>
      </header>
      <div className="ws-pan" tabIndex={0} aria-label="Scrollable figure">
        <div ref={surface} style={{ width: `${scale * 100}%` }} />
      </div>
    </dialog>
  </>;
}
