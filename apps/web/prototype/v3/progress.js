// v3 prototype · progress.js
// Progress: the Epic line (Done · Unknown · At risk), what is live and next, and every task with one chip.
// Desktop shows all three lines at once. Phone opens the worst line and folds the others.
import * as R from './rules.js';
import { html, icon, chip, open, receiptBanner } from './shell.js';

const ORDER = ['In progress', 'Ready', 'Waiting', 'Done'];
const LINE = {
  done: { label: 'Done', icon: 'check', tone: 'ok' },
  unknown: { label: 'Unknown', icon: 'question', tone: 'info' },
  risk: { label: 'At risk', icon: 'warn', tone: 'bad' },
};
// No risks: the same slot says On track. Unknown stays its own line.
const ON_TRACK = { label: 'On track', icon: 'check', tone: 'ok' };
const lineOf = (k, line) => (k === 'risk' && line.risk.onTrack ? ON_TRACK : LINE[k]);
const SIMULATED = 'Checks, deploys and PRs here are illustrative demo data.';

function unknownItems(line) {
  return line.unknown.items.map((x) => {
    if (x.id) return open(x.id, x.deferred ? `${x.text} (deferred)` : x.text, 'chip-link');
    if (x.ids) return html`<span class="u-item">${x.text}: ${x.ids.map((id, i) => html`${i ? ', ' : ''}${open(id, id)}`)}</span>`;
    return html`<span class="u-item">${x.text}</span>`;
  });
}
function riskItems(line, phone) {
  if (!line.risk.items.length) return html`<span class="muted">Nothing at risk${line.risk.onTrack ? ' · Unknown stays open above' : ''}</span>`;
  return html`<ul class="risk-list">${line.risk.items.map((r) => html`<li><button type="button" class="risk-item" data-act="open" data-id="${r.id}" data-key="risk-${r.id}" data-test="risk-item">
    ${icon('warn')}<span>${phone ? r.phone : r.short} · ${r.owner}</span>${icon('chev')}</button></li>`)}</ul>`;
}

function taskRow(ctx, t) {
  const { s, phone } = ctx;
  const st = R.taskState(s, t);
  const rests = R.restsOn(s, t.id);
  const live = st.state === 'Done' ? R.liveStatus(s, t) : null;
  const doneText = live ? (live.live ? 'check passed · live' : live.text ? `check passed · ${live.text}` : 'check passed') : '';
  return html`<li><button type="button" class="task-row" data-act="open" data-id="${t.id}" data-key="task-${t.id}" data-test="task" data-task="${t.id}" data-state="${st.state}">
    <span class="tr-top"><span class="tid">${t.id}</span><span class="tr-title">${t.title}</span>${chip(st.state)}</span>
    <span class="tr-sub">${R.ownerName(t)}${!t.owner && t.proposedOwner ? ' (proposed)' : ''} · ${st.state === 'Done' ? doneText : `because ${st.because}`}</span>
    ${st.state === 'Waiting' ? html`<span class="tr-label" data-test="task-label">${R.label(s, t.id)}</span>` : ''}
    ${phone ? '' : rests.map((r) => html`<span class="tr-rests" data-test="rests-on">${r.text}</span>`)}
    ${t.note && !phone ? html`<span class="tr-note">Note: ${t.note}</span>` : ''}
  </button></li>`;
}

function taskGroups(ctx) {
  const { s } = ctx;
  if (!s.tasks.length) return html`<p class="muted">No tasks yet. They come from the plan once its Parts are agreed.</p>`;
  const by = Object.fromEntries(ORDER.map((k) => [k, []]));
  for (const t of s.tasks) by[R.taskState(s, t).state].push(t);
  return ORDER.filter((k) => by[k].length).map((k) => html`<section class="tgroup" aria-labelledby="tg-${k.replace(' ', '-')}">
    <h3 id="tg-${k.replace(' ', '-')}" class="sub">${k} <span class="muted">· ${by[k].length}</span></h3>
    <ul class="task-list">${by[k].map((t) => taskRow(ctx, t))}</ul></section>`);
}

