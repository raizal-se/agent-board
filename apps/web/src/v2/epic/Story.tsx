import { v2 } from '@agent-board/model';
import { useEffect, useMemo, useState } from 'react';
import { hasMermaid, loadMermaid, mermaidReady, renderMarkdown } from '../../blocks/markdown';
import type * as Y from 'yjs';
import { queuedText, type AgentStatus } from './agentStatus';
import { briefImages } from './BriefBody';
import { V5Icon } from '../v5/shell/icons';
import { parseStoryMarkdown, type ParsedStoryBeat } from '../v5/shell/storyParser';
import { callV5Read, callV5Write, type V5Page } from '../v5/shell/v5Safe';

export interface StoryProps {
  doc: Y.Doc;
  state: v2.WithV5;
  actor: string;
  /** The viewer's agent. Not listening: the request is queued; offline also offers Connect agent. */
  agentStatus?: AgentStatus;
  onConnect?: () => void;
  onNavigate: (page: V5Page, id?: string) => void;
}

function resolveImageSrc(rawSrc: string, images: Map<string, string>): string | null {
  if (images.has(rawSrc)) return images.get(rawSrc)!;
  try {
    const decoded = decodeURIComponent(rawSrc);
    if (images.has(decoded)) return images.get(decoded)!;
    const base = decoded.split('/').pop() ?? decoded;
    if (images.has(base)) return images.get(base)!;
  } catch {
    // ignore malformed URI
  }
  if (/^(data:image\/|https?:\/\/|\/)/i.test(rawSrc)) return rawSrc;
  return null;
}

