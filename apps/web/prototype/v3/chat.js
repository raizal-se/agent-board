// v3 prototype · chat.js
// The chat bar, scoped to the open item. People decide; the agent explains and drafts on request.
// Files become Sources (nothing uploads: only the name is kept).
import { html, icon } from './shell.js';

const AGENT = "Theo's agent";

/** about: 'plan' | a task, question, Part or risk id. `where` keeps element ids unique when two bars show. */
export function chatBar(store, about, { label, placeholder, compact = false, where = '' } = {}) {
  const s = store.state;
  const ui = store.ui;
  const thread = s.chat[about] || [];
  const draft = (ui.drafts || {})[about] || '';
  const id = `chat-${where}${about.replace(/[^\w-]/g, '_')}`;
  const shown = compact ? thread.slice(-2) : thread;
  const empty = about === 'plan' && !s.epic.direction;
  const ph = placeholder || (about === 'plan' ? 'Ask or add to the Plan…' : `Ask about ${about}…`);
  return html`<section class="chat${compact ? ' compact' : ''}" aria-label="${label || (about === 'plan' ? 'Chat about the plan' : `Chat about ${about}`)}">
    ${shown.length ? html`<ol class="thread" data-scroll="${id}-thread">${shown.map((m) => html`<li class="msg ${m.by === AGENT ? 'agent' : 'person'}"><span class="who">${m.by}</span><span class="text">${m.text}</span></li>`)}</ol>` : ''}
    ${empty ? html`<p class="hint">Attach notes, then ask for a draft. The agent drafts a direction, scope and Parts; You and Theo agree it.</p>
      <div class="quick-row"><button type="button" class="btn" data-act="chat-quick" data-about="plan" data-text="Draft the plan from our notes" data-where="${where}" data-key="quick-draft" data-test="quick-draft">${icon('spark')}<span>Draft the plan from our notes</span></button></div>` : ''}
    <form class="chatform" data-form="chat" data-about="${about}" data-where="${where}">
      <label class="sr-only" for="${id}">${ph}</label>
      <input id="${id}" name="text" type="text" autocomplete="off" enterkeyhint="send" data-key="chat-${where}${about}" data-draft="${about}" data-test="chat-input" placeholder="${ph}" value="${draft}">
      <button type="submit" class="icon-btn send" aria-label="Send" data-key="chat-${where}${about}-send">${icon('send')}</button>
      <label class="icon-btn attach" title="Attach a file">${icon('clip')}<span class="sr-only">Attach a file</span><input type="file" class="sr-only" data-about="${about}" data-where="${where}" data-key="chat-${where}${about}-attach"></label>
    </form>
  </section>`;
}
