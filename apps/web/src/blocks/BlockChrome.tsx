import { agentStateText, fileName } from '@agent-board/model';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { useBoardActions } from '../board/actions';
import type { BlockData } from '../board/derive';
import { useCardFit } from './cardFit';
import { CommentPin } from './CommentPin';

export function shortTime(at: number): string {
  return new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** A dot on a card for a few seconds after its file changed. */
function useEditing(hash: string): boolean {
  const first = useRef(hash);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (hash === first.current) return;
    first.current = hash;
    setOn(true);
    const t = setTimeout(() => setOn(false), 4000);
    return () => clearTimeout(t);
  }, [hash]);
  return on;
}

/**
 * The scrolling body of a card. The card grows with its content up to the cap; past it the
 * content scrolls here, with a fade at the bottom and a button to open the full view.
 */
export function CardBody({
  body,
  content,
  overflow,
  name,
  onOpen,
  children,
}: {
  body: RefObject<HTMLDivElement | null>;
  content: RefObject<HTMLDivElement | null>;
  overflow: boolean;
  name: string;
  onOpen: () => void;
  children: ReactNode;
}) {
  return (
    <div className="card-body-wrap" data-overflow={overflow ? 'yes' : 'no'}>
      <div className="card-body" ref={body}>
        <div className="card-content" ref={content}>
          {children}
        </div>
      </div>
      {overflow && (
        <div className="card-fade" data-testid="card-fade">
          <button
            type="button"
            className="card-fade-open"
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            aria-label={`open all of ${name}`}
          >
            open
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * The card around a file block: name and type, agent mark and open in the header, the comment pin,
 * then the content. A file block is always agent work: it carries the agent mark and the owner's
 * colour. The board places it in its slice column; agree, reject and the side switch are gone (to
 * push back, people ask a question on the slice).
 */
export function BlockChrome({ data, children }: { data: BlockData; children: ReactNode }) {
  const { open, agentOf } = useBoardActions();
  const { item, missing, pin } = data;
  const editing = useEditing(item.hash);
  const { card, body, content, overflow } = useCardFit(item.id);
  const agentNow = agentOf?.(item.owner) ?? null;
  const stop = (fn: () => void) => (e: { stopPropagation(): void }) => {
    // A button on a card does not select the card.
    e.stopPropagation();
    fn();
  };
  return (
    <div
      ref={card}
      className={`block block-${item.type} side-${data.side}`}
      data-testid="block"
      data-path={item.path}
      data-id={item.id}
      data-column={data.column}
      data-side={data.side}
      style={{ '--agent': data.agentColor } as CSSProperties}
    >
      <div className="block-title" title={item.path}>
        <span className="block-kind">{item.type === 'html' ? 'HTML' : 'MD'}</span>
        <span className="block-name">{fileName(item.path)}</span>
        {editing && <span className="editing-dot" data-testid="editing-dot" title="This file just changed" aria-label="just changed" />}
        <span className="agent-mark" data-testid="agent-mark" data-agent={agentNow ?? 'none'} title={`Written by ${item.owner}'s agent${agentNow ? ` (${agentStateText(agentNow)})` : ''}`}>
          <span className="agent-dot" aria-hidden="true" />
          {item.owner}'s agent
          {agentNow && (
            <span className={`agent-live agent-${agentNow}`} data-testid="agent-live">
              {agentNow === 'listening' ? 'listening' : 'working'}
            </span>
          )}
        </span>
        <CommentPin target={item.id} name={item.path} pin={pin} />
        <button type="button" className="block-open" onClick={stop(() => open(item))} aria-label={`open ${item.path}`}>
          open
        </button>
      </div>
      <CardBody body={body} content={content} overflow={overflow} name={item.path} onOpen={() => open(item)}>
        {children}
      </CardBody>
      {missing.length > 0 && (
        <div className="block-missing" data-testid="missing-links">
          {missing.map((p) => (
            <div key={p}>links to missing file: {p}</div>
          ))}
        </div>
      )}
    </div>
  );
}
