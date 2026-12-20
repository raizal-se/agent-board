// v3 prototype · sheet.js
// The item sheet (desktop right panel, phone full screen) and the item panels it shares with For you:
// question, Still OK, contract, plan agreement, assign, risk. Plus the one dialog: Doesn't block.
import * as R from './rules.js';
import { nextSteps } from './store.js';
import { html, icon, chip, open, actBtn, diffView, receiptBanner } from './shell.js';
import { chatBar } from './chat.js';
import { partBlock } from './plan.js';

const join = (list, sep) => list.flatMap((x, i) => (i ? [sep, x] : [x]));
const roleName = (s, p) => `${p} (${R.roleOf(s, p)})`;

// ---------------------------------------------------------------- what a sheet id points at
export function resolveSheet(s, id) {
  if (!id) return null;
  if (id === 'sources' || id === 'export') return { type: id, id };
  if (id === 'history' || id.startsWith('history:')) return { type: 'history', id, of: id.split(':')[1] || null };
  if (id.startsWith('chat:')) return { type: 'chat', id, about: id.slice(5) };
  if (id.startsWith('source:')) { const src = R.byId(s.sources, id.slice(7)); return src ? { type: 'source', id, src } : null; }
  const t = R.taskOf(s, id); if (t) return { type: 'task', id, t };
  const q = R.byId(s.questions, id); if (q) return { type: 'question', id, q };
  if (R.isText(s, id)) return { type: 'part', id };
  const c = R.byId(s.criteria, id); if (c) return { type: 'criterion', id, c };
  const d = R.byId(s.decisions, id); if (d) return { type: 'decision', id, d };
  const r = R.byId(R.risks(s), id); if (r) return { type: 'risk', id, r };
  const n = s.riskNotes.find((x) => x.risk === id); if (n) return { type: 'risk', id, note: n };
  const e = s.evidence.find((x) => x.id === id || x.ref === id); if (e) return { type: 'evidence', id, e };
  return null;
}

// ---------------------------------------------------------------- For you rows
export function rowTitle(s, a) {
  const t = R.taskOf(s, a.target);
  switch (a.kind) {
    case 'decide': { const q = R.byId(s.questions, a.target); return `Decide ${q.id} · ${q.short}`; }
    case 'stillok':
      if (a.target === 'direction') return 'Still OK on the direction';
      if (t) return `Still OK on ${t.id}'s terms · ${t.title}`;
      return `Still OK on ${a.target} · ${R.textOf(s, a.target).title}`;
    case 'agree-plan': return `Agree the plan · Draft v${s.epic.planRev}`;
    case 'agree': return `Agree ${t.id} · ${t.title}`;
    case 'agree-take': return `Agree & take ${t.id} · ${t.title}`;
    case 'take': return `Take ${t.id} · ${t.title}`;
    case 'assign': return `Assign ${t.id} · ${t.title}`;
    case 'risk': return R.byId(R.risks(s), a.target)?.short || a.target;
    default: return a.id;
  }
}
export function rowSub(s, a) {
  const fr = (a.frees || []).filter((x) => x !== a.target);
  const frees = fr.length ? `frees ${fr.join(', then ')}` : '';
  const t = R.taskOf(s, a.target);
  switch (a.kind) {
    case 'decide': return frees || `blocks ${R.byId(s.questions, a.target).blocks.join(', ')}`;
    case 'stillok': {
      if (t) return `terms changed by ${lastContractEditor(s, t)}`;
      const x = R.textOf(s, a.target);
      if (a.target === 'direction') return `changed by ${x.editedBy} · nothing is blocked`;
      return [`changed by ${x.editedBy}`, frees].filter(Boolean).join(' · ');
    }
    case 'agree-plan': return 'one signature covers all of it';
    case 'agree': return t.proposedOwner ? `then ${t.proposedOwner} can take it` : 'nobody is proposed to own it yet';
    case 'agree-take': return R.restsOn(s, t.id)[0]?.text || (t.after.length ? `after ${t.after.join(', ')}` : 'nothing comes before it');
    case 'take': return `terms agreed by ${R.requiredSigners(s, t).join(', ')}`;
    case 'assign': return 'nobody is proposed to own it';
    case 'risk': {
      const r = R.byId(R.risks(s), a.target);
      if (!r) return '';
      if (r.kind === 'commit' && r.unowned) return 'no task or PR · unowned → you';
      return r.detail.split('. ')[0];
    }
    default: return '';
  }
}
const lastContractEditor = (s, t) => s.history.filter((h) => h.kind === 'edit-contract' && h.target === t.id).at(-1)?.by || 'someone';

/** The For you detail (desktop pane, phone expanded row) for one action. */
export function detailFor(ctx, a) {
  const { s } = ctx;
  const t = R.taskOf(s, a.target);
  switch (a.kind) {
    case 'decide': { const q = R.byId(s.questions, a.target); return { title: `${q.id} · ${q.text}`, body: questionPanel(ctx, q, 'fy'), about: q.id }; }
    case 'stillok': {
      if (t) return { title: `${t.id} ${t.title} · terms changed`, body: html`${stateLine(s, t)}${contractBlock(ctx, t, 'fy')}`, about: t.id };
      const x = R.textOf(s, a.target);
      if (a.target === 'direction') return { title: `Direction changed by ${x.editedBy} · nothing is blocked`, body: stillOkPanel(ctx, 'direction', a), about: 'plan' };
      return { title: `${x.id} ${x.title} · changed by ${x.editedBy}`, body: stillOkPanel(ctx, x.id, a), about: x.id };
    }
    case 'agree-plan': return { title: `Plan · Draft v${s.epic.planRev}`, body: agreeBar(ctx, { inDetail: true }), about: 'plan' };
    case 'agree': case 'agree-take': case 'take': case 'assign':
      return { title: taskTitle(s, t), body: html`${stateLine(s, t)}${contractBlock(ctx, t, 'fy')}`, about: t.id };
    case 'risk': { const r = R.byId(R.risks(s), a.target); return { title: r.title, body: riskPanel(ctx, { r }), about: r.id }; }
    default: return { title: a.id, body: '', about: null };
  }
}
const taskTitle = (s, t) => html`${t.id} ${t.title} <span class="owner">· ${t.owner || (t.proposedOwner ? `${t.proposedOwner} (proposed)` : 'nobody proposed')}</span>`;
function stateLine(s, t) {
  const st = R.taskState(s, t);
  return html`<p class="state-line" data-test="task-state" data-state="${st.state}">${chip(st.state)}<span>because ${st.because}</span></p>${waitLink(s, t)}`;
}
function waitLink(s, t) {
  if (R.taskState(s, t).state !== 'Waiting') return '';
  const l = R.label(s, t.id);
  const w = R.waitingOn(s, t.id);
  const target = w.node ? w.node.id : w.end?.id;
  if (!target || target === t.id) return html`<p class="label" data-test="task-label">${l}</p>`;
  return html`<p class="label" data-test="task-label">${open(target, html`${l} ${icon('chev')}`)}</p>`;
}

