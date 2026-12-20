// v3 prototype · plan.js
// The Plan: one agreement (direction, scope, Parts with criteria), its questions and decisions.
// Empty shows only the chat. Draft shows the agree bar. Changed shows who still gives Still OK.
import * as R from './rules.js';
import { html, icon, chip, open, diffView, receiptBanner } from './shell.js';
import { chatBar } from './chat.js';
import { agreeBar, stillOkPanel, questionLine, editForm, pendingChanges, textWaiting } from './sheet.js';

const CRIT_ICON = { Met: 'check', Missed: 'warn', 'Not measured': 'ring' };
const isSigner = (s, p) => R.signers(s).includes(p);
const myStillOk = (s, id) => R.allActions(s).find((a) => a.kind === 'stillok' && a.target === id && a.person === s.viewer);

function signerMarks(s, { short = false } = {}) {
  return R.signers(s).map((p) => {
    const current = R.texts(s).every((t) => t.signed[p] === t.version);
    const any = R.texts(s).every((t) => t.signed[p] != null);
    const role = short ? '' : ` (${R.roleOf(s, p)})`;
    if (current) return html`<span class="signer ok">${icon('check')}<span>${p}${role}</span><span class="sr-only"> signed</span></span>`;
    return html`<span class="signer pending">${icon('clock')}<span>${p}${role} · ${any ? 'Still OK pending' : 'not yet'}</span></span>`;
  });
}

function planHeader(ctx) {
  const { s, phone } = ctx;
  const st = R.planState(s);
  const dot = html`<span class="sep" aria-hidden="true">·</span>`;
  const marks = signerMarks(s, { short: phone }).flatMap((m, i) => (i ? [dot, m] : [m]));
  if (st === 'Draft') return agreeBar(ctx);
  if (st === 'Agreed') {
    return html`<div class="plan-head" data-test="plan-head">
      <p class="ph-line">${chip('Agreed', `Agreed ${R.day(s.epic.agreedAt)}`)}${marks}</p>
      ${phone ? '' : open('history', html`${icon('history')}History ${icon('chev')}`, 'ph-hist')}
    </div>`;
  }
  const waiting = R.actions(s).filter((a) => a.kind === 'stillok' && R.isText(s, a.target));
  const all = R.allActions(s).filter((a) => a.kind === 'stillok' && R.isText(s, a.target));
  return html`<div class="plan-head changed" data-test="plan-head">
    <p class="ph-line">${chip('Changed', `Changed since ${R.day(s.epic.agreedAt)}`)}${marks}</p>
    <p class="label" data-test="plan-waiting">${waiting.length ? `Waiting: ${R.sentence(s, waiting)}` : all.length ? all[0].why : ''}</p>
    ${phone ? '' : open('history', html`${icon('history')}History ${icon('chev')}`, 'ph-hist')}
  </div>`;
}

function directionBlock(ctx) {
  const { s, ui, phone } = ctx;
  const d = s.epic.direction;
  const st = R.textState(s, d);
  const editing = ui.editing?.kind === 'direction';
  const mine = myStillOk(s, 'direction');
  const canEdit = isSigner(s, s.viewer) && st !== 'Draft' && !editing;
  let changed = '';
  if (st === 'Changed') {
    if (mine) changed = stillOkPanel(ctx, 'direction', mine, { head: true });
    else {
      const ch = pendingChanges(s, 'direction');
      changed = html`<div class="changed-box" data-test="pending-change"><p class="changed-title">Direction changed by ${d.editedBy} · nothing is blocked</p>${ch.lines.map((l) => diffView(l.before, l.after))}<p class="label">${textWaiting(s, 'direction')}</p></div>`;
    }
  }
  const src = (id) => (R.byId(s.sources, id) ? open(`source:${id}`, html`${icon('ext')}${id}`, 'src-link') : '');
  const why = s.epic.why;
  return html`<section class="dir" aria-labelledby="dir-h" data-test="direction">
    <div class="sec-row"><h2 id="dir-h" class="sec-h">Direction</h2>${chip(st, `${st} v${d.version}`)}
      ${canEdit ? html`<button type="button" class="btn ghost small" data-act="edit" data-kind="direction" data-id="direction" data-key="edit-direction-direction" data-test="edit-direction">${icon('pencil')}Edit</button>` : ''}</div>
    ${editing ? editForm(ctx, 'direction', 'direction') : html`<p class="dir-text${phone ? ' clamp' : ''}">${d.text}</p>`}
    ${changed}
    <dl class="kv plan-kv">
      ${why ? html`<div><dt>Why</dt><dd>${why.text} ${(why.sources || []).map(src)}</dd></div>` : ''}
      ${s.epic.scope ? html`<div><dt>Scope</dt><dd><span class="scope-in"><span class="muted">In:</span> ${s.epic.scope.in.join(' · ')}</span><span class="scope-out"><span class="muted">Out:</span> ${s.epic.scope.out.join(' · ')}</span></dd></div>` : ''}
      ${s.epic.assumptions.length ? html`<div><dt>Assumption</dt><dd>${s.epic.assumptions.join(' · ')}</dd></div>` : ''}
    </dl>
  </section>`;
}