/** One Story beat as markdown (lists, bold, links, code, tables, mermaid). Images resolve from the Epic's files. */
function StoryProse({ text, images }: { text: string; images: Map<string, string> }) {
  const [ready, setReady] = useState(mermaidReady);
  const waiting = !ready && hasMermaid(text);
  useEffect(() => {
    if (waiting) void loadMermaid().then(() => setReady(true));
  }, [waiting]);
  const html = useMemo(() => renderMarkdown(text, images), [text, images, ready]);
  return <div className="v5-story-prose markdown-body" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Story({ doc, state, actor, agentStatus = 'listening', onConnect, onNavigate }: StoryProps) {
  const [requestedAt, setRequestedAt] = useState<number | null>(null);

  const storyList = useMemo(() => callV5Read(() => v2.stories(state), []), [state]);
  const latest = storyList[0] ?? null;
  const status = useMemo(() => callV5Read(() => v2.storyStatus(state), null), [state]);
  const role = useMemo(() => (actor ? callV5Read(() => v2.roleOf(state, actor), null) : null), [state, actor]);
  const isProduct = role === 'product';

  const items = useMemo(() => callV5Read(() => v2.briefItems(state), []), [state]);
  const openCount = useMemo(() => items.filter((item) => item.status === 'Blocks').length, [items]);

  const v5BriefVersion = useMemo(
    () => callV5Read(() => v2.v5State(state).brief.version, 0),
    [state],
  );

  const epicImages = useMemo(() => briefImages(v2.attachmentsFor(state, 'epic')), [state]);

  const parsed = useMemo(
    () => (latest ? parseStoryMarkdown(latest.file.content) : null),
    [latest],
  );

  const repeats = useMemo(
    () => (latest ? callV5Read(() => v2.storyRepeatedOpenings(latest.file.content), []) : []),
    [latest],
  );

  function beatIsShaping(beat: ParsedStoryBeat): boolean {
    for (const sid of beat.cites) {
      const secStatus = callV5Read(() => v2.sectionStatus(state, sid), null);
      if (secStatus === 'Draft' || secStatus === 'Changed') return true;
    }
    return false;
  }

  function handleUpdateStory() {
    if (!isProduct || !actor) return;
    callV5Write(() => v2.requestStoryUpdate(doc, { by: actor }), '');
    setRequestedAt(Date.now());
  }

  // Listening: the wait has it now. Working or offline: it waits on the board for the next wait.
  const requestNote =
    requestedAt === null ? null : (
      <>
        <span className="v5-reason" role="status">
          {agentStatus === 'listening' ? 'Story update sent to your agent' : queuedText(actor)}
        </span>
        {agentStatus === 'offline' && onConnect && (
          <button type="button" className="v5-btn is-sm" data-testid="story-connect-agent" onClick={onConnect}>
            Connect agent
          </button>
        )}
      </>
    );

  if (!latest || !parsed) {
    return (
      <section className="v5-story" data-testid="story" aria-label="Story">
        <div className="v5-story-topbar">
          <div className="v5-story-scope">
            <span className="v5-pill">Story</span>
          </div>
          <div className="v5-story-actions">
            {isProduct && v5BriefVersion > 0 && (
              <button
                type="button"
                className="v5-btn is-primary is-sm"
                data-testid="update-story-button"
                onClick={handleUpdateStory}
              >
                Update Story
              </button>
            )}
            {requestNote}
            <button
              type="button"
              className="v5-btn is-primary is-sm"
              onClick={() => onNavigate('workshop')}
            >
              <V5Icon name="workshop" size={16} />
              Open Workshop
            </button>
          </div>
        </div>

        <div className="v5-story-empty">
          <span className="v5-eyebrow">Agent Board · {state.epic?.title || 'Epic'}</span>
          <h1 tabIndex={-1}>Nothing to read yet</h1>
          <p className="v5-story-lead">
            Collect your materials in Workshop and generate the first Brief to create the Story.
          </p>
          <div className="v5-story-actions">
            <button
              type="button"
              className="v5-btn is-primary"
              onClick={() => onNavigate('workshop')}
            >
              <V5Icon name="workshop" size={16} />
              Open Workshop
            </button>
            {v5BriefVersion > 0 && (
              <button
                type="button"
                className="v5-btn"
                onClick={() => onNavigate('brief')}
              >
                <V5Icon name="brief" size={16} />
                Open Brief
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const isOutOfDate = status === 'Out of date';
  const statusLabel: v2.StoryStatus = isOutOfDate ? 'Out of date' : 'Up to date';
  const basedOn = latest.basedOn || parsed.basedOn || v5BriefVersion || 1;
  const basisText = isOutOfDate
    ? `Based on Brief v${basedOn} · the Brief has changed since`
    : `Based on Brief v${basedOn}`;

  const headlineBeat = parsed.beats.find((b) => b.id === 'headline');
  const bodyBeats = parsed.beats.filter((b) => b.id !== 'headline');
  const openLinkLabel =
    openCount === 0
      ? '0 questions still open'
      : `${openCount} ${openCount === 1 ? 'question' : 'questions'} still open`;

  const renderFigure = (beat: ParsedStoryBeat) => {
    if (!beat.image) return null;
    const resolved = resolveImageSrc(beat.image.src, epicImages);
    if (!resolved) return null;
    return (
      <figure className="v5-story-figure">
        <div className="v5-story-figure-frame">
          <img src={resolved} alt={beat.image.alt} />
        </div>
        {beat.image.caption && <figcaption>{beat.image.caption}</figcaption>}
      </figure>
    );
  };

  return (
    <section className="v5-story" data-testid="story" aria-label="Story">
      <div className="v5-story-topbar">
        <div className="v5-story-scope">
          <span
            className={`v5-pill ${isOutOfDate ? 'is-amber' : 'is-green'}`}
            data-testid="story-status"
          >
            {statusLabel}
          </span>
          <span className="v5-story-basis" data-testid="story-basis">
            {basisText}
          </span>
        </div>

        <div className="v5-story-actions">
          {isProduct ? (
            <button
              type="button"
              className={`v5-btn is-sm${isOutOfDate ? ' is-primary' : ''}`}
              data-testid="update-story-button"
              onClick={handleUpdateStory}
            >
              Update Story
            </button>
          ) : isOutOfDate ? (
            <span className="v5-reason">Only Product can update the Story</span>
          ) : null}
          {requestNote}
          <button
            type="button"
            className="v5-btn is-sm"
            onClick={() => onNavigate('brief')}
          >
            <V5Icon name="brief" size={16} />
            Open Brief
          </button>
        </div>
      </div>

      <div className="v5-story-flow">
        {repeats.length > 0 && (
          <div className="v5-story-warning" role="note" data-testid="story-repeat-warning">
            <strong>Two sentences start the same way</strong>
            {repeats.map((r) => (
              <span key={r.opening} className="v5-reason">
                “{r.sentences[0]!.split(/\s+/).slice(0, v2.STORY_OPENING_WORDS).join(' ')}…” appears {r.sentences.length}{' '}
                times. The next Story update asks the agent to fix this.
              </span>
            ))}
          </div>
        )}
        <article className="v5-story-narrative" data-testid="story-narrative">
          <header className="v5-story-headline" data-beat="headline">
            <h1 tabIndex={-1}>
              {headlineBeat?.text || state.epic?.title || 'Story'}
            </h1>
            {headlineBeat && beatIsShaping(headlineBeat) && (
              <div className="v5-story-shaping">still being shaped</div>
            )}
          </header>

          {bodyBeats.map((beat) => {
            const beatClass =
              beat.id === 'not-doing'
                ? 'v5-story-beat is-muted'
                : beat.id === 'when'
                  ? 'v5-story-beat is-when'
                  : 'v5-story-beat';
            return (
              <div key={beat.id} className={beatClass} data-beat={beat.id}>
                {beat.text && <StoryProse text={beat.text} images={epicImages} />}
                {beatIsShaping(beat) && (
                  <div className="v5-story-shaping">still being shaped</div>
                )}
                {renderFigure(beat)}
                {beat.id === 'when' && (
                  <p className="v5-story-open-row">
                    <button
                      type="button"
                      className="v5-story-open-link"
                      data-testid="story-open-questions"
                      onClick={() => onNavigate('brief', 's10')}
                    >
                      {openLinkLabel}
                      <V5Icon name="right" size={16} />
                    </button>
                  </p>
                )}
              </div>
            );
          })}

          {!bodyBeats.some((b) => b.id === 'when') && (
            <div className="v5-story-beat is-when" data-beat="when">
              <p className="v5-story-open-row">
                <button
                  type="button"
                  className="v5-story-open-link"
                  data-testid="story-open-questions"
                  onClick={() => onNavigate('brief', 's10')}
                >
                  {openLinkLabel}
                  <V5Icon name="right" size={16} />
                </button>
              </p>
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