// ---------------------------------------------------------------- question
/** `scope` keeps ids and keys unique when the same question shows in For you and in the sheet. */
export function questionPanel(ctx, q, scope = 'sheet') {
  const { s, ui, phone } = ctx;
  const p = s.viewer;
  const part = R.textOf(s, q.on.id);
  const decider = q.addressee || q.raisedBy;
  const blocksPart = q.blocks.includes(part.id);
  const blocks = join(q.blocks.map((b) => open(b, b)), ', ');
  const meta = q.cls === 'doesnt' || q.decision
    ? html`<p class="meta">Was blocking ${blocks}${blocksPart ? '' : html` · ${open(part.id, `${part.id} ${part.title}`)}`}</p>`
    : html`<p class="meta" data-test="blocks">Blocks ${blocks}${q.blocks.length === 1 ? ' only' : ''}${blocksPart ? '' : html` · ${open(part.id, `${part.id} ${part.title}`)}`}</p>`;
  const cur = q.suggestion ? R.byId(s.criteria, q.line) : null;
  const example = q.example ? html`<p class="example">Example: ${q.example}</p>` : cur ? html`<p class="example">${cur.id} now: ${R.lineText(cur)}</p>` : q.asked ? html`<p class="example">${q.asked}</p>` : '';
  const asked = html`<p class="muted small">Asked by ${q.raisedBy}${q.illustrative ? ' · illustrative' : ''}</p>`;
  const src = q.recommendedBy ? R.byId(s.sources, q.recommendedBy.source) : null;
  const rec = (o) => (o.id === q.recommended && q.recommendedBy
    ? html`<span class="rec">${icon('star')}<span>Recommended · ${q.recommendedBy.who}</span>${src ? html` ${open(`source:${src.id}`, html`${icon('ext')}${src.id}`)}` : ''}</span>`
    : '');

  if (q.cls === 'doesnt') {
    const canDecide = p === q.owner || p === decider;
    return html`${meta}${example}
      <p class="status">${chip("Doesn't block")}<span>${q.owner}: ${q.note || 'no note'}</span></p>
      <p class="rests" data-test="rests-on">${icon('minus')}<span>${q.blocks.join(', ')} proceeds assuming: ${q.assumption || 'nothing stated'}. ${q.id} stays under Unknown until someone decides it.</span></p>
      ${canDecide ? decideForm(ctx, q, scope, { label: 'Decide now', why: rec, steps: false }) : html`<p class="label">${q.owner} or ${decider} can still decide it</p>`}${asked}`;
  }
  if (q.decision) {
    const d = R.decisionOf(s, q);
    const now = R.currentDecision(s, q); // a later suggestion may have replaced this choice
    const settled = R.isSettled(s, q);
    return html`${meta}${example}
      <p class="status">${chip('Decided')}<span>${d.by} chose <strong>${d.chosen}</strong> · ${d.at}</span></p>
      ${now !== d ? html`<p class="rests" data-test="replaced-by">${icon('pencil')}<span>Replaced in ${open(now.fromQuestion, now.fromQuestion, 'plain')}: ${now.by} accepted <strong>${now.chosen}</strong> · ${now.at}</span></p>` : ''}
      ${settled ? html`<p class="agreed" data-test="agreed-line">${icon('check')}<span>${R.agreedLine(s, q)}</span></p>` : html`<p class="label" data-test="question-label">${now.part} waits for Still OK · ${R.label(s, q.id)}</p>`}
      ${asked}`;
  }
  if (decider !== p) {
    return html`${meta}${example}
      <ul class="opt-list">${q.options.map((o) => html`<li><span>${o.label}${o.effect ? html` <span class="opt-effect">→ ${o.effect}</span>` : ''}</span>${rec(o)}</li>`)}</ul>
      <p class="label" data-test="question-label">${R.label(s, q.id) || `Waiting on ${decider} · decide ${q.id}`}</p>${asked}`;
  }
  return html`${meta}${example}${decideForm(ctx, q, scope, { label: 'Decide', why: rec, steps: true })}${asked}`;
}