function criterionRow(ctx, c) {
  const { s, ui } = ctx;
  const cs = R.criterionState(s, c);
  const editing = ui.editing?.kind === 'criterion' && ui.editing.id === c.id;
  const canEdit = isSigner(s, s.viewer) && R.partState(s, c.part) !== 'Draft';
  return html`<li class="crit c-${cs.state === 'Met' ? 'ok' : cs.state === 'Missed' ? 'bad' : 'muted'}" data-test="criterion" data-crit="${c.id}">
    ${icon(CRIT_ICON[cs.state])}
    <div class="crit-main">
      ${editing ? editForm(ctx, 'criterion', c.id) : html`<p>${open(c.id, html`<span class="cid">${c.id}</span> ${c.text}`, 'plain')}</p>
        ${c.example ? html`<p class="example">e.g. ${c.example}</p>` : ''}
        <p class="cstate" data-test="crit-state">${cs.text}</p>`}
    </div>
    ${canEdit && !editing ? html`<button type="button" class="icon-btn" data-act="edit" data-kind="criterion" data-id="${c.id}" data-key="edit-criterion-${c.id}" aria-label="Edit ${c.id}" data-test="edit-crit">${icon('pencil')}</button>` : ''}
  </li>`;
}

function taskChips(s, part) {
  const ts = s.tasks.filter((t) => t.part === part.id);
  if (!ts.length) return '';
  return html`<span class="task-chips">${ts.map((t) => {
    const st = R.taskState(s, t).state;
    return html`<button type="button" class="tchip t-${st.replace(' ', '-').toLowerCase()}" data-act="open" data-id="${t.id}" data-key="tchip-${t.id}">${t.id}<span class="muted"> ${st}</span></button>`;
  })}</span>`;
}

/** A Part with its criteria, questions, decisions and pending Still OK. Used on the Plan and in the sheet. */
export function partBlock(ctx, part, { inSheet = false } = {}) {
  const { s } = ctx;
  const st = R.textState(s, part);
  const qs = s.questions.filter((q) => q.on.id === part.id);
  const decs = s.decisions.filter((d) => d.part === part.id);
  const mine = myStillOk(s, part.id);
  let changed = '';
  if (st === 'Changed') {
    if (mine) changed = stillOkPanel(ctx, part.id, mine, { head: true });
    else {
      const ch = pendingChanges(s, part.id);
      const w = textWaiting(s, part.id);
      changed = html`<div class="changed-box" data-test="pending-change"><p class="changed-title">Changed by ${part.editedBy}</p>${ch.lines.map((l) => html`<p class="lid">${l.line}</p>${diffView(l.before, l.after)}`)}${w ? html`<p class="label">${w}</p>` : ''}</div>`;
    }
  }
  const hid = `${inSheet ? 'sheet-' : ''}part-${part.id}`; // the Plan and the panel can show the same Part at once
  return html`<section class="part" data-test="part" data-part="${part.id}" aria-labelledby="${hid}">
    <div class="part-head">
      ${inSheet ? '' : html`<h3 id="${hid}" class="part-title"><span class="pid">${part.id}</span> ${part.title}</h3>`}
      ${inSheet ? html`<span id="${hid}" class="sr-only">${part.id} ${part.title}</span>` : ''}
      ${chip(st, `${st} v${part.version}`)}
      ${taskChips(s, part)}
    </div>
    <ul class="crit-list">${R.criteriaOf(s, part.id).map((c) => criterionRow(ctx, c))}</ul>
    ${qs.length ? html`<ul class="q-list">${qs.map((q) => questionLine(ctx, q))}</ul>` : ''}
    ${decs.length ? html`<p class="decs"><span class="muted">Decisions</span> ${decs.map((d) => open(d.id, `${d.id} ${d.title}${d.replacedBy ? ` · replaced by ${d.replacedBy}` : ''}`, 'dec'))}</p>` : ''}
    ${changed}
  </section>`;
}

