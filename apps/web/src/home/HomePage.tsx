import '@fontsource-variable/inter';
import { PERSON_SIDES, SIDE_LABEL, v2, type PersonSide } from '@agent-board/model';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import epicPreviewUrl from '../../../../docs/demo/v5-01-brief.png';
import { LogoMark } from '../v2/epic/icons';
import '../v2/theme.css';
import './home.css';

const REPO_URL = v2.AGENT_BOARD_REPO_URL;
const WHY_URL = `${REPO_URL}/blob/main/docs/why.md`;
const HOW_URL = `${REPO_URL}/blob/main/docs/how-we-work.md`;

export type CopyStatus = 'idle' | 'copied' | 'selected';

/**
 * Copy text to clipboard; when the Clipboard API is unavailable or blocked,
 * select the textarea so the person can copy with one shortcut.
 */
export async function copyWithFallback(
  text: string,
  field: HTMLTextAreaElement | null,
): Promise<'copied' | 'selected'> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      // Fall through to selection fallback.
    }
  }
  if (field) {
    field.focus();
    field.select();
    try {
      if (typeof document.execCommand === 'function' && document.execCommand('copy')) {
        return 'copied';
      }
    } catch {
      // Selection stays active for manual copy.
    }
  }
  return 'selected';
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 5.5V3.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
    </svg>
  );
}

function SideShape({ side }: { side: PersonSide }) {
  if (side === 'product') {
    return (
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
        <circle cx="5" cy="5" r="4.5" fill="var(--v2-product)" />
      </svg>
    );
  }
  if (side === 'engineering') {
    return (
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
        <rect x="0.75" y="0.75" width="8.5" height="8.5" rx="2.2" fill="var(--v2-engineering)" />
      </svg>
    );
  }
  if (side === 'qa') {
    return (
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
        <polygon points="5,0.6 9.6,9.2 0.4,9.2" fill="var(--v2-qa)" />
      </svg>
    );
  }
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <polygon points="5,0.4 9.6,5 5,9.6 0.4,5" fill="var(--v2-sales)" />
    </svg>
  );
}

function PromptBox({
  id,
  label,
  prompt,
  textareaTestId,
  copyTestId,
  copyLabel,
  note,
}: {
  id: string;
  label: string;
  prompt: string;
  textareaTestId: string;
  copyTestId: string;
  copyLabel: string;
  note?: string;
}) {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handleCopy = () => {
    void copyWithFallback(prompt, textareaRef.current).then((result) => {
      setStatus(result);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setStatus('idle'), 2500);
    });
  };

  return (
    <div className="home-prompt-box">
      <div className="home-prompt-head">
        <label className="home-prompt-label" htmlFor={id}>
          {label}
        </label>
        <button
          type="button"
          className="v2-btn v2-btn-primary home-copy-btn"
          data-testid={copyTestId}
          onClick={handleCopy}
        >
          {status === 'copied' ? <CheckIcon /> : <CopyIcon />}
          <span>{status === 'copied' ? 'Copied' : status === 'selected' ? 'Selected — press Ctrl/Cmd+C' : copyLabel}</span>
        </button>
      </div>
      <textarea
        id={id}
        ref={textareaRef}
        className="home-prompt-text"
        data-testid={textareaTestId}
        readOnly
        value={prompt}
        rows={14}
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="home-prompt-foot">
        {note && <p className="home-muted">{note}</p>}
        <span className="v2-sr-only" role="status" aria-live="polite">
          {status === 'copied' ? 'Prompt copied to clipboard.' : status === 'selected' ? 'Prompt selected. Press Ctrl+C or Cmd+C to copy.' : ''}
        </span>
      </div>
    </div>
  );
}

export interface HomePageProps {
  /** Shown when this browser already has a board (CLI-served or saved last invite). */
  backHref?: string | null;
}