function decideForm(ctx, q, scope, { label, why: rec, steps: withSteps }) {
  const { s, ui, phone } = ctx;
  const chosen = ui.choice[q.id];
  const a = R.allActions(s).find((x) => x.kind === 'decide' && x.target === q.id);
  const steps = withSteps && a ? nextSteps(s, a, chosen || q.recommended || q.options[0].id) : [];
  const k = `${scope}-${q.id}`;
  return html`<fieldset class="options" data-test="options">
      <legend class="sr-only" data-test="options-legend">${q.id}: ${q.text}</legend>
      ${q.options.map((o) => html`<div class="opt${chosen === o.id ? ' on' : ''}">
        <input type="radio" id="opt-${k}-${o.id}" name="choice-${k}" value="${o.id}" data-choice="${q.id}" data-key="opt-${k}-${o.id}" ${chosen === o.id ? 'checked' : ''} data-test="option" data-option="${o.id}">
        <label for="opt-${k}-${o.id}"><span class="opt-label">${phone ? o.phone || o.label : o.label}</span>${o.effect ? html`<span class="opt-effect"> → ${o.effect}</span>` : ''}</label>
        ${rec(o)}
      </div>`)}
    </fieldset>
    ${steps.length ? html`<p class="next" data-test="next">Next: ${steps.join(', then ')}.</p>` : ''}
    <div class="actions">
      ${actBtn({ label, data: { kind: 'decide', q: q.id, 'action-id': a?.id || `decide:${q.id}` }, ready: !!chosen, why: 'Choose an option first', primary: true, key: `decide-${k}`, test: 'decide' })}
      ${q.cls === 'doesnt' ? '' : actBtn({ label: "Doesn't block…", act: 'doesnt', data: { kind: 'question', target: q.id }, key: `doesnt-${k}`, test: 'doesnt' })}
    </div>`;
}

/** One line per question under a Part. The words carry the state; the icon only repeats it. */
export function questionLine(ctx, q) {
  const { s } = ctx;
  const qs = R.questionState(s, q);
  const decider = q.addressee || q.raisedBy;
  let text;
  let ic = 'question';
  if (q.cls === 'doesnt') { text = `${q.id} doesn't block ${q.blocks.join(', ')} (${q.owner})${q.assumption ? ` · assumes ${q.assumption}` : ''} · stays under Unknown`; ic = 'minus'; }
  else if (!q.decision) text = `${q.id} blocks ${q.blocks.join(', ')} · ${R.verb([decider], 'decides', 'decide')}`;
  else if (qs.settled) { text = `${q.id} · ${R.agreedLine(s, q)}`; ic = 'check'; }
  else { const d = R.currentDecision(s, q); text = `${q.id} decided: ${d.chosen}${R.replacedNote(s, q)} · ${d.part} waits for Still OK`; ic = 'clock'; }
  return html`<li class="qline q-${qs.state === 'Blocks' ? 'warn' : qs.settled && q.decision ? 'ok' : 'muted'}" data-test="question-line" data-q="${q.id}">${icon(ic)}${open(q.id, text, 'plain')}</li>`;
}

// ---------------------------------------------------------------- Still OK on the direction or a Part
export function pendingChanges(s, id) {
  const t = R.textOf(s, id);
  const behind = R.signers(s).filter((x) => t.signed[x] != null && t.signed[x] < t.version).sort((a, b) => t.signed[a] - t.signed[b]);
  return behind.length ? R.changesSince(s, id, behind[0]) : { lines: [], why: [], signedVersion: t.version };
}
export function textWaiting(s, id) {
  const all = R.allActions(s).filter((a) => a.kind === 'stillok' && a.target === id);
  const ready = all.filter((a) => a.ready);
  if (ready.length) return `Waiting on ${R.uniq(ready.map((a) => a.person)).join(', ')} · ${R.phrase(s, ready[0])}`;
  if (all.length) return R.label(s, id) || all[0].why || '';
  return '';
}
function whyLinks(s, id, signedV) {
  return s.history
    .filter((h) => (h.part === id || h.target === id) && h.version > signedV && !h.wordingOnly && h.why)
    .map((h) => html`<p class="why-line">Why: ${h.question ? open(h.question, html`${h.why} ${icon('ext')}`) : h.why}</p>`);
}

export function stillOkPanel(ctx, id, a, { head = false } = {}) {
  const { s, ui } = ctx;
  const p = s.viewer;
  const t = R.textOf(s, id);
  const ch = R.changesSince(s, id, p);
  const isDir = id === 'direction';
  const parts = s.parts.length ? `${s.parts[0].id}–${s.parts.at(-1).id}` : 'the Parts';
  const picking = isDir && ui.reopenPick;
  return html`<div class="stillok" data-test="stillok-panel" data-target="${id}">
    ${head ? html`<p class="changed-title">${isDir ? 'Direction' : `${t.id} ${t.title}`} changed by ${t.editedBy}${isDir ? ' · nothing is blocked' : ''}</p>` : ''}
    ${ch.lines.length ? ch.lines.map((l) => html`${isDir ? '' : html`<p class="lid">${l.line}</p>`}${diffView(l.before, l.after)}`) : html`<p class="muted">No sentence changed.</p>`}
    ${whyLinks(s, id, ch.signedVersion || 0)}
    ${ch.lines.length ? html`<details class="signed"><summary>Signed v${ch.signedVersion} stays visible</summary>
      ${ch.lines.map((l) => html`<p>${isDir ? '' : html`<span class="lid">${l.line}</span> `}${l.before}</p>`)}
      <p class="muted small">The version ${p} signed. History keeps every version.</p></details>` : ''}
    ${isDir ? html`<p class="ask-line">Do ${parts} still serve it?</p>` : ''}
    ${picking ? reopenPicker(ctx) : ''}
    ${ui.suggest && ui.suggest.part === id ? suggestForm(ctx, a?.id) : a && !picking ? html`<div class="actions">
      ${isDir
        ? actBtn({ label: 'Reopen a part…', act: 'reopen-pick', key: 'reopen-pick', test: 'reopen-part' })
        : actBtn({ label: 'Suggest a change…', act: 'suggest-open', data: { part: id }, key: `suggest-${id}`, test: 'suggest' })}
      ${actBtn({ label: 'Still OK', data: { kind: 'stillok', target: id, 'action-id': a.id }, ready: a.ready, why: a.why || '', primary: true, key: `stillok-${id}`, test: 'stillok' })}
    </div>` : ''}
  </div>`;
}
function reopenPicker(ctx) {
  const { s, ui } = ctx;
  return html`<fieldset class="pick" data-test="reopen-picker"><legend>Which part no longer serves the new direction?</legend>
    ${s.parts.map((p, i) => html`<label class="pick-row"><input type="radio" name="reopen-part" value="${p.id}" data-key="${i ? `reopen-${p.id}` : 'reopen-first'}" ${ui.reopenChoice === p.id ? 'checked' : ''}> ${p.id} ${p.title}</label>`)}
    <p class="hint">You give Still OK on the direction and reopen that part for the other signer.</p>
    <div class="actions"><button type="button" class="btn" data-act="cancel" data-back="reopen-pick" data-key="reopen-cancel">Cancel</button>
    ${actBtn({ label: 'Reopen', data: { kind: 'reopenPart' }, ready: !!ui.reopenChoice, why: 'Choose a part first', primary: true, key: 'reopen-go', test: 'reopen-go' })}</div>
  </fieldset>`;
}