function phonePart(ctx, part) {
  const { s, ui } = ctx;
  const st = R.textState(s, part);
  const cs = R.criteriaOf(s, part.id);
  const n = (k) => cs.filter((c) => R.criterionState(s, c).state === k).length;
  const met = n('Met');
  const counts = [`${met}/${cs.length} met`, n('Missed') ? `${n('Missed')} missed` : '', n('Not measured') ? `${n('Not measured')} not measured` : ''].filter(Boolean).join(' · ');
  const q = s.questions.find((x) => x.on.id === part.id && !R.isSettled(s, x));
  const mine = myStillOk(s, part.id);
  const def = !!mine || st === 'Changed' || st === 'Draft';
  const isOpen = ui.planOpen[part.id] ?? def;
  const sum = q ? html`<span class="ps-q">${icon('question')}${q.id}</span>` : html`<span class="ps-met" data-test="part-counts">${counts}</span>`;
  return html`<div class="ppart${isOpen ? ' open' : ''}">
    <button type="button" class="disclose part-toggle" data-act="toggle" data-bag="planOpen" data-id="${part.id}" data-open="${isOpen ? 'true' : 'false'}" aria-expanded="${isOpen ? 'true' : 'false'}" data-key="ptoggle-${part.id}" data-test="part-toggle">
      <span class="pt-main"><span class="pid">${part.id}</span> ${part.short}</span>
      ${st === 'Agreed' ? '' : html`<span class="pt-state">${st}</span>`}${sum}${icon(isOpen ? 'down' : 'chev')}</button>
    ${isOpen ? partBlock(ctx, part, { inSheet: true }) : ''}
  </div>`;
}

export function planView(ctx) {
  const { s, phone } = ctx;
  const st = R.planState(s);
  if (st === 'Empty') {
    return html`<div class="plan plan-empty" data-test="plan-empty">
      <h2 class="sec-h big">No plan yet</h2>
      <p class="lede">A plan is one short agreement: where the work is going, what is in and out, and how you will know it worked. Product and Engineering agree it once; later changes ask only the people they touch.</p>
      ${chatBar(ctx.store, 'plan', { label: 'Start the plan' })}
    </div>`;
  }
  // Desktop puts History in the plan header; the footer carries it only where the header has none.
  const foot = html`<div class="plan-foot">
    ${open('sources', html`${icon('file')}Sources (${s.sources.length}) ${icon('chev')}`, 'foot-link')}
    ${phone || st === 'Draft' ? open('history', html`${icon('history')}History ${icon('chev')}`, 'foot-link') : ''}
  </div>`;
  const example = s.epic.example ? html`<p class="caption example-cap" data-test="example-caption">Scripted example: drafted from the sample notes in ${open('sources', 'Sources', 'plain')}. Nothing here is agreed until You and Theo agree it.</p>` : '';
  const banner = receiptBanner(ctx, 'plan');
  if (phone) {
    return html`<div class="plan phone">
      ${banner}${planHeader(ctx)}${example}
      ${directionBlock(ctx)}
      <section aria-labelledby="parts-h"><h2 id="parts-h" class="sec-h">Parts</h2>${s.parts.map((p) => phonePart(ctx, p))}</section>
      ${foot}
      ${chatBar(ctx.store, 'plan', { compact: true })}
    </div>`;
  }
  return html`<div class="plan">
    ${banner}${planHeader(ctx)}${example}
    ${directionBlock(ctx)}
    <section class="parts" aria-labelledby="parts-h"><h2 id="parts-h" class="sec-h">Parts</h2>${s.parts.map((p) => partBlock(ctx, p))}</section>
    ${foot}
    ${chatBar(ctx.store, 'plan')}
  </div>`;
}
