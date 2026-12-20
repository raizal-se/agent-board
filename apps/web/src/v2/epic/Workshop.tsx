import { v2 } from '@agent-board/model';
import { useEffect, useRef, useState } from 'react';
import type * as Y from 'yjs';
import { BriefBody } from './BriefBody';
import { AttachmentSection } from '../attachments/AttachmentSection';
import { canActor } from './viewer';

export function Workshop({ update, doc, state, actor, onRead, connected, pending, processing, onConnect }: {
  update: string;
  connected: boolean;
  pending: boolean;
  processing: boolean;
  onConnect: () => void;
  doc: Y.Doc;
  state: v2.EpicState;
  actor: v2.Actor | null;
  onRead: () => void;
}) {
  const area = useRef<HTMLElement>(null);
  const [note, setNote] = useState<string | null>(null);
  const latest = v2.workshopBriefs(state)[0];
  const sources = v2.attachmentsFor(state, 'epic').filter(a => !v2.briefVersion(a));
  const canAsk = canActor('ask-agent', actor, state).ok && canActor('comment', actor, state).ok;
  const canAttach = canActor('attach-brief', actor, state).ok;

  function summarize() {
    if (!actor || !connected || !sources.length || pending || !canAsk || !canAttach) return;
    v2.addMessage(doc, {
      thread: 'epic', by: actor.person, byAgent: false, to: 'agent',
      text: [
        v2.BRIEF_REQUEST,
        `Create brief-attachments/${v2.nextBriefName(state)} as a new file. Never overwrite an earlier draft.`,
        'Summarize the problem, intended outcome, scope, evidence and open questions. Cite source filenames. Flag conflicts and unreadable files.',
        'Lead with one outcome. Use short sections with captioned Mermaid diagrams for the journey and key decisions. Embed relevant Workshop pictures as ![descriptive alt](filename.png). Explain what each visual shows. Never invent screenshots.',
        'Leave epic.md, proposal.md, tasks and approvals unchanged.',
      ].join(' '),
    });
  }

  function saveNote() {
    const content = note?.trim();
    if (!actor || !canAttach || !content) return;
    v2.addAttachment(doc, {
      target: 'epic', name: `note-${Date.now()}.txt`, content, size: new TextEncoder().encode(content).length,
      encoding: 'utf8', mime: 'text/plain', addedBy: actor.person, byAgent: false,
    });
    setNote(null);
  }

  return (
    <section ref={area} className="ws-collection" aria-label="Workshop" data-testid="workshop">
      <div className="ws-heading">
        <div>
          <span className="ep-k">Workshop</span>
          <h2>Collect source material</h2>
          <p>Drop documents, slides, images or diagrams here. Up to 1 MB per file.</p>
        </div>
        {canAttach && <button className="v2-btn" onClick={() => setNote(note ?? '')}>Add note or link</button>}
      </div>
      <div className="ep-panel ws-next">
        <div aria-live="polite">
          <strong>{latest ? `Brief v${v2.briefVersion(latest)} · Draft` : 'Create the first brief'}</strong>
          {update && <p>{update}.</p>}
          <p>{pending ? !connected ? 'Your request is waiting. Reconnect your agent to continue.'
            : processing ? 'Your agent is preparing the brief. You can keep adding materials.'
            : 'Request sent. Waiting for your agent to start.'
            : !sources.length ? 'Add a file, note or link to get started.'
            : !canAsk || !canAttach ? 'A teammate with an agent can generate the brief.'
            : !connected ? `Connect your agent to generate ${latest ? 'a new version' : 'Brief v1'} from these sources.`
            : latest ? 'Generate a new draft from these sources. Previous versions stay available.'
            : 'Your agent is connected. Generate Brief v1 from these sources.'}</p>
        </div>
        {canAsk && canAttach && (sources.length && !connected ?
          <button className="v2-btn v2-btn-primary" onClick={onConnect}>Connect your agent</button> :
          <button className="v2-btn v2-btn-primary" disabled={pending || !sources.length} onClick={summarize}>
            {pending ? processing ? 'Generating…' : 'Requested' : latest ? 'Generate new version' : 'Generate brief'}
          </button>)}
        {latest && <button className="v2-btn" onClick={onRead}>Read brief</button>}
      </div>
      {note !== null && <form className="ws-note" onSubmit={e => { e.preventDefault(); saveNote(); }}>
        <textarea autoFocus aria-label="Note or link" placeholder="A thought, question or prototype URL" maxLength={10000}
          value={note} onChange={e => setNote(e.target.value)} />
        <button className="v2-btn" type="button" onClick={() => setNote(null)}>Cancel</button>
        <button className="v2-btn v2-btn-primary" disabled={!note.trim()}>Add to Workshop</button>
      </form>}
      <AttachmentSection workshop doc={doc} state={state} target="epic" actor={actor} dropTargetRef={area} />
    </section>
  );
}

export function DraftReader({ drafts, sources, onPlan, onClose }: {
  drafts: v2.Attachment[];
  sources: v2.Attachment[];
  onPlan: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [id, setId] = useState(drafts[0]?.id);
  const current = drafts.find(d => d.id === id) ?? drafts[0];
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog className="ep-panel ws-reader" aria-label="Draft brief" ref={dialog} onCancel={e => { if (e.target === e.currentTarget) onClose(); }}>
      <header className="ws-heading">
        <select aria-label="Brief version" value={current?.id} onChange={e => { setId(e.target.value); dialog.current!.scrollTop = 0; }}>
          {drafts.map(d => <option key={d.id} value={d.id}>Brief v{v2.briefVersion(d)} · Draft</option>)}
        </select>
        <button className="v2-btn" onClick={onPlan}>Review plan</button>
        <button className="v2-btn" onClick={onClose}>Close</button>
      </header>
      {current ? <article key={current.id}>
        <p className="ep-mu">Prepared by {current.addedBy}’s agent · {new Date(current.addedAt).toLocaleString()}</p>
        <BriefBody text={current.content} sources={sources} />
      </article> : <p>This draft has been removed.</p>}
    </dialog>
  );
}