export function suggestForm(ctx, actionId) {
  const { s, ui } = ctx;
  const sg = ui.suggest;
  const p = s.viewer;
  const lines = sg.part === 'plan' ? s.criteria : R.criteriaOf(s, sg.part);
  const line = R.byId(s.criteria, sg.line) || lines[0];
  const part = R.textOf(s, line.part);
  const editor = R.isPerson(s, part.editedBy) && part.editedBy !== p ? part.editedBy : s.epic.owner !== p ? s.epic.owner : s.epic.signers.engineering;
  const units = R.unitChoices(s, line.id)[0]; // the line holds a decided unit (C3.1 holds U12's choice)
  const kind = sg.kind === 'unit' && !units ? 'wording' : sg.kind;
  const err = sg.error ? html`aria-invalid="true" aria-describedby="suggest-error"` : '';
  return html`<form class="suggest" data-form="suggest" data-action-id="${actionId || ''}" data-test="suggest-form">
    <fieldset><legend>Suggest a change to ${sg.part === 'plan' ? 'the plan' : sg.part}</legend>
      <div class="field-row">
        <label class="field">Line <select name="suggest-line" data-key="suggest-line">${lines.map((c) => html`<option value="${c.id}" ${c.id === line.id ? 'selected' : ''}>${c.id} ${c.text}</option>`)}</select></label>
        <label class="field">Change <select name="suggest-kind" data-key="suggest-kind" data-test="suggest-kind">
          <option value="example" ${kind === 'example' ? 'selected' : ''}>Add an example</option>
          <option value="wording" ${kind === 'wording' ? 'selected' : ''}>Reword the line</option>
          ${units ? html`<option value="unit" ${kind === 'unit' ? 'selected' : ''}>Change the unit</option>` : ''}</select></label>
      </div>
      ${kind === 'unit'
        ? html`<label class="field">New unit
          <select name="suggest-unit" data-key="suggest-unit" data-test="suggest-unit" ${err}>${units.options.map((o) => html`<option value="${o.id}" ${o.id === (sg.unit || units.options[0].id) ? 'selected' : ''}>${o.label} · e.g. ${o.apply.example}</option>`)}</select></label>`
        : html`<label class="field">${kind === 'example' ? 'Example' : 'New wording'}
          <input name="suggest-text" type="text" autocomplete="off" data-key="suggest-text" data-test="suggest-text" value="${sg.text || ''}" placeholder="${kind === 'example' ? 'a plan approval plus 2 questions adds 3' : line.text}" ${err}></label>`}
    </fieldset>
    ${units && kind !== 'example' && !sg.error ? html`<p class="hint" data-test="held-hint">${line.id} holds ${units.q.id}'s choice “${units.held.holds}”. ${kind === 'unit' ? 'The new unit changes its text and example together.' : 'Keep it in the wording, or choose Change the unit.'}</p>` : ''}
    ${sg.error ? html`<p class="error" id="suggest-error" data-test="suggest-error">${icon('warn')}<span>${sg.error}</span></p>` : ''}
    <p class="hint">${R.verb([editor], 'decides', 'decide')} it. ${sg.part === 'plan' ? 'Agreeing waits' : 'Your Still OK waits'} until then.</p>
    <div class="actions"><button type="button" class="btn" data-act="cancel" data-back="suggest-${sg.part}" data-key="suggest-cancel">Cancel</button>
      <button type="submit" class="btn primary" data-key="suggest-send" data-test="suggest-send">Send suggestion</button></div>
  </form>`;
}

// ---------------------------------------------------------------- the plan's one agreement
export function agreeBar(ctx, { inDetail = false } = {}) {
  const { s, ui } = ctx;
  const p = s.viewer;
  const acts = R.allActions(s);
  const w = R.planWaiting(s, acts);
  const oq = R.openQuestions(s);
  const range = s.parts.length ? `${s.parts[0].id}–${s.parts.at(-1).id}` : 'the Parts';
  const mine = acts.find((x) => x.kind === 'agree-plan' && x.person === p);
  const still = oq.blocking.length ? html`Still open: ${join(oq.blocking.map((q) => html`${open(q.id, q.id)}, blocking ${q.blocks.join(', ')}${q.blocks.length === 1 ? ' only' : ''}`), '; ')}.` : 'Nothing blocks.';
  const deferred = oq.deferred.length ? html` Deferred, still Unknown: ${join(oq.deferred.map((q) => open(q.id, q.id)), ', ')}.` : '';
  return html`<section class="agree-bar${inDetail ? ' in-detail' : ''}" data-test="agree-bar" aria-label="Agree the plan">
    <p class="ab-head">${chip('Draft', `Draft v${s.epic.planRev}`)}<span>one signature covers all of it${w.persons.length ? ` · waiting on ${w.persons.join(' · ')}` : ''}</span></p>
    <p>${p === 'You' ? 'You agree' : `${p} agrees`} to: direction, scope, ${range}. ${still}${deferred}</p>
    ${inDetail ? planTerms(s) : ''}
    ${ui.suggest && ui.suggest.part === 'plan' ? suggestForm(ctx, mine?.id) : mine
      ? html`<div class="actions">
          ${s.criteria.length ? actBtn({ label: 'Suggest a change…', act: 'suggest-open', data: { part: 'plan', line: s.criteria[0].id }, key: 'suggest-plan', test: 'suggest' }) : ''}
          ${actBtn({ label: `Agree as ${R.roleOf(s, p)}`, data: { kind: 'agree-plan', 'action-id': mine.id }, ready: mine.ready, why: mine.why || '', primary: true, key: 'agree-plan', test: 'agree-plan' })}</div>`
      : w.text ? html`<p class="label" data-test="plan-waiting">${w.target ? open(w.target, html`${w.text} ${icon('chev')}`) : w.text}</p>` : ''}
  </section>`;
}
/** What one signature covers, word for word, so nobody agrees to a summary. */
function planTerms(s) {
  return html`<div class="terms" data-test="plan-terms">
    <p><span class="muted">Direction:</span> ${s.epic.direction.text}</p>
    ${s.epic.scope ? html`<p><span class="muted">In:</span> ${s.epic.scope.in.join(' · ')}</p><p><span class="muted">Out:</span> ${s.epic.scope.out.join(' · ')}</p>` : ''}
    <ul class="terms-parts">${s.parts.map((pt) => html`<li><strong>${pt.id} ${pt.title}</strong>
      <ul>${R.criteriaOf(s, pt.id).map((c) => html`<li>${c.id} ${R.lineText(c)} <span class="muted">· ${R.ENV[c.env]}</span></li>`)}</ul></li>`)}</ul>
  </div>`;
}

// ---------------------------------------------------------------- contract (a task's terms)
export function contractBlock(ctx, t, scope = 'sheet') {
  const { s, ui } = ctx;
  const p = s.viewer;
  const cs = R.contractState(s, t);
  const v = t.contract.version;
  const after = t.after.map((id) => {
    const x = R.taskOf(s, id);
    const done = x && R.taskState(s, x).state === 'Done';
    return html`${open(id, id)}${done ? html`${icon('check', 'ok')}<span class="sr-only"> done</span>` : ''}`;
  });
  const eng = s.epic.signers.engineering;
  const sugg = (t.suggestedAfter || []).filter((id) => !t.after.includes(id));
  const signers = R.contractSigners(s, t);
  const signs = signers.map((x) => {
    const ok = t.contract.signed[x] === v;
    const role = x === t.owner && !R.requiredSigners(s, t).includes(x) ? 'owner' : R.roleOf(s, x);
    return html`<span class="signer ${ok ? 'ok' : 'pending'}">${ok ? icon('check') : ''}${x} (${role})</span>`;
  });
  const rests = R.restsOn(s, t.id);
  const changed = R.contractChangesSince(s, t, p) || (cs === 'Changed' ? R.contractChangesSince(s, t, signers.find((x) => t.contract.signed[x] !== v)) : null);
  const canEdit = [...signers, t.proposedOwner].includes(p);
  const editing = ui.editing?.kind === 'contract' && ui.editing.id === t.id;
  return html`<section class="contract" aria-labelledby="ct-${scope}-${t.id}" data-test="contract" tabindex="-1" data-key="contract-${t.id}">
    <div class="sub-row"><h3 id="ct-${scope}-${t.id}" class="sub">Contract · ${cs} v${v}</h3>
      ${canEdit && !editing ? html`<button type="button" class="btn ghost small" data-act="edit" data-kind="contract" data-id="${t.id}" data-key="edit-contract-${t.id}" data-test="edit-terms">${icon('pencil')}Edit terms</button>` : ''}</div>
    ${changed && cs === 'Changed' ? html`<div class="changed-box"><p class="changed-title">Terms changed by ${changed.by}</p>${diffView(changed.before, changed.after)}</div>` : ''}
    <p>Serves ${join(t.serves.map((c) => open(c, c)), ', ') || 'no line yet'}${t.after.length ? html` · after ${join(after, ', ')}` : ''}</p>
    ${sugg.map((id) => html`<div class="suggested-after" data-test="suggested-after" data-pred="${id}">
      <p>${icon('question')}<span>Suggested, not in the terms: ${t.id} after ${open(id, id)}. It doesn't hold ${t.id} back${p === eng ? '' : html` until ${eng} includes it`}.</span></p>
      ${p === eng ? html`<div class="actions">
        <button type="button" class="btn" data-act="settle-after" data-target="${t.id}" data-pred="${id}" data-include="true" data-key="include-${t.id}-${id}" data-test="include-after">Include</button>
        <button type="button" class="btn ghost" data-act="settle-after" data-target="${t.id}" data-pred="${id}" data-include="false" data-key="remove-${t.id}-${id}" data-test="remove-after">Remove</button></div>` : ''}
    </div>`)}
    ${editing ? editForm(ctx, 'contract', t.id) : html`<p>Done when: ${t.doneWhen.text} <span class="muted">· checked on ${R.ENV[t.doneWhen.env]}</span></p>
      <p>Users affected: ${t.usersAffected ? 'yes, so Product signs too' : 'no'}</p>`}
    <p class="signs">Signs: ${join(signs, ' · ')}${!t.owner && t.proposedOwner ? html` <span class="muted">· ${t.proposedOwner} proposed to take it</span>` : ''}</p>
    ${rests.map((r) => html`<p class="rests rests-${r.kind}" data-test="rests-on">${icon(r.kind === 'agreed' ? 'check' : r.kind === 'assumption' ? 'minus' : 'clock')}<span>${r.text}</span></p>`)}
    ${contractActions(ctx, t)}
    ${assignControls(ctx, t)}
    ${evidenceBlock(s, t)}
  </section>`;
}
function contractActions(ctx, t) {
  const { s } = ctx;
  const p = s.viewer;
  const mine = R.allActions(s).filter((a) => a.person === p && a.target === t.id && a.kind !== 'assign');
  const lbl = R.taskState(s, t).state === 'Waiting' ? R.label(s, t.id) : '';
  const usable = lbl && !lbl.startsWith(`Waiting on ${p} ·`) ? lbl : '';
  const LABEL = { agree: 'Agree', 'agree-take': 'Agree & take', take: 'Take', stillok: 'Still OK' };
  const btns = mine.map((a) => actBtn({ label: LABEL[a.kind], data: { kind: a.kind, target: t.id, 'action-id': a.id }, ready: a.ready, why: a.ready ? '' : usable || a.why || '', primary: true, key: `${a.kind}-${t.id}`, test: a.kind }));
  if (!mine.length && !t.owner && t.proposedOwner === p) btns.push(actBtn({ label: 'Take', ready: false, why: lbl || 'Its terms are not agreed yet', key: `take-${t.id}`, test: 'take' }));
  return btns.length ? html`<div class="actions">${btns}</div>` : '';
}
function assignControls(ctx, t) {
  const { s, ui } = ctx;
  const a = R.allActions(s).find((x) => x.kind === 'assign' && x.target === t.id && x.person === s.viewer);
  if (!a) return '';
  const to = ui.assignTo?.[t.id] || '';
  return html`<div class="assign" data-test="assign">
    <label class="field" for="assign-${t.id}">Propose an owner</label>
    <div class="field-row">
      <select id="assign-${t.id}" data-assign="${t.id}" data-key="assign-sel-${t.id}"><option value="">Choose a person</option>
        ${s.people.map((x) => html`<option value="${x.id}" ${to === x.id ? 'selected' : ''}>${x.id} · ${x.side}</option>`)}</select>
      ${actBtn({ label: 'Assign', data: { kind: 'assign', target: t.id, 'action-id': a.id }, ready: !!to, why: 'Choose a person first', primary: true, key: `assign-${t.id}`, test: 'assign-go' })}
    </div>
    <p class="hint">${s.epic.signers.engineering} then agrees its terms with them.</p>
  </div>`;
}
function evidenceBlock(s, t) {
  const prs = R.prsOf(s, t.id);
  const runs = s.evidence.filter((e) => e.kind === 'run' && (e.checks || []).some((c) => c.id === t.id));
  const live = R.liveStatus(s, t);
  if (!prs.length && !runs.length) return html`<h3 class="sub">Evidence</h3><p class="muted">None yet.</p>${open(`history:${t.id}`, html`History ${icon('chev')}`)}`;
  return html`<h3 class="sub">Evidence</h3>
    <ul class="evidence" data-test="evidence">
      ${prs.map((e) => html`<li>${open(e.id, `${e.ref} ${e.state} ${R.day(e.at)}`)} <span class="muted">${e.title}</span></li>`)}
      ${runs.map((e) => { const v = e.checks.find((c) => c.id === t.id).version; return html`<li>${R.ENV[e.env]} check ${e.result === 'pass' ? 'passed' : 'failed'} ${e.at} · v${v}</li>`; })}
      ${live.text ? html`<li>${live.text}</li>` : ''}
    </ul>${open(`history:${t.id}`, html`History ${icon('chev')}`)}`;
}

export function editForm(ctx, kind, id) {
  const ed = ctx.ui.editing;
  const what = kind === 'direction' ? 'the direction' : kind === 'contract' ? `what done means for ${id}` : id;
  return html`<form class="edit" data-form="edit" data-test="edit-form">
    <label class="field" for="edit-text">Edit ${what}</label>
    <textarea id="edit-text" name="edit-text" rows="2" data-key="edit-text"${ed.error ? html` aria-invalid="true" aria-describedby="edit-error"` : ''}>${ed.text}</textarea>
    ${ed.error ? html`<p class="error" id="edit-error" data-test="edit-error">${icon('warn')}<span>${ed.error}</span>${/Suggest a change$/.test(ed.error) && ed.kind === 'criterion' ? html` ${actBtn({ label: 'Suggest a change…', act: 'suggest-open', data: { part: R.byId(ctx.s.criteria, id)?.part, line: id }, key: `suggest-from-edit-${id}` })}` : ''}</p>` : ''}
    ${kind === 'contract'
      ? html`<label class="check"><input type="checkbox" name="edit-users" data-key="edit-users" ${ed.usersAffected ? 'checked' : ''}> Users affected: Product signs too</label>
        <p class="hint">Everyone who signed these terms gives Still OK.</p>`
      : html`<label class="check"><input type="checkbox" name="edit-wording" data-key="edit-wording" ${ed.wordingOnly ? 'checked' : ''}> Wording only: the meaning stays the same</label>
        <p class="hint">Wording only asks nobody; the other signer sees the change and can reopen it. Otherwise they give Still OK.</p>`}
    <div class="actions"><button type="button" class="btn" data-act="cancel" data-back="edit-${kind}-${id}" data-key="edit-cancel">Cancel</button>
      <button type="submit" class="btn primary" data-key="edit-save" data-test="edit-save">Save</button></div>
  </form>`;
}

// ---------------------------------------------------------------- risk
function evidenceLine(e) {
  if (e.kind === 'pr') return `${e.ref} ${e.title} · ${e.state} ${e.at} · ${e.owner}`;
  if (e.kind === 'deploy') return `${e.ref} on ${e.env} · ${e.result === 'pass' ? 'went live' : 'failed'} ${e.at}${(e.missing || []).length ? ` · without ${e.missing.join(', ')}` : ''}`;
  if (e.kind === 'commit') return `${e.ref} ${e.title} · ${e.at} · no task or PR`;
  if (e.kind === 'run') return `${e.ref} on ${R.ENV[e.env]} · ${e.result === 'pass' ? 'passed' : 'failed'} ${e.at}`;
  return e.ref;
}
export function riskPanel(ctx, k) {
  const { s } = ctx;
  const p = s.viewer;
  if (k.note) {
    return html`<p class="status">${chip("Doesn't block")}<span>${k.note.owner} marked it Doesn't block · ${k.note.at}</span></p>
      <p>${k.note.note || 'No note.'}</p><p class="muted">It stays in History.</p>`;
  }
  const r = k.r;
  const ev = r.evidence.map((id) => s.evidence.find((e) => e.id === id)).filter(Boolean);
  return html`<p class="status">${chip('At risk')}<span>Owner: ${r.owner}${r.unowned ? ' · no task or PR, so it goes to the Epic owner' : ''}</span></p>
    ${r.detail ? html`<p>${r.detail}</p>` : ''}
    ${r.kind === 'commit' ? html`<div class="capture" data-test="capture">
        <figure><img src="../captures/ab-epic-board.png" alt="Agent Board Epic board before ${r.id}" width="640" height="400" loading="lazy"><figcaption>Before</figcaption></figure>
        <figure><div class="pending-shot">${icon('clock')}<span>capture pending</span></div><figcaption>After · capture pending</figcaption></figure>
      </div><p class="caption">Agent Board screen · demo data · captured 15 Dec (f8a6fdc)</p>` : ''}
    <h3 class="sub">Evidence</h3>
    <ul class="evidence" data-test="risk-evidence">${ev.map((e) => html`<li>${evidenceLine(e)}</li>`)}</ul>
    <p class="hint">It clears when these facts change${r.kind === 'failed' ? ', for example when a re-run passes' : ''}.</p>
    ${r.owner === p
      ? html`<div class="actions">${actBtn({ label: "Doesn't block…", act: 'doesnt', data: { kind: 'risk', target: r.id }, key: `doesnt-${r.id}`, test: 'doesnt' })}</div>`
      : html`<p class="label">Waiting on ${r.owner} · ${R.phrase(s, { kind: 'risk', target: r.id })}</p>`}`;
}

// ---------------------------------------------------------------- sheet bodies
function historyBody(s, of) {
  const items = s.history.filter((h) => !of || h.target === of || h.part === of || h.line === of || h.question === of || h.nextTarget === of).slice().reverse();
  if (!items.length) return html`<p class="muted">Nothing recorded yet.</p>`;
  return html`<ol class="history" data-test="history">${items.map((h) => html`<li>
    <p><span class="when">${h.at}</span> <span>${h.text}</span>${h.why ? html`<span class="muted"> · ${h.why}</span>` : ''}${h.folded ? html` <span class="tag">folded</span>` : ''}${h.wordingOnly ? html` <span class="tag">wording only</span>` : ''}</p>
    ${h.before != null && h.after != null && typeof h.before === 'string' ? diffView(h.before, h.after) : ''}</li>`)}</ol>`;
}
function sourceBlock(src) {
  return html`<article class="source" data-test="source">
    <h3 class="sub">${src.title}</h3>
    <p class="muted small">${src.type} · added by ${src.by} · <code>${src.path}</code></p>
    ${src.image ? html`<figure class="src-shot"><img src="${src.image}" alt="${src.title}" width="640" height="400" loading="lazy"><figcaption>Agent Board screen · demo data · captured 15 Dec (f8a6fdc)</figcaption></figure>` : ''}
    <dl class="kv"><div><dt>Facts</dt><dd>${src.facts}</dd></div>
      ${src.recommendation ? html`<div><dt>Recommends</dt><dd>${src.recommendation}</dd></div>` : ''}
      ${src.unverified ? html`<div><dt>Not verified</dt><dd>${src.unverified}</dd></div>` : ''}</dl>
  </article>`;
}
function criterionBody(ctx, c) {
  const { s } = ctx;
  const cs = R.criterionState(s, c);
  const hist = R.criterionHistory(s, c);
  return html`<p class="status">${chip(cs.state)}<span>${cs.text}</span></p>
    ${c.example ? html`<p class="example">e.g. ${c.example}</p>` : ''}
    <p class="muted">Checked on ${R.ENV[c.env]} · v${c.version} · part of ${open(c.part, c.part)}</p>
    <h3 class="sub">History</h3>
    ${hist.length ? html`<ul class="evidence" data-test="crit-history">${hist.map((h) => html`<li>${h.text}</li>`)}</ul>` : html`<p class="muted" data-test="crit-history">No earlier results.</p>`}`;
}
function decisionBody(s, d) {
  return html`<dl class="kv">
    <div><dt>Chosen</dt><dd>${d.chosen}</dd></div>
    ${d.rejected?.length ? html`<div><dt>Rejected</dt><dd><ul>${d.rejected.map((x) => html`<li>${x}</li>`)}</ul></dd></div>` : ''}
    <div><dt>By</dt><dd>${d.by} · ${d.at}</dd></div>
    <div><dt>Part</dt><dd>${open(d.part, `${d.part} v${d.partVersion}`)}${d.fromQuestion ? html` · from ${open(d.fromQuestion, d.fromQuestion)}` : ''}</dd></div>
    ${d.replacedBy ? (() => { const n = R.byId(s.decisions, d.replacedBy); return html`<div data-test="decision-replaced"><dt>Replaced</dt><dd>${n ? html`${open(n.id, n.id)}: ${n.chosen} · ${n.by} · ${n.at}` : d.replacedBy}</dd></div>`; })() : ''}
  </dl>`;
}
function exportBody(s) {
  const o = R.exportOutline(s);
  return html`<p class="stamp" data-test="export-stamp">${o.stamp}</p>
    <article class="export-doc" data-test="export-doc"><h3>${o.title}</h3>
      ${o.sections.map((sec) => html`<section><h4>${sec.h}</h4><ul>${sec.lines.map((l) => html`<li>${l}</li>`)}</ul></section>`)}
    </article>
    <p class="hint">Preview only. Nothing is downloaded or sent.</p>`;
}
function partSheet(ctx, id) {
  const { s } = ctx;
  const t = R.textOf(s, id);
  if (id === 'direction') {
    const mine = R.allActions(s).find((a) => a.kind === 'stillok' && a.target === 'direction' && a.person === s.viewer);
    return html`<p class="status">${chip(R.textState(s, t))}<span>v${t.version}</span></p><p class="dir-text">${t.text}</p>
      ${R.textState(s, t) === 'Changed' ? (mine ? stillOkPanel(ctx, 'direction', mine, { head: true }) : html`<p class="label">${textWaiting(s, 'direction')}</p>`) : ''}
      ${open('history:direction', html`History ${icon('chev')}`)}`;
  }
  return html`${partBlock(ctx, t, { inSheet: true })}${open(`history:${id}`, html`History ${icon('chev')}`)}`;
}

function sheetContent(ctx, k) {
  const { s } = ctx;
  switch (k.type) {
    case 'task': return { title: taskTitle(s, k.t), body: html`${stateLine(s, k.t)}${contractBlock(ctx, k.t, 'sheet')}`, about: k.t.id };
    case 'question': return { title: `${k.q.id} · ${k.q.text}`, body: questionPanel(ctx, k.q, 'sheet'), about: k.q.id };
    case 'part': { const t = R.textOf(s, k.id); return { title: k.id === 'direction' ? 'Direction' : `${t.id} ${t.title}`, body: partSheet(ctx, k.id), about: k.id === 'direction' ? 'plan' : k.id }; }
    case 'criterion': return { title: `${k.c.id} ${k.c.text}`, body: criterionBody(ctx, k.c), about: k.c.part };
    case 'decision': return { title: `${k.d.id} ${k.d.title}`, body: decisionBody(s, k.d), about: k.d.part };
    case 'risk': return { title: k.r ? k.r.title : k.note.title, body: riskPanel(ctx, k), about: k.r ? k.r.id : null };
    case 'evidence': return { title: `${k.e.ref}${k.e.title ? ` ${k.e.title}` : ''}`, body: html`<p>${evidenceLine(k.e)}</p>${k.e.detail ? html`<p>${k.e.detail}</p>` : ''}`, about: null };
    case 'source': return { title: k.src.title, body: sourceBlock(k.src), about: null };
    case 'sources': return { title: `Sources (${s.sources.length})`, body: s.sources.length ? s.sources.map(sourceBlock) : html`<p class="muted">No sources yet. Attach a file in any chat to add one.</p>`, about: null };
    case 'history': return { title: k.of ? `History · ${k.of === 'direction' ? 'direction' : k.of}` : 'History', body: historyBody(s, k.of), about: null };
    case 'export': return { title: 'Preview export', body: exportBody(s), about: null };
    case 'chat': return { title: k.about === 'plan' ? 'Ask about the plan' : `Ask about ${k.about}`, body: chatBar(ctx.store, k.about, { where: 'sheet-' }), about: null };
    default: return { title: '', body: '', about: null };
  }
}

export function sheetView(ctx, k) {
  const { phone } = ctx;
  const { title, body, about } = sheetContent(ctx, k);
  return html`<aside class="sheet" aria-labelledby="sheet-title" data-test="sheet" data-sheet="${k.id}">
    <div class="sheet-head">
      ${phone ? html`<button type="button" class="btn ghost back" data-act="close-sheet" data-key="sheet-back" data-test="sheet-back">${icon('back')}<span>Back</span></button>` : ''}
      <h2 id="sheet-title" class="sheet-title" tabindex="-1" data-key="sheet-title">${title}</h2>
      ${phone ? '' : html`<button type="button" class="icon-btn" data-act="close-sheet" aria-label="Close" data-key="sheet-close" data-test="sheet-close">${icon('close')}</button>`}
    </div>
    <div class="sheet-body" data-scroll="sheet">${receiptBanner(ctx, 'sheet')}${body}</div>
    ${about ? html`<div class="sheet-foot">${chatBar(ctx.store, about, { compact: true, where: 'sheet-' })}</div>` : ''}
  </aside>`;
}

// ---------------------------------------------------------------- the one dialog
export function dialogView(s, kind, target) {
  const p = s.viewer;
  if (kind === 'question') {
    const q = R.byId(s.questions, target);
    return html`<dialog class="dlg" aria-labelledby="dlg-title" data-test="doesnt-dialog"><form novalidate>
      <h2 id="dlg-title">${q.id} doesn't block ${q.blocks.join(', ')}</h2>
      <p class="muted">Owner ${p}</p>
      <label class="field" for="dlg-note">Note</label>
      <textarea id="dlg-note" name="note" rows="2" required aria-describedby="dlg-error" placeholder="decide after phone run" data-test="doesnt-note"></textarea>
      <p class="error" id="dlg-error" role="alert" data-test="doesnt-error" hidden></p>
      <fieldset class="pick"><legend>${q.blocks.join(', ')} proceeds assuming:</legend>
        ${q.options.map((o) => html`<label class="pick-row"><input type="radio" name="assumption" value="${o.label}" required data-test="assume" data-option="${o.id}"> <span>${o.label}</span>${o.id === q.recommended ? html`${icon('star', 'star')}<span class="muted small">Recommended</span>` : ''}</label>`)}
      </fieldset>
      <p class="hint">${q.id} stays under Unknown.</p>
      <div class="actions"><button type="button" class="btn" data-dlg-cancel>Cancel</button><button type="submit" class="btn primary" data-test="doesnt-confirm">Doesn't block</button></div>
    </form></dialog>`;
  }
  const r = R.byId(R.risks(s), target);
  return html`<dialog class="dlg" aria-labelledby="dlg-title" data-test="doesnt-dialog"><form novalidate>
    <h2 id="dlg-title">${r ? r.title : target} doesn't block</h2>
    <p class="muted">Owner ${p}</p>
    <label class="field" for="dlg-note">Why it doesn't block</label>
    <textarea id="dlg-note" name="note" rows="2" required aria-describedby="dlg-error" placeholder="known flake, re-run planned" data-test="doesnt-note"></textarea>
    <p class="error" id="dlg-error" role="alert" data-test="doesnt-error" hidden></p>
    <p class="hint">It leaves At risk and stays in History.</p>
    <div class="actions"><button type="button" class="btn" data-dlg-cancel>Cancel</button><button type="submit" class="btn primary" data-test="doesnt-confirm">Doesn't block</button></div>
  </form></dialog>`;
}