export function HomePage({ backHref = null }: HomePageProps) {
  const [name, setName] = useState('');
  const [side, setSide] = useState<PersonSide | ''>('');
  const [epic, setEpic] = useState('');

  const nameId = useId();
  const epicId = useId();
  const startPromptId = useId();
  const joinPromptId = useId();

  const folder = useMemo(() => v2.epicFolderName(epic), [epic]);
  const startPrompt = useMemo(() => v2.startBoardPrompt({ name, side, epic }), [name, side, epic]);
  const joinPrompt = useMemo(() => v2.joinBoardPrompt({ name, side, epic }), [name, side, epic]);

  return (
    <div className="v2-root home-root" data-testid="home-page">
      <header className="home-bar">
        <div className="home-bar-inner">
          <div className="home-brand">
            <span className="home-logo" aria-hidden="true">
              <LogoMark size={15} />
            </span>
            <span className="home-brand-name">agent-board</span>
          </div>
          <nav className="home-nav" aria-label="Page sections">
            <a href="#how">How it works</a>
            <a href="#start">Start a board</a>
            <a href="#share">Share &amp; invite</a>
            <a href="#join">Join with an agent</a>
            {backHref && (
              <a href={backHref} className="v2-btn v2-btn-primary home-back-btn" data-testid="back-to-board">
                Back to your board
              </a>
            )}
          </nav>
        </div>
      </header>

      <main className="home-main">
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero-copy">
            <h1 id="home-title">Shared planning for a product team and their AI agents</h1>
            <p className="home-lead">
              Your agent turns the team&apos;s notes and files into one Brief. Product, Engineering and QA each own
              parts of it and anyone on the board can confirm them, open questions stay visible until someone answers them, and the team agrees on a Plan
              drawn from the Brief. There is no central server: every change shows live for whoever is online.
            </p>
          </div>
          <figure className="home-preview">
            <img
              src={epicPreviewUrl}
              alt="An agent-board Brief: numbered sections, each marked Confirmed with who confirmed it, and a side panel for the selected section"
              loading="lazy"
            />
          </figure>
        </section>

        <section id="how" className="home-card" aria-labelledby="home-how-heading">
          <h2 id="home-how-heading">How it works</h2>
          <p className="home-desc">Every epic has four places. Work moves left to right, and you can go back at any time.</p>
          <dl className="home-places">
            <div className="home-place">
              <dt>Workshop</dt>
              <dd>
                Drop in files and notes, mark the ones that matter as <b>Checked</b>, and press <b>Generate Brief</b>.
                Your agent writes a draft from the Checked sources only.
              </dd>
            </div>
            <div className="home-place">
              <dt>Brief</dt>
              <dd>
                Eleven sections. Product owns the problem, outcome, flows, scope and assumptions; Engineering owns
                the technical approach and timeline; QA owns the success criteria. Only the owning side edits a
                section, but anyone on the board can confirm it or accept an agent&apos;s proposed change. Anyone can
                raise a question, and it blocks until it is answered or recorded as an assumption.
              </dd>
            </div>
            <div className="home-place">
              <dt>Story</dt>
              <dd>
                A short narrative of before and after, written by an agent from the Brief. When the Brief changes in
                meaning, the Story shows <b>Out of date</b> until someone asks for an update.
              </dd>
            </div>
            <div className="home-place">
              <dt>Plan</dt>
              <dd>
                Seven dimensions drawn from the Brief, from intention to uncertainty. Each side agrees, and open
                questions hold agreement back. <b>Present</b> turns the Brief into slides you can export as .pptx.
              </dd>
            </div>
          </dl>
          <p className="home-muted">
            <b>For you</b> in the header lists everything waiting on you. Keep your agent connected while you work:
            Generate Brief and Update Story are sent to it.
          </p>
        </section>

        <section id="start" className="home-card" aria-labelledby="home-start-heading">
          <div className="home-step-tag">Step 1</div>
          <h2 id="home-start-heading">Start your own board</h2>
          <p className="home-desc">
            Paste this prompt into your coding agent (Claude Code, Codex, Gemini, or any agent that can run terminal
            commands). It installs agent-board, starts your local board, and connects itself to listen for your
            requests.
          </p>

          <div className="home-fields" aria-label="Optional prompt details">
            <div className="home-field">
              <label htmlFor={nameId}>Your name (optional)</label>
              <input
                id={nameId}
                type="text"
                data-testid="home-name"
                value={name}
                maxLength={40}
                placeholder="for example Dewi"
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="home-field">
              <label htmlFor={epicId}>Epic name (optional)</label>
              <input
                id={epicId}
                type="text"
                data-testid="home-epic"
                value={epic}
                maxLength={60}
                placeholder="for example Checkout"
                onChange={(e) => setEpic(e.target.value)}
              />
              {folder && (
                <span className="home-field-hint" data-testid="home-folder-hint">
                  Folder: <code>{folder}</code>
                </span>
              )}
            </div>

            <fieldset className="home-sides">
              <legend>Your side (optional)</legend>
              <div className="home-side-options">
                <label className={`home-side-pill${side === '' ? ' is-picked' : ''}`}>
                  <input
                    type="radio"
                    name="home-side"
                    value=""
                    checked={side === ''}
                    onChange={() => setSide('')}
                  />
                  <span>Ask me</span>
                </label>
                {PERSON_SIDES.map((s) => (
                  <label key={s} className={`home-side-pill${side === s ? ' is-picked' : ''}`}>
                    <input
                      type="radio"
                      name="home-side"
                      value={s}
                      checked={side === s}
                      onChange={() => setSide(s)}
                    />
                    <SideShape side={s} />
                    <span>{SIDE_LABEL[s]}</span>
                  </label>
                ))}
              </div>
              {side === 'sales' && (
                <p className="home-side-note" data-testid="home-sales-note">
                  Sales joins in the browser from an invite link — no CLI or agent needed. To run the CLI yourself,
                  pick Product or Engineering.
                </p>
              )}
            </fieldset>
          </div>
          <p className="home-muted">
            Leave any field blank and the prompt tells your agent to ask you. Filling these updates both prompts on
            this page.
          </p>

          <PromptBox
            id={startPromptId}
            label="Prompt to start a new board"
            prompt={startPrompt}
            textareaTestId="start-prompt"
            copyTestId="copy-start-prompt"
            copyLabel="Copy prompt"
            note="Safe to share: this prompt contains no secrets and no invite links."
          />
        </section>

        <section id="share" className="home-card" aria-labelledby="home-share-heading">
          <div className="home-step-tag">Step 2</div>
          <h2 id="home-share-heading">Share it and invite people</h2>
          <ol className="home-steps">
            <li>
              <strong>Create a personal link.</strong> Press <b>Invite</b> on your board, enter a teammate&apos;s name
              and side (product, engineering, QA, or sales), and copy their link. Each personal link is for one person
              (one use) and lasts 7 days. Whoever opens it first gets in automatically while a person or agent on the
              board is online, so send it only to them.
            </li>
            <li>
              <strong>Browser-only teammates just open the link.</strong> That is all someone without an agent (for
              example sales) needs to read the Brief, raise questions, and follow the Plan.
            </li>
            <li>
              <strong>Teammates with an agent use step 3 below.</strong> Send them their invite link privately and have
              them paste the <b>Join with your agent</b> prompt into their coding agent.
            </li>
            <li>
              <strong>Approve and manage access.</strong> If you share the general <b>Board link</b> instead, you
              approve each person when they ask to join (both screens show the same 3-digit code to check on a call).
              You can remove people or cancel unused invites anytime from the <b>Invite</b> menu.
            </li>
            <li>
              <strong>Peer to peer.</strong> There is no central server. The board stays live while at least one person
              or agent on it is online, and each person running the CLI keeps a full copy in their local folder.
            </li>
          </ol>
        </section>

        <section id="join" className="home-card" aria-labelledby="home-join-heading">
          <div className="home-step-tag">Step 3</div>
          <h2 id="home-join-heading">Join someone&apos;s board with your agent</h2>
          <p className="home-desc">
            Received an invite link from a teammate and want your own coding agent on the board? Paste this prompt into
            your agent. It will ask you for the invite link privately and never print it back in shared places.
          </p>

          <PromptBox
            id={joinPromptId}
            label="Prompt to join a shared board"
            prompt={joinPrompt}
            textareaTestId="join-prompt"
            copyTestId="copy-join-prompt"
            copyLabel="Copy prompt"
            note="Keep invite links private: paste yours directly to your own agent when it asks."
          />
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-footer-inner">
          <span className="home-muted">agent-board · open-source, peer-to-peer planning</span>
          <nav className="home-links" aria-label="Documentation links">
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a href={WHY_URL} target="_blank" rel="noreferrer">
              Why we built it
            </a>
            <a href={HOW_URL} target="_blank" rel="noreferrer">
              How we work
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