function release(s) {
  const nx = R.nextRelease(s);
  return html`<dl class="kv release" data-test="release"><div><dt>Live now</dt><dd>${R.liveNow(s)}</dd></div>${nx ? html`<div><dt>Next</dt><dd>${nx}</dd></div>` : ''}</dl>`;
}

export function progressView(ctx) {
  const { s, ui, phone } = ctx;
  const line = R.epicLine(s);
  const exportBtn = html`<button type="button" class="btn" data-act="open" data-id="export" data-key="export-btn" data-test="export">${icon('file')}Preview export</button>`;

  if (phone) {
    const worstKey = { 'At risk': 'risk', Unknown: 'unknown', 'On track': 'done' }[line.worst];
    const summary = {
      risk: line.risk.onTrack ? 'nothing at risk' : `${line.risk.count}`,
      unknown: `${line.unknown.count}`,
      done: `${line.done.short} · ${line.done.met}/${line.done.criteria} met`,
    };
    const body = { risk: riskItems(line, true), unknown: html`<p class="u-items">${unknownItems(line)}</p>`, done: html`<p>${line.done.text}</p>` };
    const disc = (k) => {
      const isOpen = ui.progressOpen[k] ?? k === worstKey;
      const L = lineOf(k, line);
      return html`<div class="pline l-${L.tone}${isOpen ? ' open' : ''}" data-test="line-${k}">
        <button type="button" class="disclose line-toggle" data-act="toggle" data-bag="progressOpen" data-id="${k}" data-open="${isOpen ? 'true' : 'false'}" aria-expanded="${isOpen ? 'true' : 'false'}" data-key="line-${k}">
          ${icon(L.icon, 'tone')}<span class="pl-label">${L.label}</span><span class="pl-sum">${summary[k]}</span>${icon(isOpen ? 'down' : 'chev')}</button>
        ${isOpen ? html`<div class="pl-body">${body[k]}</div>` : ''}
      </div>`;
    };
    const liveShort = R.liveNow(s).split(' since ')[0];
    return html`<div class="progress phone">
      ${receiptBanner(ctx, 'progress')}
      <h2 class="sr-only">Epic line</h2>
      ${['risk', 'unknown', 'done'].map(disc)}
      <p class="caption" data-test="simulated">${SIMULATED}</p>
      <p class="live-short" data-test="release">Live ${liveShort}${s.release ? ` · Next ${R.day(s.release.at)}` : ''}</p>
      <h2 class="sec-h">Tasks</h2>
      ${taskGroups(ctx)}
      <div class="actions">${exportBtn}</div>
    </div>`;
  }

  const row = (k, content) => {
    const L = lineOf(k, line);
    return html`<div class="line l-${L.tone}" tabindex="-1" data-key="line-${k}" data-test="line-${k}">
      <dt>${icon(L.icon, 'tone')}<span>${L.label}</span>${k === 'done' || L === ON_TRACK ? '' : html`<span class="ln-n">${k === 'risk' ? line.risk.count : line.unknown.count}</span>`}</dt>
      <dd>${content}</dd></div>`;
  };
  return html`<div class="progress">
    ${receiptBanner(ctx, 'progress')}
    <div class="pr-head"><h2 class="sec-h big">Epic line</h2>${exportBtn}</div>
    <dl class="lines">
      ${row('done', html`${line.done.text}`)}
      ${row('unknown', html`<span class="u-items">${unknownItems(line)}</span>`)}
      ${row('risk', riskItems(line, false))}
    </dl>
    ${release(s)}
    <p class="caption" data-test="simulated">${SIMULATED}</p>
    <h2 class="sec-h">Tasks</h2>
    ${taskGroups(ctx)}
  </div>`;
}
