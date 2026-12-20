// v3 prototype · for-you.js
// For you: Needs you (counted, no cap), Your work and Since you last looked (not counted).
// Desktop: list and detail side by side. Phone: rows expand in place.
import * as R from './rules.js';
import { html, icon, chip, open, actBtn, diffView, asOf } from './shell.js';
import { chatBar } from './chat.js';
import { detailFor, rowTitle, rowSub, resolveSheet } from './sheet.js';

const KIND_ICON = { decide: 'question', stillok: 'pencil', 'agree-plan': 'file', agree: 'dot', 'agree-take': 'dot', take: 'dot', assign: 'dot', risk: 'warn' };

/** The item the chat bar talks about: the open sheet, else the chosen row, else the plan. */
export function contextAbout(ctx) {
  const { s, ui, phone } = ctx;
  if (ui.sheet) {
    if (ui.sheet.startsWith('chat:')) return ui.sheet.slice(5);
    const k = resolveSheet(s, ui.sheet);
    if (k && ['task', 'question', 'risk'].includes(k.type)) return k.id;
    if (k && k.type === 'part') return k.id === 'direction' ? 'plan' : k.id;
  }
  if (ui.tab === 'for-you') {
    const rows = R.needsYou(s, s.viewer);
    const id = phone ? (ui.expanded === undefined ? rows[0]?.id : ui.expanded) : ui.sel;
    const a = rows.find((x) => x.id === id) || (!phone ? rows[0] : null);
    if (a) return a.kind === 'agree-plan' || a.target === 'direction' ? 'plan' : a.target;
  }
  return 'plan';
}

function rowButton(ctx, a, { selected, expanded, first }) {
  const { s, phone } = ctx;
  const state = phone ? html`aria-expanded="${expanded ? 'true' : 'false'}" aria-controls="rd-${a.id.replace(/[^\w-]/g, '_')}"` : html`aria-current="${selected ? 'true' : 'false'}"`;
  return html`<button type="button" class="row${selected || expanded ? ' on' : ''}" ${state} data-act="sel" data-id="${a.id}" data-first="${first ? 'true' : 'false'}" data-rove data-key="row-${a.id}" data-test="row" data-kind="${a.kind}" data-target="${a.target}">
    <span class="row-ic k-${a.kind}">${icon(KIND_ICON[a.kind] || 'dot')}</span>
    <span class="row-main"><span class="row-title">${rowTitle(s, a)}</span><span class="row-sub">${rowSub(s, a)}</span></span>
    ${icon(phone ? 'down' : 'chev', 'row-chev')}
  </button>`;
}

function receiptTarget(r) {
  return r.target === 'plan' ? html`data-act="tab" data-tab="plan"` : html`data-act="open" data-id="${r.target}"`;
}
function receiptRow(ctx, r, selected) {
  const text = R.receiptText(ctx.s, r, ctx.s.viewer);
  if (ctx.phone) {
    return html`<li class="receipt-wrap"><button type="button" class="row receipt" ${receiptTarget(r)} data-key="${r.key}" data-test="receipt">
      <span class="row-ic ok">${icon('check')}</span><span class="row-main"><span class="row-title">${text}</span><span class="row-sub">Open ${r.target === 'plan' ? 'the plan' : r.target}</span></span>${icon('chev', 'row-chev')}</button></li>`;
  }
  return html`<li><button type="button" class="row receipt${selected ? ' on' : ''}" aria-current="${selected ? 'true' : 'false'}" data-act="sel" data-id="${r.key}" data-rove data-key="${r.key}" data-test="receipt">
    <span class="row-ic ok">${icon('check')}</span><span class="row-main"><span class="row-title">${text}</span><span class="row-sub">${r.at}</span></span>${icon('chev', 'row-chev')}</button></li>`;
}

