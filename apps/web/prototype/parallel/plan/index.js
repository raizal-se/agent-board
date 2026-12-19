// UX-04 · Plan map. Self-contained view module for the parallel prototype shell.
// State that should survive navigation lives in ctx.local; shared values change only through ctx.update.

const W = 280
const NODES = {
  plan: {x:40,y:250,kind:'Plan',title:'Notification Centre',text:'Help reviewers act on approval emails safely.',
    why:'Shared direction agreed by Product and Engineering on 18 December. Branches reach agreement independently.',counts:[0,2,1],pic:'mail',brief:'v1'},
  goal: {x:380,y:40,kind:'Product direction',title:'Fewer steps to review',text:'Measure completed reviews. Exclude changes to web alerts.',parent:'plan',task:45,
    why:'Completion rate is unknown. Verify anonymous review events before reporting any result.',counts:[0,1,0],pic:'review',brief:'v1'},
  flow: {x:380,y:250,kind:'Capability',title:'Approval emails',text:'Send one email per event to each eligible reviewer.',parent:'plan',task:41,
    why:'Email delivery supports both the direct link and the preference check. Both branches depend on it.',counts:[1,2,1],pic:'mail',brief:'v1'},
  access: {x:380,y:460,kind:'Shared consideration',title:'Access boundaries',text:'Check permissions before showing any request details.',parent:'plan',task:46,
    why:'Revoked access must never reveal request details. Test this separately from expiry.',counts:[0,1,1],pic:'denied',brief:'v1'},
  direct: {x:720,y:150,kind:'Decision 04',title:'Open the right request',text:'Check access, then open the matching request.',parent:'flow',task:42,
    why:'Opening the request directly removes three steps. The access check runs first, so a forwarded email reveals nothing.',counts:[1,2,2],pic:'review',brief:'expiry'},
  prefs: {x:720,y:360,kind:'Decision 05',title:'Email preferences',text:'Skip email for opted-out reviewers. Keep web alerts.',parent:'flow',task:43,
    why:'NC-43 depends on email delivery (NC-41). It proceeds independently of the expiry question.',counts:[1,1,1],pic:'prefs',brief:'v1'},
  expiry: {x:1060,y:150,kind:'Risk & uncertainty',title:'Expired links',text:'Where should an expired link take the reviewer?',parent:'direct',task:44,
    why:'Only the fallback for expired links needs this answer. NC-42 and NC-43 continue.',counts:[1,2,1],pic:'inbox',brief:'expiry'}
}
const KEYS = Object.keys(NODES)
const WORLD = {width:1400,height:680}
const TASK_NODE = {41:'flow',42:'direct',43:'prefs',44:'expiry',45:'goal',46:'access'}
const PREREQ = {42:41,43:41,44:42,45:42,46:42}
const OPTIONS = [
  {title:'Show a generic expiry message',body:'No request details appear. Reviewers ask the requester for a new link.',
    trade:'Simplest and safest. Adds a step for the reviewer.',effort:'About 1 day',pic:'denied',rec:true},
  {title:'Return to the reviewer’s inbox',body:'Reviewers continue quickly. Check the session and filter the inbox by current access.',
    trade:'Faster recovery. Needs a session check and an access-filtered inbox.',effort:'About 3 days',pic:'inbox'}
]
const D04_REJECTED = [['Open the approval inbox and let the reviewer search','Adds three steps. The goal is fewer steps to review.'],
  ['Open the request without an access check','A forwarded email could reveal request details.']]
const KINDS = ['Question','Assumption','Contradiction','Risk','Blocker']
const PHASES = [['Foundation','Each eligible reviewer receives one email.'],['Parallel branches','Reviewers reach the right request and their settings are respected.'],['Follow-up','Recovery, measurement and access checks hold under edge cases.']]
const TONE = {Agreed:'green',Partial:'blue',Open:'red','In review':'amber','Change proposed':'amber','Reopen requested':'amber'}

