// Brief — 11-section contract backed by shared state.brief.
import { BRIEF_SECTIONS, roleGroupOf, raiseUnclearItem, applyBriefSectionChange, pendingMaterial } from '../sample.js'
import { mountSlideMode } from '../presentation/index.js'

const ANCHORS = {
  summary: 's1',
  problem: 's2',
  outcome: 's3',
  flows: 's4',
  flow: 's4',
  ux: 's4',
  technical: 's5',
  tech: 's5',
  approach: 's5',
  scope: 's6',
  criteria: 's7',
  'success-criteria': 's7',
  expectations: 's7',
  requirements: 's7',
  timeline: 's8',
  when: 's8',
  assumptions: 's9',
  questions: 's10',
  'open-questions': 's10',
  sources: 's11',
  references: 's11',
}

const CAPTION = 'Agent Board screen · demo data · captured 15 Dec (f8a6fdc)'
const PENDING = 'pending'

const NODE_NOTES = {
  n1: 'From the Epic board screenshot: “The badge reads For you 3 and Needs you lists three rows.”',
  n2: 'Supported by the agent finding: “derive the full list once and count each action.”',
  n3: 'From the roadmap: an engineer “cannot tell whether a plan approval also needs attention.”',
}

const CANNED = {
  s1: { from: 'makes the badge count a unit we agree on.', to: 'makes the badge count a unit we agree on (U12). Work that does not depend on the unit can proceed.', note: 'The summary matches the rest of the Brief.' },
  s2: { note: 'Code facts verified in the finding: needs-you.ts:58 sets max ?? 3 and EpicBoard.tsx:138 passes needs.length.' },
  s3: { note: 'The outcome matches the Epic direction. No contradiction found.' },
  s4: { from: 'The landing preview still shows the first three items, while the badge shows the full total in the agreed unit.', to: 'The landing preview still shows the first three items. The badge shows the full total, counting each action once as recommended for U12.', note: 'The finding recommends counting each action; Product decides.' },
  s5: { note: 'Single derivation in needs-you.ts (D07) keeps preview, list and badge aligned.', flag: 'Should cached board views re-derive For you counts on reconnect?' },
  s6: { note: 'Scope matches the roadmap. Read and unread state stays out, consistent with D08.' },
  s7: { from: 'The badge equals the list total in the agreed unit for both Product and Engineering.', to: 'The badge equals the list total in the agreed unit (U12) for both Product and Engineering on the 15-action fixture.', note: 'This criterion depends on U12.' },
  s8: { note: 'Two-week window aligns with the single derivation and badge unit scope.', flag: 'Does the 8 Jan 2027 pilot review include QA sign-off on mobile?' },
  s9: { note: 'Every assumption has a named owner.' },
}

const now = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
const plural = (n, w, ws = w + 's') => `${n} ${n === 1 ? w : ws}`
let seq = 0
const uid = p => p + Date.now().toString(36) + (seq++)

// Longest-common-subsequence diff over tokens: [['=', x] | ['-', x] | ['+', x]].
function lcsOps(A, B) {
  const n = A.length, m = B.length, d = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = A[i] === B[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1])
  const ops = []
  let i = 0, j = 0
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) { ops.push(['=', A[i]]); i++; j++ }
    else if (j < m && (i >= n || d[i][j + 1] >= d[i + 1][j])) ops.push(['+', B[j++]])
    else ops.push(['-', A[i++]])
  }
  return ops
}