function receiptDetail(ctx, r, rows) {
  const { s } = ctx;
  const nx = rows[0];
  const text = R.receiptText(s, r, s.viewer);
  return html`<article class="detail" aria-labelledby="detail-title" data-test="receipt-detail">
    <h2 id="detail-title" class="detail-title">${icon('check', 'ok')}<span>${r.done.split(' · ')[0]}</span></h2>
    <p>${text}</p>
    <p class="muted small">${r.at}${s.online ? '' : ' · on this device'}</p>
    <div class="actions">${r.target === 'plan'
      ? html`<button type="button" class="btn" data-act="tab" data-tab="plan" data-key="receipt-open">Open the plan</button>`
      : html`<button type="button" class="btn" data-act="open" data-id="${r.target}" data-key="receipt-open">Open ${r.target}</button>`}
      ${nx ? html`<button type="button" class="btn primary" data-act="pick-next" data-id="${nx.id}" data-key="receipt-next" data-test="pick-next">Next: ${rowTitle(s, nx)}</button>` : ''}</div>
    ${nx ? '' : html`<p class="muted">Nothing else needs you.</p>`}
  </article>`;
}

function itemDetail(ctx, a) {
  const shown = ctx.ui.sheet && (ctx.ui.sheet === a.target || (a.kind === 'agree-plan' && ctx.ui.sheet === 'direction'));
  if (shown) {
    return html`<article class="detail" aria-labelledby="detail-title" data-test="detail" data-action="${a.id}">
      <h2 id="detail-title" class="detail-title">${rowTitle(ctx.s, a)}</h2>
      <p class="muted" data-test="detail-in-sheet">Open in the panel on the right. Act there; this list updates.</p></article>`;
  }
  const d = detailFor(ctx, a);
  return html`<article class="detail" aria-labelledby="detail-title" data-test="detail" data-action="${a.id}">
    <h2 id="detail-title" class="detail-title">${d.title}</h2>
    <div class="detail-body">${d.body}</div>
    ${d.about ? html`<div class="detail-foot">${chatBar(ctx.store, d.about, { compact: true, where: 'fy-' })}</div>` : ''}
  </article>`;
}

function needsList(ctx, rows, receipts) {
  const { ui, phone } = ctx;
  const items = rows.map((a) => ({ a }));
  for (const r of receipts) items.splice(Math.min(r.idx, items.length), 0, { r });
  const selId = ui.sel && (rows.some((a) => a.id === ui.sel) || receipts.some((r) => r.key === ui.sel)) ? ui.sel : rows[0]?.id || receipts.at(-1)?.key;
  const exp = ui.expanded === undefined ? rows[0]?.id : ui.expanded;
  return html`<ul class="rows" data-roving="needs" aria-label="Needs you" data-test="needs">
    ${items.map((it) => {
      if (it.r) return receiptRow(ctx, it.r, it.r.key === selId);
      const a = it.a;
      if (!phone) return html`<li>${rowButton(ctx, a, { selected: a.id === selId })}</li>`;
      const expanded = a.id === exp;
      return html`<li class="row-wrap${expanded ? ' open' : ''}">${rowButton(ctx, a, { expanded, first: a.id === rows[0]?.id })}
        ${expanded ? html`<div class="row-detail" id="rd-${a.id.replace(/[^\w-]/g, '_')}">${a.kind === 'decide' ? html`<p class="row-q" data-test="row-question">${R.byId(ctx.s.questions, a.target).text}</p>` : ''}${detailFor(ctx, a).body}</div>` : ''}</li>`;
    })}
  </ul>`;
}

function yourWork(ctx) {
  const { s } = ctx;
  const work = R.yourWork(s, s.viewer);
  return html`<section class="fy-sec" aria-labelledby="yw-h" data-test="your-work">
    <h2 id="yw-h" class="sec-h">Your work${work.length ? '' : html` <span class="muted">· none</span>`}</h2>
    ${work.length ? html`<ul class="plain-list">${work.map(({ t, st }) => html`<li class="work-row">${chip(st.state)}${open(t.id, `${t.id} ${t.title}`)}<span class="muted small">because ${st.because}</span></li>`)}</ul>` : ''}
  </section>`;
}

