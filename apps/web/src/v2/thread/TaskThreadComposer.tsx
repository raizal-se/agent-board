import { v2 } from '@agent-board/model';
import { useState } from 'react';
import type * as Y from 'yjs';
import { encodeTo, writeSavedTo } from '../composerTo';
import { useEpic } from '../state';
import { GuardedButton } from './controls';
import { BotIcon } from './icons';
import type { Viewer as ThreadViewer } from './types';
import './thread.css';

/**
 * The composer at the bottom of the right Threads panel: starts a thread about the whole task,
 * with no component and no spot. It has the same To choices as a thread (The thread, My agent,
 * A person). Sending to My agent also picks up the new thread, so the agent can take the request.
 */
export function TaskThreadComposer({
  doc,
  taskId,
  viewer,
  onCreated,
}: {
  doc: Y.Doc;
  taskId: string;
  viewer: ThreadViewer;
  onCreated: (threadId: string) => void;
}) {
  const state = useEpic(doc);
  const [to, setTo] = useState<v2.Message['to']>('thread');
  const [text, setText] = useState('');

  // No thread yet: My agent needs an agent and the right to pick up the new thread.
  const canAskAgent = v2.can('ask-agent', viewer, { ...state, task: taskId });
  const canPickUp = v2.can('pick-up', viewer, { ...state, task: taskId });
  const agentOk = canAskAgent.ok && canPickUp.ok;
  const agentWhy = !canAskAgent.ok ? canAskAgent.why : !canPickUp.ok ? canPickUp.why : undefined;
  const effectiveTo: v2.Message['to'] = to === 'agent' && !agentOk ? 'thread' : to;
  const otherPeople = state.people.filter((p) => p.name !== viewer.person);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    let createdId = '';
    doc.transact(() => {
      const at = Date.now();
      createdId = v2.addThread(doc, { task: taskId, component: null, anchor: null, by: viewer.person, at });
      if (effectiveTo === 'agent') {
        v2.setClaim(doc, createdId, { person: viewer.person, device: viewer.device, at });
      }
      v2.addMessage(doc, { thread: createdId, by: viewer.person, byAgent: false, to: effectiveTo, text: trimmed, at });
      if (effectiveTo === 'agent') v2.setThreadState(doc, createdId, 'agent-working');
    });
    setText('');
    writeSavedTo(state.meta.id ?? state.epic?.id ?? null, createdId, viewer.person, encodeTo(effectiveTo));
    onCreated(createdId);
  };

  // A deprecated task is read-only: no new threads.
  const canComment = v2.can('comment', viewer, { ...state, task: taskId });
  if (!canComment.ok) {
    return (
      <div className="v2-task-composer" data-testid="task-thread-composer">
        <p className="v2-th-composer v2-th-mu" data-testid="task-composer-read-only">
          {canComment.why}
        </p>
      </div>
    );
  }

  return (
    <div className="v2-task-composer" data-testid="task-thread-composer">
      <form
        className="v2-th-composer"
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
      >
        <div className="v2-th-row v2-th-small" role="group" aria-label="Send to">
          <span className="v2-th-mu">To</span>
          <button
            type="button"
            className={`v2-th-btn v2-th-sm${effectiveTo === 'thread' ? ' v2-th-on' : ''}`}
            data-testid="task-to-thread"
            aria-pressed={effectiveTo === 'thread' ? 'true' : 'false'}
            onClick={() => setTo('thread')}
          >
            The thread
          </button>
          <GuardedButton
            allowed={agentOk}
            why={agentWhy}
            active={effectiveTo === 'agent'}
            className={`v2-th-btn v2-th-sm${effectiveTo === 'agent' ? ' v2-th-on' : ''}`}
            testId="task-to-agent"
            onClick={() => setTo('agent')}
          >
            <BotIcon size={11} />
            <span>My agent</span>
          </GuardedButton>
          {otherPeople.length > 0 && (
            <select
              className="v2-th-select"
              aria-label="Send to person"
              data-testid="task-to-person-select"
              value={typeof effectiveTo === 'object' ? effectiveTo.person : ''}
              onChange={(e) => {
                const name = e.target.value;
                setTo(name ? { person: name } : 'thread');
              }}
            >
              <option value="">A person</option>
              {otherPeople.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="v2-th-input-row">
          <textarea
            rows={1}
            className="v2-th-input"
            aria-label="Start a thread about this task"
            data-testid="task-composer-input"
            placeholder={effectiveTo === 'agent' ? 'Ask your agent about this task…' : 'Start a thread about this task…'}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                handleSend();
              }
            }}
          />
          <button type="submit" className="v2-th-btn v2-th-pri" data-testid="task-composer-send" disabled={text.trim() === ''}>
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