function escapeHtml(t) {
  return String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

function wordDiff(a, b, esc = escapeHtml) {
  const ops = lcsOps(a.split(/(\s+)/), b.split(/(\s+)/))
  const changed = ops.filter(([o, t]) => o !== '=' && t.trim()).length
  const html = ops.map(([o, t]) => o === '=' ? esc(t) : o === '+' ? `<ins>${esc(t)}</ins>` : `<del>${esc(t)}</del>`).join('').replace(/<\/ins><ins>/g, '').replace(/<\/del><del>/g, '')
  return { html, changed, words: Math.max(a.split(/\s+/).length, b.split(/\s+/).length) }
}

const sentences = t => (String(t || '').match(/[^.!?]+(?:[.!?]+(?=\s|$)["”’)]*|$)/g) || [String(t || '')]).map(x => x.trim()).filter(Boolean)

export function textDiff(a, b, esc = escapeHtml) {
  const ops = lcsOps(sentences(a), sentences(b)), out = []
  let same = [], dels = [], adds = []
  const flushSame = () => { if (same.length) out.push(`<p class="bf-sd same">${esc(same.join(' '))}</p>`); same = [] }
  const flushRun = () => {
    const k = Math.min(dels.length, adds.length)
    for (let i = 0; i < Math.max(dels.length, adds.length); i++) {
      const w = i < k ? wordDiff(dels[i], adds[i], esc) : null
      if (w && w.changed <= 6 && w.changed <= w.words * 0.35) out.push(`<p class="bf-sd chg">${w.html}</p>`)
      else {
        if (i < dels.length) out.push(`<p class="bf-sd del"><del>${esc(dels[i])}</del></p>`)
        if (i < adds.length) out.push(`<p class="bf-sd add"><ins>${esc(adds[i])}</ins></p>`)
      }
    }
    dels = []; adds = []
  }
  for (const [o, t] of ops) {
    if (o === '=') { flushRun(); same.push(t) } else { flushSame(); (o === '-' ? dels : adds).push(t) }
  }
  flushRun(); flushSame()
  return out.join('')
}

export function sectionFor(a) {
  const k = String(a || '').toLowerCase()
  const slug = t => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')
  if (ANCHORS[k]) return ANCHORS[k]
  if (/^s([1-9]|1[01])$/.test(k)) return k
  const found = BRIEF_SECTIONS.find(s => slug(s.title) === k)
  return found ? found.id : ''
}

export function mount(root, ctx) {
  const S = ctx.state, L = ctx.local, signal = ctx.signal
  const esc = t => ctx.esc ? ctx.esc(String(t ?? '')) : escapeHtml(t)
  const icon = n => ctx.icon ? ctx.icon(n) : ''
  const cap = n => ctx.capture ? ctx.capture(n) : '../captures/' + n + '.png'
  const toast = t => ctx.toast?.(t)
  const timers = []
  signal.addEventListener('abort', () => timers.forEach(clearTimeout), { once: true })

  const viewer = () => S.viewer || 'You'
  const viewerRole = () => roleGroupOf(S, viewer())
  const personRole = name => (S.people || []).find(p => p.name === name)?.role || ''
  const actor = (w = viewer()) => personRole(w) ? `${w} · ${personRole(w)}` : w
  const doc = () => S.brief
  const sec = id => doc()?.sections?.find(s => s.id === id)
  const items = () => S.items || []
  const u12 = () => items().find(it => it.id === 'count')
  const unitText = () => { const u = String(u12()?.answer || ''); return u ? u[0].toLowerCase() + u.slice(1) : '' }
  const agreedNow = () => u12()?.status === 'Answered'

  L.sel ??= { sec: 's1' }
  L.navCollapsed ??= false
  L.pending ??= []
  L.jobs ??= {}
  L.editing ??= null
  L.compose ??= null
  L.sheet ??= false

  const runningFor = id => Object.values(L.jobs).some(j => j.args?.sec === id)
  const statusTone = st => st === 'Confirmed' ? 'ok' : st === 'Changed' ? 'warn' : 'wait'
  const navCls = st => st === 'Confirmed' ? 'st-reviewed' : st === 'Changed' ? 'st-reopened' : 'st-pending'

  const routeKey = ctx.id
  if (L.route !== routeKey) {
    L.route = routeKey
    const rk = String(ctx.id || '').split('/').filter(Boolean).pop() || ''
    if (rk === 'count') { L.sel = { sec: 's10', item: 'U12' }; L.focus = 's10' }
    else if (rk) {
      const target = sectionFor(rk)
      if (target) { L.sel = { sec: target }; L.focus = target; L.flashSec = true }
    }
  }

  let mountedEmpty = !doc()

  function buildSkeleton() {
    root.innerHTML = `<div class="bf${L.navCollapsed ? ' nav-min' : ''}">
      <header class="bf-head"></header>
      <div class="bf-grid"><nav class="bf-nav" aria-label="Brief sections"></nav><article class="bf-doc" aria-label="Brief"></article><aside class="bf-side" aria-label="Section details"></aside></div>
      <div class="bf-float" role="toolbar" aria-label="Selection actions" hidden></div></div>`
  }
  buildSkeleton()
  const $ = s => root.querySelector(s)
  const el = () => ({ wrap: $('.bf'), head: $('.bf-head'), nav: $('.bf-nav'), doc: $('.bf-doc'), side: $('.bf-side'), float: $('.bf-float') })

  function renderEmpty() {
    const E = el()
    E.head.innerHTML = `<div class="bf-title"><div class="eyebrow">Planning pipeline · Brief</div><h1>Brief</h1><p class="muted">Collect sources in Workshop and generate the first Brief.</p></div>`
    E.nav.hidden = true
    E.side.hidden = true
    E.doc.innerHTML = `<div class="bf-empty">
      <div class="bf-empty-art" aria-hidden="true">${BRIEF_SECTIONS.map((s, i) => `<span style="--w:${60 + ((i * 29) % 35)}%"><i>${s.n}</i></span>`).join('')}</div>
      <div><h2>Collect sources first</h2><p>Workshop turns your checked sources into an 11-section Brief: Summary, Problem and why now, Outcome and who it’s for, User experience and flows, Technical approach, Scope and exclusions, Success criteria (expectations), Timeline / when, Assumptions, Open questions, and Sources.</p>
      <div class="bf-row"><button class="btn primary" data-act="go-workshop">${icon('workshop')}Open Workshop</button></div></div></div>`
  }

  const OFF_TITLE = 'Connect your agent to use this'
  const agentAttr = () => S.connected ? '' : ` disabled title="${OFF_TITLE}"`

  function renderHead() {
    const d = doc(), E = el()
    if (!d) return
    const owned = d.sections.filter(s => !s.generated)
    const confirmed = owned.filter(s => s.status === 'Confirmed').length
    const pct = Math.round(confirmed / owned.length * 100)
    const checkedCount = (S.sources || []).filter(x => x.checked && !x.proposed).length
    const newMat = pendingMaterial(S)
    const updating = Object.values(L.jobs).some(j => j.kind === 'update-brief')
    const updateBtn = newMat.length
      ? `<button class="btn primary" data-act="update-brief"${!S.connected || updating ? ` disabled title="${!S.connected ? OFF_TITLE : 'Updating Brief…'}"` : ''}>${icon('agent')}${updating ? 'Updating Brief…' : 'New material · Update Brief'}</button>`
      : ''
    const presentBtn = `<button class="btn" data-act="present">${icon('presentation')}Present</button>`
    const histBtn = ctx.openHistory ? `<button class="btn" data-act="history">History</button>` : ''
    E.head.innerHTML = `<div class="bf-title">
        <div class="eyebrow">Planning pipeline · Brief</div>
        <h1>${esc(S.epic?.increment || 'For you: find and act on every pending item')}</h1>
        <p class="muted">Brief v${d.version} · from ${plural(checkedCount, 'Checked source')} (${esc(d.generatedAt || S.dates?.now || '')})</p>
      </div>
      <div class="bf-head-side">
        <div class="bf-head-actions">${updateBtn}${presentBtn}${histBtn}<span class="bf-conn"></span></div>
      </div>
      <div class="bf-bar">
        <div class="bf-progress">
          <span><b>${confirmed}</b> of ${plural(owned.length, 'owned section')} confirmed</span>
          <span class="bf-meter" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></span>
        </div>
      </div>`
    renderConn()
  }

  function renderConn() {
    const box = el().head?.querySelector('.bf-conn')
    if (!box) return
    const waiting = L.pending.length
    box.innerHTML = (!S.connected
      ? `<button class="btn primary" data-act="connect">${icon('agent')}Connect agent</button>`
      : '')
      + (waiting ? `<span class="bf-pill wait">${plural(waiting, 'request')} waiting</span>${S.connected ? '<button class="btn" data-act="resume">Resume</button>' : ''}` : '')
  }

  function renderNav() {
    const d = doc(), E = el()
    if (!d) return
    E.nav.hidden = false
    E.nav.innerHTML = `<div class="bf-nav-head"><span class="eyebrow">Sections</span><button class="btn quiet bf-icon" data-act="nav-toggle" aria-label="${L.navCollapsed ? 'Expand' : 'Collapse'} sections" aria-expanded="${!L.navCollapsed}">${icon(L.navCollapsed ? 'right' : 'left')}</button></div>
      <ol>${d.sections.map(s => {
        const cls = s.generated ? 'st-gen' : navCls(s.status)
        const titleTip = s.generated ? s.title : `${s.title} · ${s.owner} · ${s.status}`
        return `<li><button data-act="jump" data-sec="${s.id}" class="${cls}${s.id === L.sel.sec ? ' on' : ''}" title="${esc(titleTip)}"><span class="bf-dot" aria-hidden="true"></span><span class="bf-n">${s.n}</span><span class="bf-l">${esc(s.title)}</span>${s.status ? `<span class="sr">${esc(s.status)}</span>` : ''}</button></li>`
      }).join('')}</ol>`
  }

  function srcChip(srcId, secId) {
    const src = (S.sources || []).find(x => x.id === srcId)
    if (!src) return ''
    const snippet = Array.isArray(src.text) ? src.text[0] || '' : String(src.text || '')
    return `<button class="bf-src" data-act="source" data-src="${esc(src.id)}" data-sec="${esc(secId || '')}" title="${esc(src.title)}"><b>${esc(src.title)}</b>${snippet ? ` “${esc(snippet.slice(0, 90))}${snippet.length > 90 ? '…' : ''}”` : ''}</button>`
  }

  const effNode = n => n.id === 'n5' ? (agreedNow() ? { ...n, title: `Badge counts ${unitText()}`, state: 'agreed', note: `Answered: ${unitText()}` } : { ...n, note: u12()?.status ? `${u12().status} · U12` : '' }) : n

  function flowHTML(d) {
    if (!d.flow?.length) return ''
    const node = n0 => {
      const n = effNode(n0)
      const sel = L.sel.node === n.id
      const inner = n.cap === PENDING ? `<span class="bf-blank" aria-hidden="true">${icon('brief')}</span>`
        : n.cap ? `<img src="${cap(n.cap)}" alt="${esc(n.title)} screenshot" loading="lazy">`
        : `<span class="bf-blank" aria-hidden="true">${n.state === 'open' ? '?' : icon('brief')}</span>`
      return `<button class="bf-node s-${n.state}${sel ? ' sel' : ''}" data-act="node" data-node="${n.id}" aria-pressed="${sel}">
        ${n.edge ? `<span class="bf-edge">${esc(n.edge)}</span>` : ''}<span class="bf-shot">${inner}</span><span class="bf-node-t">${esc(n.title)}</span>${n.note ? `<span class="bf-node-n">${esc(n.note)}</span>` : ''}</button>`
    }
    const head = d.flow.filter(n => !n.edge), branches = d.flow.filter(n => n.edge)
    return `<figure class="bf-flow" aria-label="Illustrated flow">
      <div class="bf-flow-row">${head.map(node).join('<span class="bf-arrow" aria-hidden="true"></span>')}<span class="bf-arrow" aria-hidden="true"></span><div class="bf-branches">${branches.map(node).join('')}</div></div>
      <figcaption class="muted">Select a step to inspect its source or discuss it. Screenshots: ${CAPTION}.</figcaption></figure>`
  }

  function assumptionsHTML(d) {
    const base = d.assumptions || []
    const fromItems = items().filter(it => it.status === 'Assumed').map(it => ({
      text: it.assumption || it.title,
      owner: it.assumptionOwner || it.addressee,
      code: it.code,
    }))
    const list = [...base, ...fromItems]
    if (!list.length) return ''
    return `<ul class="bf-assumptions">${list.map(a => `<li><span>${a.code ? `<b>${esc(a.code)}</b> · ` : ''}${esc(a.text)}</span> <span class="muted">· Owner: <b>${esc(a.owner)}</b></span></li>`).join('')}</ul>`
  }

  function sectionItemsHTML(secId) {
    const list = items().filter(it => it.sectionId === secId && it.status !== 'Answered')
    if (!list.length) return ''
    return `<div class="bf-items bf-sec-items">${list.map(it => `<div class="bf-item k-question" data-item="${esc(it.id)}">
      <div class="bf-item-h"><span class="bf-chip ${it.status === 'Blocks' ? 'bad' : 'warn'}">${esc(it.status)}</span><span class="muted">${esc(it.code)} · Addressed to ${esc(it.addressee)}${it.assumptionOwner ? ' · Owner: ' + esc(it.assumptionOwner) : ''}</span></div>
      <h3>${esc(it.title)}</h3>
      ${it.assumption ? `<p>${esc(it.assumption)}</p>` : it.detail ? `<p>${esc(it.detail)}</p>` : ''}
      <div class="bf-item-acts"><button class="btn" data-act="to-plan" data-item-id="${esc(it.id)}">${icon('plan')}Open in Plan</button></div>
    </div>`).join('')}</div>`
  }

  function openQuestionsHTML() {
    const open = items().filter(it => it.status === 'Blocks' || it.status === 'Assumed')
    if (!open.length) return '<p class="muted bf-none">No open questions right now.</p>'
    return `<div class="bf-items">${open.map(it => {
      const origin = sec(it.sectionId)
      const originLabel = origin ? `§${origin.n} ${origin.title}` : it.sectionId
      return `<div class="bf-item k-question${L.sel.item === it.code || L.sel.item === it.id ? ' sel' : ''}" data-item="${esc(it.id)}">
        <div class="bf-item-h"><span class="bf-chip ${it.status === 'Blocks' ? 'bad' : 'warn'}">${esc(it.status)}</span><span class="muted">${esc(it.code)} · From <button class="bf-link" data-act="jump" data-sec="${esc(it.sectionId)}">${esc(originLabel)}</button> · ${esc(it.addressee)}</span></div>
        <h3>${esc(it.title)}</h3>
        ${it.status === 'Assumed' && it.assumption ? `<p>Assumed: ${esc(it.assumption)} (Owner: ${esc(it.assumptionOwner || it.addressee)})</p>` : it.detail ? `<p>${esc(it.detail)}</p>` : ''}
        ${it.options?.length ? `<p class="muted">Options: ${it.options.map(o => esc(o.title)).join(' · ')}</p>` : ''}
        <div class="bf-item-acts"><button class="btn" data-act="to-plan" data-item-id="${esc(it.id)}">${icon('plan')}Open ${esc(it.code)} in Plan</button></div>
      </div>`
    }).join('')}</div>`
  }

  function sourcesSectionHTML() {
    const srcs = (S.sources || []).filter(x => !x.proposed)
    if (!srcs.length) return '<p class="muted bf-none">No sources collected in Workshop yet.</p>'
    return `<table class="bf-refs"><thead><tr><th>Source</th><th>Status</th><th>Added by</th></tr></thead><tbody>${srcs.map(src => `<tr><td><button class="bf-link" data-act="source" data-src="${esc(src.id)}">${esc(src.title)}</button></td><td><span class="bf-chip ${src.checked ? 'ok' : 'wait'}">${src.checked ? 'Checked' : 'Not checked'}</span></td><td class="muted">${esc(src.by || '')}</td></tr>`).join('')}</tbody></table>`
  }

  function proposalHTML(s, p) {
    const isOwner = viewerRole() === s.owner
    const kind = p.changeKind === 'Wording' ? 'Wording' : 'Meaning'
    return `<div class="bf-prop" data-prop="${p.id}"><div class="bf-prop-h">${icon('agent')}<b>Proposed change</b><span class="bf-chip ${kind === 'Wording' ? 'ok' : 'warn'}">${kind}</span><span class="muted">${esc(p.by)} · ${esc(p.at)}</span></div>
      ${p.from ? `<p class="bf-diff"><del>${esc(p.from)}</del></p>` : ''}
      <p class="bf-diff"><ins>${esc(p.to)}</ins></p>
      ${p.why ? `<p class="muted bf-why">${esc(p.why)}</p>` : ''}
      ${isOwner ? `<div class="bf-prop-acts">
        <label class="bf-wording-toggle"><input type="checkbox" data-act="prop-kind" data-sec="${s.id}" data-prop="${p.id}"${kind === 'Wording' ? ' checked' : ''}> Wording only</label>
        <button class="btn primary" data-act="prop-accept" data-sec="${s.id}" data-prop="${p.id}">Accept</button>
        <button class="btn quiet" data-act="prop-dismiss" data-sec="${s.id}" data-prop="${p.id}">Reject</button>
      </div>` : `<p class="ux-reason">Only ${esc(s.owner)} can accept or reject this change.</p>`}</div>`
  }

  function composeHTML() {
    const c = L.compose
    const suggest = c.kind === 'suggest'
    const question = c.kind === 'question'
    const labelText = question ? 'Unclear item (Blocks)' : suggest ? 'Suggested text' : 'Comment'
    const ph = question ? 'Write the question that blocks agreement…' : suggest ? 'Write the proposed replacement text…' : 'Add a comment on this section…'
    const btnText = question ? 'Raise question' : suggest ? 'Propose change' : 'Comment'
    return `<div class="bf-compose">${c.quote ? `<blockquote>${esc(c.quote)}</blockquote>` : ''}
      <textarea data-in="compose" rows="3" aria-label="${labelText}" placeholder="${ph}">${esc(c.text || '')}</textarea>
      <div class="bf-edit-bar"><span class="muted">${question ? 'Blocks · attached to this section' : (suggest ? 'Proposal' : 'Comment') + ' as ' + esc(viewer())}</span><button class="btn quiet" data-act="compose-cancel">Cancel</button><button class="btn primary" data-act="compose-send">${btnText}</button></div></div>`
  }

  function sectionHTML(s) {
    const d = doc()
    const sel = L.sel.sec === s.id
    const editing = !s.generated && L.editing === s.id
    const isOwner = !s.generated && viewerRole() === s.owner
    let body = ''
    if (s.id === 's10') {
      body = openQuestionsHTML()
    } else if (s.id === 's11') {
      body = sourcesSectionHTML()
    } else {
      body = editing
        ? `<div class="bf-edit"><textarea data-in="edit" data-sec="${s.id}" rows="5" aria-label="Edit ${esc(s.title)}">${esc(L.editText ?? s.text)}</textarea><div class="bf-edit-bar"><label class="bf-wording-toggle"><input type="checkbox" data-in="edit-wording"${L.editWording ? ' checked' : ''}> Wording only</label><span class="muted">Editing as ${esc(viewer())}</span><button class="btn quiet" data-act="edit-cancel" data-sec="${s.id}">Cancel</button><button class="btn primary" data-act="edit-done" data-sec="${s.id}">Save</button></div></div>`
        : `<p class="bf-text" data-sec="${s.id}">${s.text ? esc(s.text) : '<span class="muted">Not written yet.</span>'}</p>`
      if (s.id === 's4') body += flowHTML(d)
      if (s.id === 's9') body += assumptionsHTML(d)
      body += sectionItemsHTML(s.id)
    }
    const srcs = !s.generated && s.sources?.length ? `<div class="bf-srcs"><span class="eyebrow">Sources</span>${s.sources.map(id => srcChip(id, s.id)).filter(Boolean).join('')}</div>` : ''
    const props = !s.generated ? (s.proposals || []).filter(p => p.status === 'open').map(p => proposalHTML(s, p)).join('') : ''
    const compose = L.compose?.sec === s.id ? composeHTML() : ''
    const working = runningFor(s.id) ? `<div class="bf-working">${icon('agent')}Agent is drafting a proposal…</div>` : ''
    const headRight = s.generated
      ? ''
      : `<span class="muted bf-owner-tag">${esc(s.owner)}</span><span class="bf-chip ${statusTone(s.status)}">${esc(s.status)}</span>`
    return `<article class="bf-sec${sel ? ' sel' : ''}" data-sec="${s.id}" tabindex="-1">
      <header class="bf-sec-head">
        <span class="bf-num">${String(s.n).padStart(2, '0')}</span>
        <h2>${esc(s.title)}</h2>
        ${headRight}
      </header>
      ${body}${srcs}${working}${props}${compose}
      ${s.generated ? '' : `<footer class="bf-acts">
        ${isOwner && s.status !== 'Confirmed' ? `<button class="btn primary" data-act="confirm" data-sec="${s.id}">${icon('check')}Confirm</button>` : ''}
        ${isOwner ? `<button class="btn" data-act="edit" data-sec="${s.id}">Edit</button>` : `<button class="btn" data-act="compose" data-kind="suggest" data-sec="${s.id}">Propose change</button>`}
        <button class="btn" data-act="compose" data-kind="discuss" data-sec="${s.id}">Comment${s.discussion?.length ? ` · ${s.discussion.length}` : ''}</button>
        <button class="btn" data-act="compose" data-kind="question" data-sec="${s.id}">Raise question</button>
        <button class="btn" data-act="ask" data-sec="${s.id}"${agentAttr()}>${icon('agent')}Ask agent</button>
        <button class="btn quiet" data-act="details" data-sec="${s.id}">Details</button>
        ${s.edited ? `<span class="bf-attr muted">${esc(s.edited)}</span>` : ''}
      </footer>`}
    </article>`
  }

  function renderDoc() {
    const d = doc(), E = el()
    if (!d) return
    E.doc.innerHTML = d.sections.map(s => sectionHTML(s)).join('')
  }

  function renderSide() {
    const d = doc(), E = el()
    if (!d) return
    E.side.hidden = false
    const s = sec(L.sel.sec) || d.sections[0]
    const node = L.sel.node && d.flow?.find(n => n.id === L.sel.node) && effNode(d.flow.find(n => n.id === L.sel.node))
    let html = `<button class="btn quiet bf-icon bf-sheet-close" data-act="sheet-close" aria-label="Close details">${icon('close')}</button>`
    if (node) {
      html += `<span class="eyebrow">§4 · Flow step</span><h3>${esc(node.title)}</h3>
        ${node.cap && node.cap !== PENDING ? `<div class="bf-region"><img src="${cap(node.cap)}" alt="${esc(node.title)} screenshot"></div>` : ''}
        <div class="bf-block"><span class="eyebrow">Source</span>${srcChip(node.src, 's4')}<p class="bf-small">${esc(NODE_NOTES[node.id] || '')}</p></div>
        <div class="bf-row"><button class="btn" data-act="compose" data-kind="discuss" data-sec="s4" data-quote="${esc('Step “' + node.title + '”')}">Comment</button><button class="btn quiet" data-act="node-clear">Section details</button></div>`
    } else {
      const isOwner = !s.generated && viewerRole() === s.owner
      html += `<span class="eyebrow">§${s.n}${s.generated ? '' : ` · ${esc(s.owner)} · ${esc(s.status)}`}</span><h3>${esc(s.title)}</h3>`
      if (!s.generated) {
        html += `<div class="bf-block"><span class="eyebrow">Ownership</span>
          <p class="bf-small">Owned by <b>${esc(s.owner)}</b>.${s.status === 'Confirmed' && s.confirmedBy ? ` Confirmed by <b>${esc(s.confirmedBy)}</b>${s.confirmedAt ? ` (${esc(s.confirmedAt)})` : ''}.` : ''}</p>
          ${isOwner && s.status !== 'Confirmed' ? `<button class="btn primary" data-act="confirm" data-sec="${s.id}">${icon('check')}Confirm as ${esc(s.owner)}</button>` : !isOwner && s.status !== 'Confirmed' ? `<span class="ux-reason">Only ${esc(s.owner)} confirms this section.</span>` : ''}
        </div>`
        html += `<div class="bf-block"><span class="eyebrow">Sources</span>${(s.sources || []).map(id => srcChip(id, s.id)).filter(Boolean).join('') || '<p class="muted">No sources linked.</p>'}</div>`
        html += `<div class="bf-block"><span class="eyebrow">Comments</span>${(s.discussion || []).map(c => `<div class="bf-msg"><div><b>${esc(c.who)}</b> <span class="muted">${esc(c.at)}</span>${c.quote ? `<blockquote>${esc(c.quote)}</blockquote>` : ''}<p>${esc(c.text)}</p></div></div>`).join('') || '<p class="muted">No comments yet.</p>'}
          <button class="btn" data-act="compose" data-kind="discuss" data-sec="${s.id}">Add comment</button></div>`
      } else {
        html += `<div class="bf-block"><p class="muted bf-small">${s.id === 's10' ? 'Collected from unclear items across the Brief.' : 'Collected from Workshop sources.'}</p></div>`
      }
      if (s.notes?.length) {
        html += `<div class="bf-block"><span class="eyebrow">Agent notes</span>${s.notes.slice(-3).reverse().map(n => `<p class="bf-note">${icon('agent')}<span>${esc(n.text)} <span class="muted">${esc(n.at)}</span></span></p>`).join('')}</div>`
      }
    }
    E.side.innerHTML = `<div class="bf-side-in">${html}</div>`
    E.wrap.classList.toggle('sheet', !!L.sheet)
  }

  function refreshSection(id) {
    const a = el().doc?.querySelector(`.bf-sec[data-sec="${id}"]`), s = sec(id)
    if (a && s) a.outerHTML = sectionHTML(s)
  }
  function refreshAll() {
    if (!doc()) { mountedEmpty = true; renderEmpty(); return }
    mountedEmpty = false
    renderHead(); renderNav(); renderDoc(); renderSide()
  }
  function select(id, extra = {}) {
    const prev = L.sel.sec
    L.sel = { sec: id, ...extra }
    const E = el()
    E.doc.querySelectorAll('.bf-sec.sel').forEach(x => x.classList.remove('sel'))
    E.doc.querySelector(`.bf-sec[data-sec="${id}"]`)?.classList.add('sel')
    E.nav.querySelectorAll('[data-act="jump"]').forEach(b => b.classList.toggle('on', b.dataset.sec === id))
    if (prev !== id || extra.node !== undefined) renderSide()
  }
  const stickyH = e => window.getComputedStyle(e).position === 'sticky' ? e.offsetHeight : 0
  const headH = () => { const E = el(); return stickyH(E.head) + (window.getComputedStyle(E.head).position === 'sticky' ? 0 : stickyH(E.nav)) }
  function scrollTo(id, smooth = true) {
    spyLock = Date.now() + 700
    const a = el().doc?.querySelector(`.bf-sec[data-sec="${id}"]`)
    if (!a) return
    const top = a.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop - 16 - headH()
    root.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' })
    a.focus({ preventScroll: true })
  }

  function agent(kind, args, title) {
    if (!S.connected) {
      if (!L.pending.some(p => p.kind === kind && JSON.stringify(p.args) === JSON.stringify(args))) L.pending.push({ kind, args, title })
      toast('Connect your agent to run this request.')
      renderConn()
      return false
    }
    const h = ctx.job ? ctx.job(title) : null
    if (ctx.job && !h) { L.pending.push({ kind, args, title }); renderConn(); return false }
    const id = uid('j')
    L.jobs[id] = { kind, args, title, until: Date.now() + 1200, h, scenario: S.scenario, epoch: S._epoch, viewer: viewer() }
    schedule(id)
    renderConn()
    return true
  }
  function schedule(id) {
    const j = L.jobs[id]
    timers.push(setTimeout(() => finish(id), Math.max(0, j.until - Date.now())))
  }
  function finish(id) {
    const j = L.jobs[id]
    if (!j) return
    delete L.jobs[id]
    j.h?.finish?.()
    if (S._epoch !== j.epoch || S.scenario !== j.scenario || !doc()) return
    if (j.kind === 'update-brief') {
      const d = doc()
      const fresh = pendingMaterial(S)
      if (!fresh.length) { renderHead(); return }
      d.sourceRevs ||= {}
      const touched = []
      fresh.forEach(src => {
        d.sourceRevs[src.id] = src.rev || 1
        let targetId = 's4'
        let from = ''
        let to = ''
        let changeKind = 'Meaning'
        if (src.id === 'board') {
          targetId = 's4'
          const s4 = sec('s4')
          from = s4?.text.includes('The landing preview still shows the first three items, while the badge shows the full total in the agreed unit.')
            ? 'The landing preview still shows the first three items, while the badge shows the full total in the agreed unit.'
            : ''
          to = 'The badge shows the full total in the agreed unit (board rev ' + (src.rev || 2) + '), updating immediately as items are resolved. The landing preview still shows the first three items.'
        } else if (src.type === 'finding' || /tech|code|api|needs-you/i.test(src.title || '')) {
          targetId = 's5'
          to = `Incorporates ${src.title} (rev ${src.rev || 1}): ${(Array.isArray(src.text) ? src.text[0] : src.text || '').slice(0, 140)}`
        } else if (/test|qa|criteria|verify/i.test(src.title || '')) {
          targetId = 's7'
          to = `Verification updated from ${src.title} (rev ${src.rev || 1}): ${(Array.isArray(src.text) ? src.text[0] : src.text || '').slice(0, 140)}`
        } else {
          targetId = touched.includes('s4') ? 's5' : 's4'
          to = `Updated from ${src.title} (rev ${src.rev || 1}): ${(Array.isArray(src.text) ? src.text[0] : src.text || '').slice(0, 140)}`
        }
        const target = sec(targetId)
        if (target) {
          const propKey = `${src.id}@${src.rev || 1}`
          if (!target.proposals.some(p => p.sourceKey === propKey)) {
            target.proposals.push({
              id: uid('p'),
              sourceKey: propKey,
              sourceId: src.id,
              from,
              to,
              by: 'Agent · Update Brief',
              at: now(),
              why: `From Checked source “${src.title}” (rev ${src.rev || 1}).`,
              status: 'open',
              changeKind,
            })
            if (!target.sources.includes(src.id)) target.sources.push(src.id)
            if (!touched.includes(targetId)) touched.push(targetId)
          }
        }
      })
      ctx.update({ brief: d })
      refreshAll()
      if (touched[0]) {
        select(touched[0])
        requestAnimationFrame(() => scrollTo(touched[0], true))
      }
      toast(`Proposed updates on ${touched.map(id => '§' + sec(id)?.n).join(', ')}. Each section’s owner decides.`)
      return
    }
    const s = sec(j.args.sec)
    if (!s) return
    const c = CANNED[s.id] || { note: 'Checked against linked sources.' }
    s.notes.push({ text: c.note, at: now() })
    if (c.to && !s.proposals.some(p => p.status === 'open' && p.to === c.to)) {
      s.proposals.push({ id: uid('p'), from: s.text.includes(c.from) ? c.from : '', to: c.to, by: 'Agent · requested by ' + j.viewer, at: now(), why: 'Proposed from Workshop sources.', status: 'open', changeKind: 'Meaning' })
    }
    if (c.flag && !items().some(it => it.title === c.flag)) {
      raiseUnclearItem(S, { sectionId: s.id, title: c.flag, detail: 'Flagged by agent during section review.', by: 'Agent · requested by ' + j.viewer, at: now() })
      ctx.update({ items: S.items })
      refreshSection('s10')
    }
    refreshSection(s.id)
    if (L.sel.sec === s.id) renderSide()
    renderConn()
    toast(`Agent finished “${s.title}”.`)
  }

  function buildBriefSlides() {
    const d = doc()
    if (!d) return []
    const slides = []
    for (const s of d.sections) {
      const kicker = s.owner ? `§${s.n} · ${s.owner}` : `§${s.n} · ${s.title}`
      if (s.id === 's10') {
        const open = items().filter(it => it.status === 'Blocks' || it.status === 'Assumed')
        slides.push({
          id: 's10-1',
          sectionId: 's10',
          kicker,
          title: s.title,
          subtitle: open.length ? `${open.length} item${open.length === 1 ? '' : 's'} currently open or assumed.` : 'No open questions.',
          bullets: open.map(it => `${it.code} (${it.status}): ${it.title}`),
          body: open.length ? '' : 'Every unclear item has been answered.',
        })
      } else if (s.id === 's11') {
        const srcs = (S.sources || []).filter(x => !x.proposed)
        slides.push({
          id: 's11-1',
          sectionId: 's11',
          kicker,
          title: s.title,
          subtitle: `${srcs.length} Workshop source${srcs.length === 1 ? '' : 's'}.`,
          bullets: srcs.map(x => `${x.title} (${x.checked ? 'Checked' : 'Not checked'})`),
          body: srcs.length ? '' : 'No Workshop sources attached.',
        })
      } else {
        const sents = sentences(s.text || '')
        slides.push({
          id: `${s.id}-1`,
          sectionId: s.id,
          kicker,
          title: s.title,
          subtitle: s.status ? `${s.owner} · ${s.status}` : '',
          body: sents.slice(0, 2).join(' ') || s.text || '',
          bullets: sents.slice(2, 5),
        })
        if (s.id === 's4' && d.flow?.length) {
          slides.push({
            id: 's4-2',
            sectionId: 's4',
            kicker: `${kicker} · Flow`,
            title: `${s.title} — Flow`,
            subtitle: 'Step-by-step user experience',
            body: '',
            bullets: d.flow.map((n, i) => `${i + 1}. ${effNode(n).title}${effNode(n).note ? ` (${effNode(n).note})` : ''}`),
          })
        } else if (s.id === 's9' && d.assumptions?.length) {
          const allAssump = [
            ...d.assumptions,
            ...items().filter(it => it.status === 'Assumed').map(it => ({ text: it.assumption || it.title, owner: it.assumptionOwner || it.addressee })),
          ]
          slides.push({
            id: 's9-2',
            sectionId: 's9',
            kicker: `${kicker} · Owners`,
            title: `${s.title} — Named owners`,
            subtitle: 'Each assumption is owned by a person',
            body: '',
            bullets: allAssump.map(a => `${a.text} — Owner: ${a.owner}`),
          })
        }
      }
    }
    return slides
  }

  let slideCtrl = null
  async function openSlideMode() {
    if (!doc() || slideCtrl) return
    if (!document.getElementById('style-presentation')) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.id = 'style-presentation'
      link.href = './presentation/style.css'
      await new Promise(done => { link.onload = link.onerror = done; document.head.append(link) })
    }
    if (signal.aborted) return
    const savedScroll = root.scrollTop
    const bfWrap = el().wrap
    bfWrap.hidden = true
    const host = document.createElement('div')
    host.className = 'bf-present-host'
    root.append(host)
    slideCtrl = mountSlideMode(host, ctx, {
      getSlides: buildBriefSlides,
      getMeta: () => ({ title: S.epic?.title || 'Brief', version: doc()?.version || 1 }),
      onExit: () => {
        slideCtrl = null
        host.remove()
        bfWrap.hidden = false
        root.scrollTop = savedScroll
        refreshAll()
      },
    })
  }
  signal.addEventListener('abort', () => { if (slideCtrl) { slideCtrl.destroy(); slideCtrl = null } }, { once: true })

  function onClick(e) {
    const b = e.target.closest('[data-act]')
    if (!b || !root.contains(b)) {
      const art = e.target.closest('.bf-sec[data-sec]')
      if (art && !e.target.closest('textarea,input,select')) { if (window.getSelection()?.isCollapsed !== false) select(art.dataset.sec) }
      return
    }
    const a = b.dataset.act, id = b.dataset.sec, s = id && sec(id)
    switch (a) {
      case 'present': openSlideMode(); break
      case 'history': ctx.openHistory?.('brief'); break
      case 'go-workshop': ctx.go('workshop'); break
      case 'jump': select(id); scrollTo(id); break
      case 'nav-toggle': L.navCollapsed = !L.navCollapsed; el().wrap.classList.toggle('nav-min', L.navCollapsed); renderNav(); break
      case 'confirm': {
        if (!s || s.generated || viewerRole() !== s.owner) return
        s.status = 'Confirmed'
        s.confirmedBy = viewer()
        s.confirmedAt = now()
        L.saved = now()
        ctx.update({ brief: doc() })
        refreshSection(id); renderHead(); renderNav(); renderSide()
        toast(`${viewer()} confirmed “${s.title}”.`)
        break
      }
      case 'details': select(id); L.sheet = true; renderSide(); break
      case 'sheet-close': L.sheet = false; el().wrap.classList.remove('sheet'); break
      case 'edit': if (!s || s.generated || viewerRole() !== s.owner) return; L.editing = id; L.editText = s.text; L.editWording = false; L.compose = null; refreshSection(id); select(id); el().doc.querySelector(`textarea[data-in="edit"][data-sec="${id}"]`)?.focus(); break
      case 'edit-cancel': L.editing = null; L.editText = null; L.editWording = false; refreshSection(id); break
      case 'edit-done': {
        if (!s || s.generated || viewerRole() !== s.owner) return
        const nextText = L.editText ?? s.text
        const kind = L.editWording ? 'Wording' : 'Meaning'
        L.editing = null; L.editText = null; L.editWording = false
        const res = applyBriefSectionChange(S, id, nextText, { kind, by: viewer(), at: now() })
        if (res.changed) {
          L.saved = now()
          ctx.update({ brief: doc(), briefVersion: doc().version, history: S.history, story: S.story, lastAppliedSections: [id], lastChangeKind: kind })
          toast(res.reopened ? `Brief v${res.version} saved · §${s.n} is now Changed` : `Brief v${res.version} saved · confirmation kept`)
        }
        refreshSection(id); renderHead(); renderNav(); renderSide()
        break
      }
      case 'compose': L.compose = { sec: id, kind: b.dataset.kind, quote: b.dataset.quote || '', text: '' }; L.editing = null; refreshSection(id); select(id); el().doc.querySelector('.bf-compose textarea')?.focus(); break
      case 'compose-cancel': { const c = L.compose; L.compose = null; if (c) refreshSection(c.sec); break }
      case 'compose-send': {
        const c = L.compose, cs = c && sec(c.sec), text = (c?.text || '').trim()
        if (!cs || !text) { toast('Write something first.'); break }
        if (c.kind === 'question') {
          const created = raiseUnclearItem(S, { sectionId: cs.id, title: text, by: viewer(), at: now() })
          L.compose = null
          ctx.update({ items: S.items })
          refreshSection(cs.id); refreshSection('s10'); renderSide()
          toast(`Raised ${created.code} (Blocks) on §${cs.n}.`)
          break
        }
        if (c.kind === 'suggest') {
          cs.proposals.push({ id: uid('p'), from: c.quote && cs.text.includes(c.quote) ? c.quote : '', to: text, by: actor(), at: now(), status: 'open', changeKind: 'Meaning' })
        } else {
          cs.discussion.push({ who: viewer(), text, quote: c.quote, at: now() })
        }
        L.compose = null
        ctx.update({ brief: doc() })
        refreshSection(cs.id); renderSide()
        toast(c.kind === 'suggest' ? 'Proposal added.' : 'Comment added.')
        break
      }
      case 'update-brief': {
        if (!S.connected) break
        const fresh = pendingMaterial(S)
        if (!fresh.length) break
        if (agent('update-brief', {}, 'Propose Brief updates from new Workshop material')) renderHead()
        break
      }
      case 'ask': if (!S.connected || !s) break; select(id); if (agent('ask', { sec: id }, `Draft proposal for “${s.title}”`)) refreshSection(id); break
      case 'node': select('s4', { node: b.dataset.node }); L.sheet = true; el().wrap.classList.add('sheet'); break
      case 'node-clear': L.sel = { sec: 's4' }; renderSide(); break
      case 'prop-kind': {
        if (!s || viewerRole() !== s.owner) return
        const p = s.proposals.find(x => x.id === b.dataset.prop); if (!p) break
        p.changeKind = b.checked ? 'Wording' : 'Meaning'
        refreshSection(id)
        break
      }
      case 'prop-accept': {
        if (!s || viewerRole() !== s.owner) return
        const p = s.proposals.find(x => x.id === b.dataset.prop); if (!p) break
        const nextText = p.from && s.text.includes(p.from) ? s.text.replace(p.from, p.to) : (s.text ? s.text + ' ' : '') + p.to
        const kind = p.changeKind === 'Wording' ? 'Wording' : 'Meaning'
        p.status = 'accepted'
        const res = applyBriefSectionChange(S, id, nextText, { kind, by: viewer(), at: now(), note: `Accepted ${kind.toLowerCase()} change · ${viewer()}` })
        if (res.changed) {
          L.saved = now()
          ctx.update({ brief: doc(), briefVersion: doc().version, history: S.history, story: S.story, lastAppliedSections: [id], lastChangeKind: kind })
          toast(res.reopened ? `Brief v${res.version} · §${s.n} is now Changed` : `Brief v${res.version} · confirmation kept`)
        }
        refreshSection(id); renderHead(); renderNav(); renderSide()
        break
      }
      case 'prop-dismiss': {
        if (!s || viewerRole() !== s.owner) return
        const p = s.proposals.find(x => x.id === b.dataset.prop); if (!p) break
        p.status = 'dismissed'
        ctx.update({ brief: doc() })
        refreshSection(id); renderSide()
        break
      }
      case 'source': ctx.preview ? ctx.preview('workshop', b.dataset.src) : ctx.go('workshop', b.dataset.src); break
      case 'to-plan': ctx.go('plan', b.dataset.itemId || 'count'); break
      case 'connect': ctx.connect?.(); break
      case 'resume': {
        const list = L.pending.splice(0)
        list.forEach(p => agent(p.kind, p.args, p.title))
        list.forEach(p => p.args?.sec && refreshSection(p.args.sec))
        break
      }
    }
  }

  function onInput(e) {
    const t = e.target, k = t.dataset?.in
    if (k === 'edit') {
      L.editText = t.value
    } else if (k === 'edit-wording') {
      L.editWording = t.checked
    } else if (k === 'compose' && L.compose) L.compose.text = t.value
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      if (L.compose) { const c = L.compose; L.compose = null; refreshSection(c.sec); return }
      if (L.editing) { const id = L.editing; L.editing = null; L.editText = null; L.editWording = false; refreshSection(id); return }
      if (L.sheet) { L.sheet = false; el().wrap.classList.remove('sheet'); return }
      if (L.sel.node) { L.sel = { sec: L.sel.sec }; renderSide() }
    }
  }

  let spy = 0, spyLock = 0
  function onScroll() {
    if (spy || Date.now() < spyLock || L.editing || L.compose || !doc()) return
    spy = requestAnimationFrame(() => {
      spy = 0
      const top = root.getBoundingClientRect().top + headH() + 140
      let cur = null
      for (const a of el().doc.querySelectorAll('.bf-sec[data-sec]')) { if (a.getBoundingClientRect().top <= top) cur = a.dataset.sec; else break }
      if (cur && cur !== L.sel.sec) select(cur)
    })
  }
  signal.addEventListener('abort', () => spy && cancelAnimationFrame(spy), { once: true })

  root.addEventListener('click', onClick, { signal })
  root.addEventListener('input', onInput, { signal })
  root.addEventListener('keydown', onKey, { signal })
  root.addEventListener('scroll', onScroll, { signal, passive: true })

  window.addEventListener('uxchange', () => {
    if (mountedEmpty && doc()) {
      refreshAll()
      return
    }
    if (!L.editing && !L.compose) refreshAll()
    else renderHead()
  }, { signal })

  refreshAll()
  if (L.focus && doc()) {
    const f = L.focus; L.focus = null
    const flashSec = L.flashSec; L.flashSec = false
    requestAnimationFrame(() => {
      scrollTo(f, false)
      if (flashSec) el().doc?.querySelector(`.bf-sec[data-sec="${f}"]`)?.classList.add('flash')
    })
  }
}