function sinceLine(ctx, h) {
  const { s } = ctx;
  const tgt = h.risk || h.target;
  const text = resolveSheet(s, tgt) ? open(tgt, h.text, 'plain') : h.text;
  return html`<li class="since-line" data-test="since-line">
    <p><span class="when">${h.at}</span> ${text}${h.why && !h.wordingOnly ? html`<span class="muted"> · ${h.why}</span>` : ''}</p>
    ${h.wordingOnly && h.before != null ? diffView(h.before, h.after) : ''}
    <p class="next">→ ${h.next}</p>
    ${h.canReopen ? html`<div class="actions">${actBtn({ label: 'Reopen', data: { kind: 'reopen', seq: h.seq }, key: `reopen-${h.seq}`, test: 'reopen' })}<span class="hint">Reopen asks for Still OK</span></div>` : ''}
  </li>`;
}

function sinceSection(ctx) {
  const { s, ui, phone } = ctx;
  const sl = R.sinceLastLooked(s, s.viewer);
  const n = sl.lines.length;
  const body = html`${n ? html`<ul class="since" data-test="since">${sl.lines.slice().reverse().map((h) => sinceLine(ctx, h))}</ul>` : html`<p class="muted">Nothing changed in what you signed, own or raised.</p>`}
    ${sl.folded.length ? html`<details class="folded"><summary>${sl.folded.length} changes that cancel out · folded</summary>
      <ul class="plain-list">${sl.folded.map((h) => html`<li><span class="when">${h.at}</span> ${h.text}</li>`)}</ul></details>` : ''}`;
  if (phone) {
    return html`<section class="fy-sec" aria-labelledby="since-h">
      <h2 id="since-h" class="sec-h"><button type="button" class="disclose" data-act="since" aria-expanded="${ui.sinceOpen ? 'true' : 'false'}" data-key="since-toggle" data-test="since-toggle">Since you looked · ${n}${icon(ui.sinceOpen ? 'down' : 'chev')}</button></h2>
      ${ui.sinceOpen ? body : ''}</section>`;
  }
  return html`<section class="fy-sec" aria-labelledby="since-h">
    <h2 id="since-h" class="sec-h">Since you last looked <span class="muted">· ${sl.since || 'never'}</span></h2>${body}</section>`;
}

export function forYouView(ctx) {
  const { s, ui, phone } = ctx;
  const rows = R.needsYou(s, s.viewer);
  const receipts = ui.receipts.filter((r) => r.viewer === s.viewer);
  const n = rows.length;
  const head = html`<div class="sec-head"><h2 class="sec-h big" data-test="needs-title">Needs you <span class="count">· ${n}</span></h2>${phone ? asOf(s, true) : ''}</div>`;
  const zero = !n ? html`<p class="fy-zero" data-test="zero">No decisions or requests for you · as of ${R.clock(s.now)}</p>
    ${(() => { const w = R.yourWork(s, s.viewer)[0]; return w ? html`<p>Your work: ${open(w.t.id, html`${w.t.id} is ${w.st.state.toLowerCase()} ${icon('chev')}`)}</p>` : ''; })()}` : '';
  const list = html`${head}${zero}${n || receipts.length ? needsList(ctx, rows, receipts) : ''}`;
  if (phone) return html`<div class="fy phone">${list}${yourWork(ctx)}${sinceSection(ctx)}</div>`;

  const selId = ui.sel && (rows.some((a) => a.id === ui.sel) || receipts.some((r) => r.key === ui.sel)) ? ui.sel : rows[0]?.id || receipts.at(-1)?.key;
  const a = rows.find((x) => x.id === selId);
  const r = receipts.find((x) => x.key === selId);
  const detail = a ? itemDetail(ctx, a) : r ? receiptDetail(ctx, r, rows) : null;
  return html`<div class="fy${detail ? '' : ' single'}">
    <div class="fy-list" data-scroll="fy-list">${list}${yourWork(ctx)}${sinceSection(ctx)}</div>
    ${detail ? html`<div class="fy-detail" id="detail" data-scroll="fy-detail" aria-live="off">${detail}</div>` : ''}
  </div>`;
}