export function mount(root, ctx) {
  const {local:l, state:s, esc:e, icon, signal} = ctx
  const $ = q => root.querySelector(q)
  const btn = (action, label, cls = '', attrs = '') => `<button type="button" class="btn ${cls}" data-action="${action}" ${attrs}>${label}</button>`
  const task = n => s.tasks.find(t => t.id === 'NC-' + n) || {id:'NC-' + n, title:'Task', owner:'', prs:[]}
  const timers = new Set()
  const later = (fn, ms) => { const rec = {fn}; rec.id = setTimeout(() => { timers.delete(rec); fn() }, ms); timers.add(rec) }
  signal.addEventListener('abort', () => { for (const rec of timers) { clearTimeout(rec.id); rec.fn() } timers.clear() }, {once:true})

  if (!s.published) {
    root.innerHTML = `<section class="start"><div class="eyebrow">Notification Centre</div><h1>Plan map</h1>
      <p>Publish a Brief to bring requirements, decisions and open questions into the map.</p>
      ${btn('start', s.briefVersion ? 'Review Brief v' + s.briefVersion : 'Start in Workshop', 'primary')}</section>`
    $('button').addEventListener('click', () => s.briefVersion ? ctx.go('brief', 'v1') : ctx.go('workshop'), {signal})
    return
  }

  l.positions ??= {}
  l.selected ??= ['direct', 'prefs']
  l.expanded ??= {}
  l.notes ??= {}
  l.drafts ??= {}
  l.reopen ??= {}
  l.edits ??= {}
  l.rejected ??= []
  l.committed ??= []
  l.kind ??= 'Question'
  l.choice ??= s.expiry || OPTIONS[0].title
  l.history ??= [{who:'Ana · Product', when:'18 Dec', text:'Decision 04 agreed: check access, then open the matching request.', why:'Brief v1 · Expected behavior'},
    {who:'Dev · Engineering', when:'18 Dec', text:'Decision 04 agreed by Engineering.', why:'Access check reuses the existing request guard.'}]
  const routeChanged = l.route !== ctx.id
  if (routeChanged) {
    l.route = ctx.id
    l.panel = ctx.id === 'expiry' ? 'expiry' : ctx.id === 'D04' ? 'direct' : l.panel || ''
    l.full = false
    if (NODES[l.panel]) l.focus = l.panel
  }

  root.innerHTML = `<div class="planner">
    <header class="hd"><div><div class="eyebrow">Notification Centre · Brief v${s.published} · ${e(s.scenario)}</div><h1>Plan map</h1></div>
      <div class="hd-actions">${btn('issues', '', '', 'aria-pressed="false"')}${btn('proposal', '', 'primary')}</div></header>
    <div class="stage dots" tabindex="0" aria-label="Plan canvas. Drag cards to arrange, drag empty space to pan, wheel or pinch to zoom, F to fit.">
      <div class="world"><svg class="edges" width="${WORLD.width}" height="${WORLD.height}" aria-hidden="true"></svg></div>
      <div class="tools" role="toolbar" aria-label="Canvas">
        ${btn('zoom-out', icon('minus'), 'quiet', 'aria-label="Zoom out" title="Zoom out"')}${btn('zoom-reset', '100%', 'quiet zoom', 'title="Reset zoom"')}${btn('zoom-in', icon('plus'), 'quiet', 'aria-label="Zoom in" title="Zoom in"')}
        ${btn('fit', icon('expand'), 'quiet', 'aria-label="Fit map" title="Fit map (F)"')}<span class="sep"></span>${btn('layout', 'Auto layout', 'quiet')}${btn('undo-layout', 'Undo', 'quiet', 'hidden')}</div>
      <p class="hint">Double-click a card for full width</p>
    </div>
    <aside class="panel" hidden aria-label="Plan details"></aside></div>`
  const planner = $('.planner'), stage = $('.stage'), world = $('.world'), svg = $('.edges'), panel = $('aside')
  world.style.width = WORLD.width + 'px'
  world.style.height = WORLD.height + 'px'
  for (const k of KEYS) world.insertAdjacentHTML('beforeend', `<article class="node" data-node="${k}"></article>`)
  const card = k => world.querySelector(`[data-node="${k}"]`)

  // ---------- derived plan state ----------
  const pos = k => l.positions[k] || [NODES[k].x, NODES[k].y]
  const kids = k => KEYS.filter(c => NODES[c].parent === k)
  const desc = k => kids(k).flatMap(c => [c, ...desc(c)])
  const own = k => {
    if (k === 'expiry') {
      if (l.pending && s.agreed) return 'Change proposed'
      return s.agreed ? 'Agreed' : s.expiry ? 'In review' : 'Open'
    }
    return l.reopen[k]?.sent ? 'Reopen requested' : 'Agreed'
  }
  const agreedCount = k => desc(k).filter(c => own(c) === 'Agreed').length
  const status = k => desc(k).length && agreedCount(k) < desc(k).length && own(k) === 'Agreed' ? 'Partial' : own(k)
  const selectable = k => !!NODES[k].task && own(k) !== 'Open' && own(k) !== 'In review'
  const issues = () => [
    {node:'expiry', kind:l.kind, text:'Where should an expired link take the reviewer?', blocks:s.agreed ? [] : [44], open:!s.agreed},
    {node:'goal', kind:'Assumption', text:'Completion rate is unknown until anonymous review events are verified.', blocks:[], open:true},
    {node:'access', kind:'Risk', text:'Revoked access must never reveal request details.', blocks:[], open:true}
  ]
  const openIssues = () => issues().filter(i => i.open)
  const now = () => new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})
  const record = (who, text, why = '') => l.history.unshift({who, when:'Today ' + now(), text, why})

  // ---------- cards ----------
  function cardHTML(k) {
    const n = NODES[k], st = status(k), d = desc(k)
    const nodeIssues = openIssues().filter(i => i.node === k)
    const [dec, src, dia] = n.counts
    const text = k === 'expiry' && s.expiry ? (s.agreed ? 'Agreed · ' : 'Proposed · ') + e(s.expiry) : n.text
    const meta = [dec && dec + ' decision', nodeIssues.length && nodeIssues.length + ' open', src + ' source' + (src === 1 ? '' : 's'), dia && dia + ' diagram'].filter(Boolean).join(' · ')
    const flag = k === 'expiry' && l.pending && s.agreed ? '<p class="flag amber">Proposed change · NC-44 continues while impact is reviewed</p>'
      : nodeIssues.map(i => `<p class="flag ${i.blocks.length ? 'red' : 'amber'}"><b>${e(i.kind)}</b> · ${i.blocks.length ? 'Blocks NC-' + i.blocks.join(', NC-') : 'Non-blocking'}</p>`).join('')
      + (k === 'direct' && !s.agreed ? '<p class="flag amber"><b>Child question open</b> · NC-42 proceeds</p>' : '')
    const foot = n.task
      ? selectable(k)
        ? `<label class="pick"><input type="checkbox" data-pick="${k}"> Select NC-${n.task}</label>`
        : `<span class="blocked">${icon('close')} NC-${n.task} blocked</span>`
      : `<span class="muted">${agreedCount(k)} of ${d.length} branches agreed</span>`
    const more = l.expanded[k] ? `<div class="more"><img src="${ctx.capture(n.pic)}" alt="Sample ${n.pic} screen" loading="lazy">
      <p>${n.why}</p>${d.length ? `<p class="muted">${d.map(c => NODES[c].title + ' · ' + status(c)).join('<br>')}</p>` : ''}
      <div class="row">${btn('open', 'Details', '', `data-k="${k}"`)}${btn('full', 'Full width ' + icon('expand'), 'quiet', `data-k="${k}"`)}</div></div>` : ''
    return `<div class="top"><span class="eyebrow">${n.kind}</span><span class="chip" data-tone="${TONE[st] || 'blue'}">${st}${st === 'Partial' ? ' · ' + agreedCount(k) + '/' + d.length : ''}</span></div>
      <button type="button" class="title" data-action="expand" data-k="${k}" aria-expanded="${!!l.expanded[k]}">${n.title}</button>
      <p class="text">${text}</p><p class="meta">${meta}</p>${flag}${more}
      <div class="foot">${foot}${btn('open', 'Details ' + icon('right'), 'quiet', `data-k="${k}" aria-label="Details for ${n.title}"`)}</div>`
  }
  function paint() {
    for (const k of KEYS) {
      const el = card(k)
      el.dataset.status = status(k)
      el.innerHTML = cardHTML(k)
    }
    l.selected = l.selected.filter(selectable)
    mark()
    lines()
  }
  function mark() {
    const issueNodes = openIssues().map(i => i.node)
    for (const k of KEYS) {
      const el = card(k)
      el.classList.toggle('focused', l.focus === k)
      el.classList.toggle('dim', !!l.filter && !issueNodes.includes(k) && !(k === 'direct' && !s.agreed))
      const input = el.querySelector('[data-pick]')
      if (input) input.checked = l.selected.includes(k)
    }
    const issuesBtn = $('[data-action=issues]')
    issuesBtn.innerHTML = `${l.filter ? 'Show all' : 'Open issues'} <b class="count">${openIssues().length}</b>`
    issuesBtn.setAttribute('aria-pressed', String(!!l.filter))
    $('[data-action=proposal]').textContent = `Propose tasks (${l.selected.length})`
    $('[data-action=undo-layout]').hidden = !l.undoLayout
  }
  function lines() {
    for (const k of KEYS) { const [x, y] = pos(k); card(k).style.transform = `translate(${x}px,${y}px)` }
    const focusPath = []
    for (let k = l.focus; k && NODES[k]; k = NODES[k].parent) focusPath.push(k)
    svg.innerHTML = KEYS.filter(k => NODES[k].parent).map(k => {
      const p = NODES[k].parent, [x, y] = pos(p), [u, v] = pos(k)
      const a = y + (card(p).offsetHeight || 150) / 2, b = v + (card(k).offsetHeight || 150) / 2
      const sx = x + W, mid = (sx + u) / 2
      const risky = k === 'expiry' && (!s.agreed || l.pending)
      const on = focusPath.includes(k)
      return `<path d="M${sx} ${a} C${mid} ${a} ${mid} ${b} ${u} ${b}" class="${risky ? 'risky' : ''} ${on ? 'on' : ''}"/>`
    }).join('')
  }

  // ---------- canvas ----------
  const zoomBtn = $('[data-action=zoom-reset]')
  function transform() {
    const {x, y, z} = l.view
    world.style.transform = `translate(${x}px,${y}px) scale(${z})`
    world.classList.toggle('far', z < .62)
    zoomBtn.textContent = Math.round(z * 100) + '%'
  }
  function fit() {
    const W2 = stage.clientWidth, H2 = stage.clientHeight
    if (!W2 || !H2) return requestAnimationFrame(() => !signal.aborted && fit())
    const xs = KEYS.map(k => pos(k)[0]), ys = KEYS.map(k => pos(k)[1])
    const x = Math.min(...xs), y = Math.min(...ys)
    const w = Math.max(...KEYS.map(k => pos(k)[0] + W)) - x, h = Math.max(...KEYS.map(k => pos(k)[1] + (card(k).offsetHeight || 150))) - y
    const z = Math.max(.25, Math.min(1.1, (W2 - 40) / w, (H2 - 90) / h))
    l.view = {x:(W2 - w * z) / 2 - x * z, y:(H2 - 56 - h * z) / 2 - y * z, z}
    transform()
  }
  function zoom(f, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2) {
    const v = l.view, z = Math.min(2, Math.max(.25, v.z * f))
    l.view = {x:cx - (cx - v.x) * z / v.z, y:cy - (cy - v.y) * z / v.z, z}
    transform()
  }
  function center(k) {
    if (!stage.clientWidth || !l.view) return
    const [x, y] = pos(k), z = Math.max(l.view.z, .7)
    l.view = {x:stage.clientWidth / 2 - (x + W / 2) * z, y:stage.clientHeight / 2 - (y + 90) * z, z}
    transform()
  }
  const points = new Map()
  let drag = null, pinch = 0
  stage.addEventListener('pointerdown', ev => {
    if (ev.button > 0 || ev.target.closest('.tools,button,input,select,textarea,label,a')) return
    stage.setPointerCapture(ev.pointerId)
    points.set(ev.pointerId, {x:ev.clientX, y:ev.clientY})
    if (points.size === 2) { const [a, b] = points.values(); pinch = Math.hypot(a.x - b.x, a.y - b.y); drag = null; return }
    const el = ev.target.closest('[data-node]')
    drag = el ? {k:el.dataset.node, x0:ev.clientX, y0:ev.clientY, start:pos(el.dataset.node), moved:false} : {pan:true}
    stage.classList.add('grabbing')
  }, {signal})
  stage.addEventListener('pointermove', ev => {
    const p = points.get(ev.pointerId)
    if (!p) return
    const dx = ev.clientX - p.x, dy = ev.clientY - p.y
    p.x = ev.clientX; p.y = ev.clientY
    if (points.size === 2) {
      const [a, b] = points.values(), d = Math.hypot(a.x - b.x, a.y - b.y), r = stage.getBoundingClientRect()
      if (pinch) zoom(d / pinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top)
      pinch = d
    } else if (drag?.pan) {
      l.view = {...l.view, x:l.view.x + dx, y:l.view.y + dy}; transform()
    } else if (drag) {
      const tx = ev.clientX - drag.x0, ty = ev.clientY - drag.y0
      if (!drag.moved && Math.hypot(tx, ty) < 5) return
      drag.moved = true
      l.positions[drag.k] = [Math.round(drag.start[0] + tx / l.view.z), Math.round(drag.start[1] + ty / l.view.z)]
      lines()
    }
  }, {signal})
  const release = ev => {
    points.delete(ev.pointerId)
    if (points.size) return
    if (drag?.k && !drag.moved) { l.focus = drag.k; mark(); lines() }
    if (drag?.moved) { l.undoLayout = null; mark() }
    drag = null; pinch = 0
    stage.classList.remove('grabbing')
  }
  stage.addEventListener('pointerup', release, {signal})
  stage.addEventListener('pointercancel', release, {signal})
  stage.addEventListener('wheel', ev => {
    ev.preventDefault()
    const r = stage.getBoundingClientRect()
    zoom(Math.exp(-ev.deltaY * (ev.ctrlKey ? .01 : .002)), ev.clientX - r.left, ev.clientY - r.top)
  }, {signal, passive:false})
  stage.addEventListener('dblclick', ev => {
    const el = ev.target.closest('[data-node]')
    if (el && !ev.target.closest('button,input,label')) show(el.dataset.node, true)
  }, {signal})
  stage.addEventListener('keydown', ev => {
    if (ev.target.closest('input,textarea,select') || ev.metaKey || ev.ctrlKey) return
    const key = ev.key.toLowerCase()
    if (key === 'f') fit()
    else if (key === '+' || key === '=') zoom(1.2)
    else if (key === '-') zoom(1 / 1.2)
    else if (key === '0') zoom(1 / l.view.z)
    else return
    ev.preventDefault()
  }, {signal})

  // ---------- side panel ----------
  function show(k, full = false) {
    l.panel = k
    l.full = full
    if (NODES[k]) l.focus = k
    mark(); lines(); drawPanel()
    panel.scrollTop = 0
    panel.querySelector('h2')?.focus({preventScroll:true})
  }
  function close() { l.panel = ''; l.full = false; drawPanel(); stage.focus({preventScroll:true}) }
  function drawPanel() {
    const k = l.panel, keep = panel.scrollTop
    panel.hidden = !k
    planner.classList.toggle('has-panel', !!k)
    planner.classList.toggle('wide', !!k && !!l.full)
    if (!k) { panel.innerHTML = ''; return }
    const label = NODES[k] ? NODES[k].kind : k === 'issues' ? 'Risks & uncertainties' : 'Execution proposal'
    panel.innerHTML = `<div class="bar"><span class="eyebrow">${label}</span><div>
      ${btn('wide', icon('expand'), 'quiet', `aria-label="${l.full ? 'Exit full width' : 'Full width'}" title="${l.full ? 'Exit full width' : 'Full width'}"`)}${btn('close', icon('close'), 'quiet', 'aria-label="Close details"')}</div></div>
      <div class="body">${NODES[k] ? details(k) : k === 'issues' ? issuesPanel() : proposalPanel()}</div>`
    panel.scrollTop = keep
  }
  const taskLinks = n => `${btn('preview-task', 'NC-' + n + ' ' + icon('expand'), 'quiet', `data-n="${n}" title="Preview ${e(task(n).title)}"`)}${btn('go-task', 'Open in Task map ' + icon('arrow'), 'quiet', `data-n="${n}"`)}`
  function details(k) {
    const n = NODES[k], d = desc(k)
    const body = k === 'expiry' ? expiryReview() : k === 'direct' ? decisionD04() : `<p class="status-line"><span class="chip" data-tone="${TONE[status(k)] || 'blue'}">${status(k)}</span> Product and Engineering</p>`
    return `<h2 tabindex="-1">${n.title}</h2><p class="lead">${n.text}</p>
      <div class="links">${btn('brief', icon('brief') + ' Brief v' + s.published + ' · ' + (n.brief === 'expiry' ? 'Open questions' : 'Requirements'), 'quiet', `data-k="${k}"`)}${n.task ? taskLinks(n.task) : ''}</div>
      ${body}
      ${d.length ? `<h3>Branches</h3><ul class="branches">${d.map(c => `<li><button type="button" class="linkish" data-action="open" data-k="${c}">${NODES[c].title}</button><span class="chip" data-tone="${TONE[status(c)] || 'blue'}">${status(c)}</span></li>`).join('')}</ul>
        <p class="muted">Agreement on one branch does not wait for the others. Tasks still need their own readiness checks.</p>` : ''}
      <h3>Rationale</h3><p>${n.why}</p>
      ${n.task && PREREQ[n.task] ? `<p class="muted">Depends on NC-${PREREQ[n.task]} · ${e(task(PREREQ[n.task]).title)}. A dependency, not a blocker.</p>` : ''}
      <h3>Evidence</h3><figure><img src="${ctx.capture(n.pic)}" alt="Sample ${n.pic} screen"><figcaption>Sample capture · ${k === 'expiry' ? 'Inbox destination only. Expiry behavior is unverified.' : n.title}</figcaption></figure>
      <div class="links">${btn('source', 'Preview PRD ' + icon('expand'), 'quiet', 'data-src="prd"')}${btn('source', 'Preview mockup ' + icon('expand'), 'quiet', 'data-src="mockup"')}</div>
      ${k !== 'expiry' && k !== 'plan' ? reopenBlock(k) : ''}
      <h3>Discussion</h3><p><b>Dev · Engineering</b> · Check access before revealing any request details.</p>
      ${(l.notes[k] || []).map(t => `<p><b>You</b> · ${e(t)}</p>`).join('')}
      <textarea data-draft="note:${k}" aria-label="Discussion comment" placeholder="Add a comment">${e(l.drafts['note:' + k] || '')}</textarea>
      <div class="row">${btn('comment', 'Post comment', '', `data-k="${k}"`)}</div>`
  }
  function reopenBlock(k) {
    const r = l.reopen[k] || {}
    if (r.sent) return `<div class="notice amber"><b>Reopen requested · work continues during review</b><p>${e(r.sent)}</p>${btn('withdraw', 'Withdraw request', 'quiet', `data-k="${k}"`)}</div>`
    return `<details class="reopen" ${r.open ? 'open' : ''} data-toggle="reopen:${k}"><summary>Reopen with new evidence</summary>
      <p class="muted">Only this branch reopens. Unrelated agreement stays in place.</p>
      <textarea data-draft="reopen:${k}" aria-label="New evidence" placeholder="What changed?">${e(l.drafts['reopen:' + k] || '')}</textarea>
      ${btn('reopen', 'Request reopen', '', `data-k="${k}"`)}</details>`
  }
  function decisionD04() {
    return `<div class="notice green"><b>Selected direction</b><p>Check access, then open the matching request.</p></div>
      <details><summary>Rejected alternatives (${D04_REJECTED.length})</summary>${D04_REJECTED.map(([t, w]) => `<div class="rejected"><b>${t}</b><p class="muted">${w}</p></div>`).join('')}</details>
      <div class="notice ${s.agreed ? 'green' : 'amber'}"><b>${s.agreed ? 'Child decision agreed' : 'Child question open · NC-44 blocked'}</b>
      <p>${s.agreed ? 'Expired links · ' + e(s.expiry) : 'Where should expired links go? NC-42 and NC-43 proceed.'}</p>${btn('open', s.agreed ? 'Review expiry decision' : 'Compare fallbacks', 'primary', 'data-k="expiry"')}</div>`
  }
  function optionCards(editable) {
    return `<div class="options">${OPTIONS.map((o, i) => `<label class="option ${l.choice === o.title ? 'chosen' : ''}">
      ${editable ? `<input type="radio" name="expiry-option" data-option="${i}" ${l.choice === o.title ? 'checked' : ''}>` : ''}
      <img src="${ctx.capture(o.pic)}" alt="Sample ${o.pic} screen"><b>${o.title}</b><span>${o.body}</span>
      <span class="muted">${o.trade}</span><span class="tags"><span>${o.effort}</span>${o.rec ? '<span>Agent recommends</span>' : ''}${s.expiry === o.title ? `<span>${s.agreed ? 'Agreed' : 'Proposed'}</span>` : ''}</span></label>`).join('')}</div>`
  }
  function impacts() {
    return [['NC-43 · Respect email preferences', 'Unaffected', 'Continue normally.'],
      ['NC-42 · Open a request from email', 'Potentially affected', 'Warning shown. Work continues during investigation.'],
      ['NC-44 · Handle expired links', 'Confirmed conflict?', 'Block only after a human confirms the conflict.'],
      ...(s.scenario === 'delivery' ? [['PR #251 · Log failures only', 'Already merged', 'Investigate whether corrective work is needed.'],
        ['PR #248 · Check access and open directly', 'Already deployed', 'Flag for remediation and verification.']] : [])]
  }
  function expiryReview() {
    const issue = issues()[0]
    const editable = !s.agreed || l.revising
    let head
    if (s.agreed) head = `<div class="notice green"><b>Agreed · NC-44 can proceed</b><p>${e(s.expiry)}</p>${l.revising || l.pending ? '' : btn('revise', 'Propose revision')}</div>
      <details><summary>Rejected alternatives (${OPTIONS.length - 1})</summary>${OPTIONS.filter(o => o.title !== s.expiry).map(o => `<div class="rejected"><b>${o.title}</b><p class="muted">${o.trade}</p></div>`).join('')}</details>`
    else head = `<div class="notice red"><b>NC-44 blocked · ${s.expiry ? 'Awaiting Engineering agreement' : 'Needs a destination'}</b>
      <p>Only the fallback needs this answer. NC-42 and NC-43 proceed.</p></div>`
    const form = editable && !l.pending ? `<h3>${s.agreed ? 'Proposed revision' : 'Compare fallbacks'}</h3>${optionCards(true)}
      <div class="grid2"><label>Classify uncertainty<select data-field="kind">${KINDS.map(t => `<option ${l.kind === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Affects<input value="NC-44 only" readonly></label></div>
      <label>${s.agreed ? 'New evidence' : 'Reason'}<textarea data-draft="why" placeholder="${s.agreed ? 'What changed since the agreement?' : 'Why this destination?'}">${e(l.drafts.why || '')}</textarea></label>
      <div class="row">${s.agreed ? btn('submit-revision', 'Submit proposed change', 'primary') + btn('cancel-revision', 'Keep agreement', 'quiet') : btn('propose', s.expiry ? 'Update proposal as Product' : 'Propose as Product', 'primary')}</div>` : !editable ? optionCards(false) : ''
    const review = !s.agreed && s.expiry ? `<div class="impact"><h3>Engineering review</h3><b>${e(s.expiry)}</b><p>${e(l.reason || 'Keep request details private.')}</p>
      <div class="row">${btn('agree', 'Confirm as Engineering', 'primary')}${btn('reject', 'Reject proposal', 'quiet')}</div></div>` : ''
    const change = l.pending && s.agreed ? `<div class="impact"><h3>Proposed change · not yet agreed</h3><b>${e(l.pending.option)}</b><p>${e(l.pending.reason || 'No reason given.')}</p>
      <p class="muted">The current agreement stays in force until a human confirms impact.</p>
      <table><thead><tr><th>Work</th><th>Impact</th><th>Then</th></tr></thead><tbody>${impacts().map(([w, i, t]) => `<tr><td>${w}</td><td><span class="chip" data-tone="${/Unaffected/.test(i) ? 'green' : /conflict/.test(i) ? 'red' : 'amber'}">${i}</span></td><td>${t}</td></tr>`).join('')}</tbody></table>
      <div class="row">${btn('block', 'Confirm conflict · block NC-44', 'primary')}${btn('reject-change', 'Reject change', 'quiet')}</div></div>` : ''
    return `<p class="status-line"><span class="chip" data-tone="${TONE[status('expiry')]}">${status('expiry')}</span> <b>${e(issue.kind)}</b> · Raised from Brief v${s.published}</p>
      ${head}${review}${change}${form}
      <details ${l.analysis || l.investigating ? 'open' : ''} data-toggle="agent"><summary>Investigate impact with agent</summary>
      <p class="muted">Your agent receives Decision 04, this discussion, NC-42 and NC-44.</p>
      <textarea data-draft="instructions" aria-label="Agent instructions">${e(l.drafts.instructions ?? 'Trace dependencies and recommend a safe fallback.')}</textarea>
      <div class="row">${btn('investigate', l.investigating ? 'Investigating…' : s.connected ? 'Investigate' : 'Connect agent', '', l.investigating ? 'disabled' : '')}</div>
      ${l.analysis ? `<div class="agent"><b>Agent recommendation · simulated</b><p>${l.analysis}</p></div>` : ''}</details>
      ${s.scenario === 'delivery' ? '<p class="muted">PR #251 merged logging only. It does not settle the fallback. Verify the deployed access check from PR #248 before rollout.</p>' : ''}
      <details open><summary>Decision history (${l.history.length})</summary>${l.history.map(h => `<p><b>${e(h.who)}</b> · <span class="muted">${e(h.when)}</span><br>${e(h.text)}${h.why ? `<br><span class="muted">${e(h.why)}</span>` : ''}</p>`).join('')}</details>`
  }
  function issuesPanel() {
    return `<h2 tabindex="-1">Open issues</h2><p class="lead">Each issue shows where it sits and which work it holds up. An unresolved question blocks only the work that needs its answer.</p>
      ${issues().map(i => `<div class="issue ${i.open ? '' : 'closed'}"><div class="top"><span class="chip" data-tone="${!i.open ? 'green' : i.blocks.length ? 'red' : 'amber'}">${i.open ? e(i.kind) : 'Resolved'}</span>
        <button type="button" class="linkish" data-action="open" data-k="${i.node}">${NODES[i.node].title}</button></div><p>${e(i.text)}</p>
        <p class="muted">${i.blocks.length ? 'Blocks NC-' + i.blocks.join(', ') + '. NC-42 and NC-43 continue.' : i.open ? 'Non-blocking. Linked work continues.' : 'NC-44 can proceed.'}</p>
        <div class="row">${btn('trace', 'Show on map', 'quiet', `data-k="${i.node}"`)}${taskLinks(NODES[i.node].task)}</div></div>`).join('')}`
  }

  // ---------- execution proposal ----------
  function plan(branches) {
    const need = new Map()
    const add = (n, origin) => { if (!need.has(n)) need.set(n, new Set()); need.get(n).add(origin); if (PREREQ[n]) add(PREREQ[n], origin) }
    const chosen = branches.map(k => NODES[k].task)
    chosen.forEach(n => add(n, TASK_NODE[n]))
    const depth = n => PREREQ[n] && need.has(PREREQ[n]) ? depth(PREREQ[n]) + 1 : 0
    return [...need].map(([n, origins]) => ({n, origins:[...origins], shared:origins.size > 1, phase:Math.min(2, depth(n))})).sort((a, b) => a.phase - b.phase || a.n - b.n)
  }
  const existing = n => l.committed.includes(n) ? 'Already committed' : s.scenario === 'delivery' && task(n).prs.length ? 'Existing · PR #' + task(n).prs.join(', #') : ''
  function proposalPanel() {
    const sel = l.selected
    const chips = sel.map(k => `<span class="chip" data-tone="green">${NODES[k].title}</span>`).join(' ') || '<span class="muted">No branches selected.</span>'
    const held = !s.agreed ? `<div class="notice red"><b>NC-44 held back</b><p>It waits for the expiry decision. Selected branches can proceed without it.</p>${btn('open', 'Resolve expiry', 'quiet', 'data-k="expiry"')}</div>` : ''
    if (!l.proposal) return `<h2 tabindex="-1">Execution proposal</h2><p class="lead">Your agent checks existing work and dependencies across the selected branches, finds shared prerequisites once and proposes phases.</p>
      <p>${chips}</p>${held}<p class="muted">Select agreed branches on the map with their checkboxes.</p>
      <div class="row">${btn('generate', l.generating ? 'Proposing…' : s.connected ? 'Generate proposal' : 'Connect agent to propose', 'primary', !sel.length || l.generating ? 'disabled' : '')}</div>
      <p class="muted">Generating a proposal never commits work.</p>`
    const rows = plan(l.proposal.branches)
    const stale = sel.join() !== l.proposal.branches.join()
    const prev = l.proposal.previous || []
    const fresh = rows.filter(r => !l.rejected.includes(r.n) && !existing(r.n))
    const target = (l.committedNow || []).includes(42) ? 42 : (l.committedNow || [])[0] || (rows.some(r => r.n === 42) ? 42 : rows[0]?.n || 42)
    return `<h2 tabindex="-1">Execution proposal</h2><p class="muted">Proposed ${e(l.proposal.at)} from ${l.proposal.branches.map(k => NODES[k].title).join(', ')}. Not committed.</p>
      ${stale ? `<div class="notice amber"><b>Selection changed</b><p>Update the proposal. Existing tasks and your edits are kept.</p>${btn('generate', l.generating ? 'Updating…' : 'Update proposal', '', !sel.length || l.generating ? 'disabled' : '')}</div>` : ''}${held}
      ${[0, 1, 2].map(ph => {
        const list = rows.filter(r => r.phase === ph)
        if (!list.length) return ''
        const parallel = list.filter(r => !l.rejected.includes(r.n)).length > 1
        return `<section class="phase"><div class="top"><span class="eyebrow">Phase ${ph + 1} · ${PHASES[ph][0]}</span>${parallel ? '<span class="chip" data-tone="blue">Run in parallel</span>' : ''}</div>
          <p class="muted">Outcome · ${PHASES[ph][1]}</p>${list.map(r => {
            const out = l.rejected.includes(r.n), ex = existing(r.n)
            return `<div class="ptask ${out ? 'out' : ''}"><div class="top"><b>NC-${r.n}</b><span class="tags">${r.shared ? `<span class="shared">Shared prerequisite · ${r.origins.length} branches</span>` : ''}${ex ? `<span>${e(ex)} · reused</span>` : ''}${prev.length && !prev.includes(r.n) ? '<span class="new">New</span>' : ''}${l.edits[r.n] ? '<span>Edited</span>' : ''}</span></div>
              <input data-edit="${r.n}" aria-label="Title for NC-${r.n}" value="${e(l.edits[r.n] ?? task(r.n).title)}" ${out ? 'disabled' : ''}>
              <p class="muted">${PREREQ[r.n] && rows.some(x => x.n === PREREQ[r.n]) ? 'Depends on NC-' + PREREQ[r.n] + ' · dependency, not a blocker. ' : ''}Source · <button type="button" class="linkish" data-action="trace" data-k="${TASK_NODE[r.n]}">${NODES[TASK_NODE[r.n]].title}</button>${r.shared ? ' · needed by ' + r.origins.map(o => NODES[o].title).join(', ') : ''}</p>
              <div class="row">${btn(out ? 'restore' : 'reject-task', out ? 'Restore' : 'Remove', 'quiet', `data-n="${r.n}"`)}</div></div>`
          }).join('')}</section>`
      }).join('')}
      ${l.committedNow ? `<div class="notice green"><b>Committed ${l.committedNow.length} task${l.committedNow.length === 1 ? '' : 's'}</b><p>Each task links back to its plan node.</p>${btn('go-task', 'Open NC-' + target + ' in Task map ' + icon('arrow'), 'primary', `data-n="${target}"`)}</div>`
        : !fresh.length && !stale ? `<div class="notice green"><b>Nothing new to commit</b><p>Every proposed task already exists. The proposal reuses them.</p>${btn('go-task', 'Open NC-' + target + ' in Task map ' + icon('arrow'), '', `data-n="${target}"`)}</div>` : ''}
      <div class="row sticky">${btn('commit', 'Commit ' + fresh.length + ' new task' + (fresh.length === 1 ? '' : 's'), 'primary', stale || !fresh.length ? 'disabled' : '')}${btn('discard', 'Discard proposal', 'quiet')}</div>
      <p class="muted">Edit or remove tasks before committing. Generating never commits work automatically.</p>`
  }

  // ---------- actions ----------
  const refresh = () => { paint(); drawPanel() }
  const actions = {
    expand: k => { l.expanded[k] = !l.expanded[k]; l.focus = k; paint() },
    open: k => show(k),
    full: k => show(k, true),
    trace: k => { l.filter = false; show(k); center(k) },
    close,
    wide: () => { l.full = !l.full; drawPanel() },
    issues: () => { l.filter = !l.filter; mark(); if (l.filter) show('issues'); else if (l.panel === 'issues') close() },
    proposal: () => show('proposal'),
    'zoom-in': () => zoom(1.2), 'zoom-out': () => zoom(1 / 1.2), 'zoom-reset': () => zoom(1 / l.view.z), fit,
    layout: () => { l.undoLayout = {...l.positions}; l.positions = {}; paint(); fit(); ctx.toast('Auto layout applied · Undo restores your arrangement') },
    'undo-layout': () => { l.positions = l.undoLayout || {}; l.undoLayout = null; paint() },
    brief: k => ctx.go('brief', NODES[k].brief === 'expiry' ? 'expiry' : 'v1'),
    source: (_, t) => ctx.preview('workshop', t.dataset.src),
    'preview-task': (_, t) => ctx.preview('tasks', 'NC-' + t.dataset.n),
    'go-task': (_, t) => ctx.go('tasks', 'NC-' + t.dataset.n),
    comment: k => {
      const text = (l.drafts['note:' + k] || '').trim()
      if (!text) return ctx.toast('Write a comment first')
      ;(l.notes[k] ??= []).push(text); l.drafts['note:' + k] = ''; drawPanel()
    },
    reopen: k => {
      const text = (l.drafts['reopen:' + k] || '').trim()
      if (!text) return ctx.toast('Add the new evidence first')
      l.reopen[k] = {sent:text}; l.drafts['reopen:' + k] = ''
      record('You · Product', `Requested reopening ${NODES[k].title}.`, text); refresh()
      ctx.toast('Reopen requested · Other branches keep their agreement')
    },
    withdraw: k => { delete l.reopen[k]; record('You · Product', `Withdrew the reopen request for ${NODES[k].title}.`); refresh() },
    propose: () => {
      l.reason = (l.drafts.why || '').trim() || 'Keep request details private.'
      record('You · Product', 'Proposed: ' + l.choice, l.kind + ' · ' + l.reason)
      ctx.update({expiry:l.choice, agreed:false})
      ctx.toast('Proposal sent to Engineering · NC-44 still blocked')
    },
    agree: () => {
      record('Dev · Engineering', 'Agreed: ' + s.expiry, 'Rejected: ' + OPTIONS.filter(o => o.title !== s.expiry).map(o => o.title).join(', '))
      l.drafts.why = ''
      ctx.update({agreed:true})
      ctx.toast('Expiry agreed · NC-44 can proceed')
    },
    reject: () => { record('Dev · Engineering', 'Rejected proposal: ' + s.expiry, 'Needs a different destination.'); ctx.update({expiry:''}) },
    revise: () => { l.revising = true; l.choice = OPTIONS.find(o => o.title !== s.expiry)?.title || l.choice; drawPanel() },
    'cancel-revision': () => { l.revising = false; l.choice = s.expiry; drawPanel() },
    'submit-revision': () => {
      if (l.choice === s.expiry) return ctx.toast('Choose a different destination to propose a change')
      l.pending = {option:l.choice, reason:(l.drafts.why || '').trim()}
      l.revising = false; l.drafts.why = ''
      record('You · Product', 'Proposed change: ' + l.pending.option, l.pending.reason)
      refresh(); ctx.toast('Change proposed · Current agreement stays in force')
    },
    block: () => {
      const p = l.pending
      l.pending = null; l.reason = p.reason
      record('You · Engineering', 'Confirmed conflict. Reopened expiry and blocked NC-44 only.', p.reason)
      ctx.update({agreed:false, expiry:p.option})
      ctx.toast('NC-44 blocked · Other branches keep their agreement')
    },
    'reject-change': () => { record('Dev · Engineering', 'Rejected proposed change: ' + l.pending.option); l.pending = null; l.choice = s.expiry; refresh() },
    investigate: () => {
      const j = ctx.job('Trace impact of the expired-link fallback')
      if (!j) return
      l.investigating = true; drawPanel()
      later(() => {
        l.investigating = false
        l.analysis = 'Prefer a generic message. Only NC-44 depends on this answer. NC-42 and NC-43 stay unaffected. Retest expiry without exposing request data' + (s.scenario === 'delivery' ? ', and verify PR #248 in production before rollout.' : '.')
        j.finish()
        if (!signal.aborted) drawPanel()
      }, 1400)
    },
    generate: () => {
      const j = ctx.job('Propose tasks from ' + l.selected.length + ' plan branches')
      if (!j) return
      const branches = [...l.selected]
      l.generating = true; drawPanel()
      later(() => {
        l.generating = false
        l.proposal = {branches, at:'Today ' + now(), previous:l.proposal ? plan(l.proposal.branches).map(r => r.n) : []}
        l.committedNow = null
        j.finish()
        if (!signal.aborted) drawPanel()
      }, 1100)
    },
    'reject-task': (_, t) => { l.rejected.push(+t.dataset.n); drawPanel() },
    restore: (_, t) => { l.rejected = l.rejected.filter(n => n !== +t.dataset.n); drawPanel() },
    commit: () => {
      const ids = plan(l.proposal.branches).map(r => r.n).filter(n => !l.rejected.includes(n) && !existing(n))
      l.committed.push(...ids); l.committedNow = ids
      if (ids.some(n => l.edits[n])) ctx.update({tasks:s.tasks.map(t => { const n = +t.id.slice(3); return ids.includes(n) && l.edits[n] ? {...t, title:l.edits[n]} : t })})
      record('You', 'Committed ' + ids.map(n => 'NC-' + n).join(', ') + ' to the Task map.', 'From ' + l.proposal.branches.map(k => NODES[k].title).join(', '))
      drawPanel(); ctx.toast('Committed ' + ids.length + ' tasks')
    },
    discard: () => { l.proposal = null; l.committedNow = null; drawPanel() }
  }
  root.addEventListener('click', ev => {
    const t = ev.target.closest('[data-action]')
    if (!t || !root.contains(t) || t.disabled) return
    actions[t.dataset.action]?.(t.dataset.k, t)
  }, {signal})
  root.addEventListener('input', ev => {
    const t = ev.target
    if (t.dataset.draft) l.drafts[t.dataset.draft] = t.value
    else if (t.dataset.edit) { const n = +t.dataset.edit; if (t.value.trim() && t.value !== task(n).title) l.edits[n] = t.value; else delete l.edits[n] }
  }, {signal})
  root.addEventListener('change', ev => {
    const t = ev.target
    if (t.dataset.pick) {
      const k = t.dataset.pick
      l.selected = t.checked ? [...new Set([...l.selected, k])] : l.selected.filter(x => x !== k)
      mark(); if (l.panel === 'proposal') drawPanel()
    } else if (t.dataset.option) { l.choice = OPTIONS[+t.dataset.option].title; panel.querySelectorAll('.option').forEach((o, i) => o.classList.toggle('chosen', i === +t.dataset.option)) }
    else if (t.dataset.field === 'kind') { l.kind = t.value; paint() }
  }, {signal})
  root.addEventListener('toggle', ev => {
    const key = ev.target.dataset?.toggle
    if (key?.startsWith('reopen:')) (l.reopen[key.slice(7)] ??= {}).open = ev.target.open
  }, {signal, capture:true})
  root.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && l.panel && !document.querySelector('dialog[open]')) { ev.preventDefault(); close() }
  }, {signal})
  window.addEventListener('uxchange', ev => {
    const d = ev.detail || {}
    if ('expiry' in d || 'agreed' in d || 'tasks' in d) { l.choice = s.expiry || l.choice; refresh() }
  }, {signal})

  paint()
  drawPanel()
  if (l.view) transform(); else fit()
  if (routeChanged && NODES[l.panel]) requestAnimationFrame(() => !signal.aborted && center(l.panel))
}
