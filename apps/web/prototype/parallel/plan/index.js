// UX-04 · Plan map for the Planning pipeline Epic (Agent Board dogfooding itself, see ../CASE.md).
// State that should survive navigation lives in ctx.local; shared values change only through ctx.update.
// Shared state: UNIT_KEY holds the chosen U12 counting unit, `agreed` means Engineering confirmed it.

const W = 280
const PENDING = 'pending'
const NODES = {
  plan: {x:40,y:470,kind:'Epic',title:'Planning pipeline',text:'For you: find and act on every pending item.',
    why:'Shared direction is agreed by Product and Engineering. Each capability reaches agreement on its own, so work can start while U12 stays open.',
    counts:[3,3,1],pic:'ab-epic-board',brief:'v1',src:['roadmap','board','finding']},
  direction: {x:380,y:20,kind:'Product direction',title:'Find and act without help',parent:'plan',
    text:'A teammate who opens the Epic finds and acts on every item that needs them without help.',
    why:'Success: on the 15-action fixture every action is reachable from For you, and a plan approval is never hidden behind questions. Out of scope: notifications outside the board, read and unread state, role-based permissions (M3 / U1) and blocking-only filtering (M2 T2.1).',
    counts:[0,1,1],pic:'ab-epic-board',brief:'v1',src:['roadmap']},
  C1: {x:380,y:250,kind:'Capability · C1',title:'See everything that needs you',parent:'plan',tasks:[1,2],
    text:'For you lists every action: Plan review, Questions by task, Task reviews, Suggested dependencies and Changes to your work.',
    why:'needsYou stops at three items, so a fourth or fifth item, such as a pending plan approval, was invisible. In the walkthrough rehearsal Engineering saw 3 of 15 grouped actions.',
    counts:[2,2,1],pic:PENDING,brief:'v1',src:['finding','board']},
  C2: {x:380,y:500,kind:'Capability · C2',title:'Act on an item where it lives',parent:'plan',tasks:[3,5],
    text:'Each row opens its object. “Approve the plan” opens the brief at Approvals.',
    why:'A badge click used to jump to the first item. Suggested links can be confirmed or rejected inside the list, and a missing approver can be invited from it.',
    counts:[1,1,1],pic:'ab-task-board',brief:'v1',src:['roadmap']},
  C3: {x:380,y:750,kind:'Capability · C3',title:'Trust the number',parent:'plan',tasks:[4,6],
    text:'The badge equals the list total in the unit we agree on.',
    why:'The badge showed the capped length, so it could never exceed 3. OR-4 needs the U12 answer. OR-6 checks that a second role sees only its actions.',
    counts:[1,2,1],pic:'ab-epic-board',brief:'count',src:['finding','board']},
  shared: {x:380,y:1000,kind:'Shared consideration',title:'Applies to every task',parent:'plan',
    text:'Older boards load unchanged. Approval permissions are unchanged. Keyboard and phone both work.',
    why:'Derive everything from needs-you.ts; do not add a second query. The pilot runs with a trusted team until M3 (U7; U1 is open; docs/audit/authorization.md recommends option (a)).',
    counts:[0,1,1],pic:'ab-approved',brief:'v1',src:['roadmap']},
  D07: {x:720,y:150,kind:'Decision D07',title:'One rule derives the list and the preview',parent:'C1',shapes:[1],
    text:'needsYou returns every item, and the landing preview shows its first three.',
    why:'One derivation in needs-you.ts serves both the list and the preview, so they cannot disagree.',
    counts:[1,1,1],pic:'ab-epic-board',brief:'v1',src:['finding'],
    dec:{chosen:'needsYou returns every item, and the landing preview shows its first three.',by:'Theo · Engineering, You · Product',
      rejected:[['A separate inbox query','The rules drift apart.'],['Raise the cap to 10','It still hides items.']]}},
  D09: {x:720,y:370,kind:'Decision D09',title:'The badge opens the full list',parent:'C1',shapes:[2],
    text:'The badge click opens the grouped For-you dialog.',
    why:'A badge that jumps to one item hides everything else that needs you.',
    counts:[1,1,1],pic:PENDING,brief:'v1',src:['board'],
    dec:{chosen:'The badge click opens the grouped For-you dialog.',by:'Ines · Design, Kai · Engineering',
      rejected:[['Jump to the first item','The v2.6.0 behaviour. It hides every other item.']]}},
  D08: {x:720,y:580,kind:'Decision D08',title:'Reading an item leaves it outstanding',parent:'C2',shapes:[3],
    text:'An item stays in For you until it is acted on.',
    why:'Opening an item is not acting on it. Read and unread state is out of scope for this increment.',
    counts:[1,1,1],pic:PENDING,brief:'v1',src:['roadmap'],
    dec:{chosen:'An item stays in For you until it is acted on.',by:'You · Product',
      rejected:[['Clear an item when it is opened (“mark as read”)','An opened item would vanish before anyone acted on it.']]}},
  count: {x:720,y:800,kind:'Open question · U12',title:'What does the For-you badge count?',parent:'C3',blocks:[4],
    text:'The grouped list shows rows, while the success criterion says actions.',
    why:'If the unit is not decided, the badge and the list disagree. Only OR-4 needs the answer. OR-1, OR-2, OR-3 and OR-5 continue.',
    counts:[1,2,1],pic:'ab-epic-board',brief:'count',src:['finding','board']}
}
const KEYS = Object.keys(NODES)
const WORLD = {width:1040,height:1220}
const ALIAS = {D04:'D07', U12:'count'}
const UNIT_KEY = 'expiry' // shared state key name is fixed by sample.js and the shell (CASE.md §12)
const TASK_NODE = {1:'C1',2:'C1',3:'C2',5:'C2',4:'C3',6:'C3'}
const OPTIONS = [
  {title:'Each action once',body:'A task with three open questions adds 3.',
    trade:'Matches the success criterion. The badge can exceed the number of rows.',effort:'Feasible now',pic:PENDING,rec:true},
  {title:'Each row once',body:'This matches the current grouping, so a task with three questions adds 1.',
    trade:'Simple, but the badge undercounts actions and disagrees with the success criterion.',effort:'Feasible now',pic:PENDING},
  {title:'Blocking actions only',body:'Counts only actions that block other work.',
    trade:'Depends on M2 T2.1 (blocking status), which does not exist yet.',effort:'Needs M2 T2.1',pic:PENDING}
]
const KINDS = ['Question','Assumption','Contradiction','Risk','Blocker']
const PHASE_INDEX = {P1:0, P2:1, P3:2}
const FALLBACK_PHASES = [{id:'P1',title:'One complete list',result:'Every action that needs the viewer is reachable from For you.'},
  {id:'P2',title:'Act where it lives',result:'Each item opens its object, and a missing approver can be invited.'},
  {id:'P3',title:'A number you can trust',result:'The badge shows the agreed unit for each role.'}]
const SOURCE_LABEL = {roadmap:'Roadmap', board:'Board capture', finding:'Agent finding'}
const WAITING = 'Decided by You · waiting on Theo' // the one name for U12 between You deciding and Theo confirming
const TONE = {Agreed:'green',Partial:'blue',Open:'red',[WAITING]:'amber','Change proposed':'amber','Reopen requested':'amber'}

export function mount(root, ctx) {
  const {local:l, state:s, esc:e, icon, signal} = ctx
  const $ = q => root.querySelector(q)
  const btn = (action, label, cls = '', attrs = '') => `<button type="button" class="btn ${cls}" data-action="${action}" ${attrs}>${label}</button>`
  const oid = n => 'OR-' + n
  const unit = () => s[UNIT_KEY] || ''
  const task = n => s.tasks.find(t => t.id === oid(n)) || {id:oid(n), title:'Task', owner:'', prs:[], after:[], phase:'P1', status:''}
  const after = n => (task(n).after || []).map(id => +String(id).replace('OR-', '')).concat(n === 6 && l.link === 'confirmed' ? [5] : [])
  const phases = s.phases || FALLBACK_PHASES
  const delivery = s.scenario === 'delivery'
  const pic = (key, caption = '') => key === PENDING
    ? `<div class="pending" role="img" aria-label="Capture pending">Capture pending · run the v2-team e2e</div>`
    : `<img src="${ctx.capture(key)}" alt="${e(caption || 'Agent Board screen')}" loading="lazy"><small class="cap">Agent Board screen · demo data · captured 15 Dec (f8a6fdc)</small>`
  const timers = new Set()
  const later = (fn, ms) => { const rec = {fn}; rec.id = setTimeout(() => { timers.delete(rec); fn() }, ms); timers.add(rec) }
  signal.addEventListener('abort', () => { for (const rec of timers) { clearTimeout(rec.id); rec.fn() } timers.clear() }, {once:true})

  if (!s.published) {
    root.innerHTML = `<section class="start"><div class="eyebrow">Agent Board · Planning pipeline</div><h1>Plan map</h1>
      <p>Publish a Brief to bring requirements, decisions and open questions into the map.</p>
      ${btn('start', s.briefVersion ? 'Review Brief v' + s.briefVersion : 'Start in Workshop', 'primary')}</section>`
    $('button').addEventListener('click', () => s.briefVersion ? ctx.go('brief', 'draft') : ctx.go('workshop'), {signal})
    return
  }

  l.positions ??= {}
  l.selected ??= ['C1', 'C2']
  l.expanded ??= {}
  l.notes ??= {}
  l.drafts ??= {}
  l.reopen ??= {}
  l.edits ??= {}
  l.rejected ??= []
  l.committed ??= []
  l.kind ??= 'Question'
  l.link ??= ''
  l.choice ??= unit() || ''
  l.history ??= [
    {who:'Theo · Engineering', when:'18 Dec', text:'D07 agreed: one rule derives the list and the preview.', why:'Rejected: a separate inbox query; raising the cap to 10.'},
    {who:'Ines · Design', when:'18 Dec', text:'D09 agreed: the badge opens the full list.', why:'Kai · Engineering confirmed.'},
    {who:'You · Product', when:'18 Dec', text:'D08 agreed: reading an item leaves it outstanding.', why:'Read and unread state is out of scope.'}]
  const hasDraft = () => (s.briefVersion || 0) > (s.published || 0)
  const briefLabel = () => 'Brief v' + s.published + ' published' + (hasDraft() ? ' · v' + s.briefVersion + ' draft' : '')
  const routeKey = ALIAS[ctx.id] || ctx.id
  const routeChanged = l.route !== ctx.id
  if (routeChanged) {
    l.route = ctx.id
    l.panel = NODES[routeKey] ? routeKey : l.panel || ''
    l.full = false
    if (NODES[l.panel]) l.focus = l.panel
  }

  root.innerHTML = `<div class="planner">
    <header class="hd"><div><div class="eyebrow" data-brief-label>Agent Board · Planning pipeline · ${briefLabel()}</div><h1>Plan map</h1>
      <p class="muted sub">${e(s.epic?.increment || 'For you: find and act on every pending item')}</p></div>
      <div class="hd-actions">${btn('needs', '', 'primary needs-btn', 'hidden')}${btn('issues', '', '', 'aria-pressed="false"')}${btn('proposal', '', 'primary')}</div></header>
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
    if (k === 'count') {
      if (l.pending && s.agreed) return 'Change proposed'
      return s.agreed ? 'Agreed' : unit() ? WAITING : 'Open'
    }
    return l.reopen[k]?.sent ? 'Reopen requested' : 'Agreed'
  }
  const agreedCount = k => desc(k).filter(c => own(c) === 'Agreed').length
  const status = k => desc(k).length && agreedCount(k) < desc(k).length && own(k) === 'Agreed' ? 'Partial' : own(k)
  const selectable = k => !!NODES[k].tasks && own(k) !== 'Open' && own(k) !== WAITING
  const held = n => n === 4 && !s.agreed
  const issues = () => [
    {node:'count', kind:l.kind, text:'What does the For-you badge count? Each action, each row, or blocking actions only.', blocks:s.agreed ? [] : [4], open:!s.agreed},
    {node:'shared', kind:'Assumption', text:'The pilot runs with a trusted team until M3 (U7; U1 is still open).', blocks:[], open:true},
    {node:'direction', kind:'Assumption', text:'Whether teammates act without help is not yet measured. Reachability is checked on a fixture only.', blocks:[], open:true},
    ...(delivery ? [{node:'C3', kind:'Risk', text:'The OR-6 second-role suite has no recorded run.', blocks:[], open:true}] : [])
  ]
  const openIssues = () => issues().filter(i => i.open)
  const now = () => s.dates?.now || '19 Dec 10:42' // shared timeline string from sample.js (CASE.md §10)
  const record = (who, text, why = '') => l.history.unshift({who, when:now(), text, why})
  const agreedText = () => 'Agreed: ' + e(unit()) + ' (You + Theo)'
  const kindOf = k => k === 'count' && (s.agreed || unit()) ? 'Decision · U12' : NODES[k].kind
  const offline = () => !s.connected
  const viewer = () => s.viewer || 'You'
  // Who must act on an item next ('' when nobody). Only U12 waits on a person.
  const actor = k => k !== 'count' ? '' : l.pending && s.agreed ? 'Theo' : s.agreed ? (l.revising ? 'You' : '') : unit() ? 'Theo' : 'You'
  const needsMe = k => actor(k) === viewer()
  const NEXT_STEP = {You:'Decide', Theo:'Confirm'}
  const needsLabel = k => (l.pending && s.agreed ? 'Review change to ' : l.revising ? 'Submit change to ' : NEXT_STEP[actor(k)] + ' ') + (k === 'count' ? 'U12' : NODES[k].title)
  const order = () => [...KEYS].sort((a, b) => needsMe(b) - needsMe(a))
  const OFFLINE_TITLE = 'title="Connect your agent to use this"'
  const offlineNote = () => `<div class="ux-offline">${icon('agent')}<span><b>Agent offline · manual work available</b> Agent actions need a connected agent.</span>${btn('connect', 'Connect agent', 'primary')}</div>`
  const taskList = ns => ns.map(oid).join(', ')

  // ---------- cards ----------
  function cardHTML(k) {
    const n = NODES[k], st = status(k), d = desc(k)
    const nodeIssues = openIssues().filter(i => i.node === k), treeOpen = openIssues().filter(i => i.node === k || d.includes(i.node)).length
    const [dec, src, cap] = n.counts
    const text = k === 'count' && unit() ? (s.agreed ? agreedText() : 'Unit: ' + e(unit()) + '. Theo confirms next.') : n.text
    const meta = [dec && dec + ' decision' + (dec === 1 ? '' : 's'), treeOpen && treeOpen + ' open', src + ' source' + (src === 1 ? '' : 's'), cap && cap + ' capture'].filter(Boolean).join(' · ')
    const flag = (k === 'count' && l.pending && s.agreed ? '<p class="flag amber">Proposed change · OR-4 continues while impact is reviewed</p>'
      : nodeIssues.map(i => `<p class="flag ${i.blocks.length ? 'red' : 'amber'}"><b>${e(i.kind)}</b> · ${i.blocks.length ? 'Blocks ' + taskList(i.blocks) : 'Non-blocking'}</p>`).join(''))
      + (k === 'C3' && !s.agreed ? '<p class="flag amber"><b>U12 open</b> · OR-4 blocked; OR-6 waits on OR-3 and OR-4</p>' : '')
      + (k === 'C2' && !l.link ? '<p class="flag amber"><b>Suggested link</b> · OR-5 before OR-6, unconfirmed</p>' : '')
    let foot
    if (n.tasks) foot = selectable(k)
      ? `<label class="pick"><input type="checkbox" data-pick="${k}"> Select ${taskList(n.tasks)}</label>`
      : `<span class="blocked">${icon('close')} ${taskList(n.tasks)} on hold</span>`
    else if (n.blocks) foot = s.agreed ? `<span class="ok">${icon('check')} ${taskList(n.blocks)} unblocked</span>` : `<span class="blocked">${icon('close')} ${taskList(n.blocks)} blocked</span>`
    else if (n.shapes) foot = `<span class="muted">Shapes ${taskList(n.shapes)}</span>`
    else foot = d.length ? `<span class="muted">${agreedCount(k)} of ${d.length} branches agreed</span>` : '<span class="muted">Applies to every task</span>'
    const more = l.expanded[k] ? `<div class="more">${pic(n.pic, n.title)}
      <p>${n.why}</p>${d.length ? `<p class="muted">${d.map(c => NODES[c].title + ' · ' + status(c)).join('<br>')}</p>` : ''}
      <div class="row">${btn('open', 'Details', '', `data-k="${k}"`)}${btn('full', 'Full width ' + icon('expand'), 'quiet', `data-k="${k}"`)}</div></div>` : ''
    const needs = needsMe(k) ? `<p class="needs">${icon('right')} Needs you · ${needsLabel(k)}</p>` : actor(k) ? `<p class="waits">Waiting on ${actor(k)}</p>` : ''
    return `${needs}<div class="top"><span class="eyebrow">${kindOf(k)}</span><span class="chip" data-tone="${TONE[st] || 'blue'}">${st}${st === 'Partial' ? ' · ' + agreedCount(k) + '/' + d.length : ''}</span></div>
      <button type="button" class="title" data-action="open" data-k="${k}" title="Open details">${n.title}</button>
      <p class="text">${text}</p><p class="meta">${meta}</p>${flag}${more}
      <div class="foot">${foot}<span class="foot-actions">${btn('expand', l.expanded[k] ? 'Less' : 'More', 'quiet', `data-k="${k}" aria-expanded="${!!l.expanded[k]}" aria-label="${l.expanded[k] ? 'Show less' : 'Show more'} on ${e(n.title)}"`)}${btn('open', 'Details ' + icon('right'), 'quiet', `data-k="${k}" aria-label="Details for ${e(n.title)}"`)}</span></div>`
  }
  function paint() { keepFocus(world, paintCards) }
  function paintCards() {
    for (const k of order()) {
      const el = card(k)
      el.dataset.status = status(k)
      el.classList.toggle('needs-me', needsMe(k))
      el.innerHTML = cardHTML(k)
      world.append(el) // DOM (and Tab) order: items that need the viewer first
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
      el.classList.toggle('dim', !!l.filter && !issueNodes.includes(k) && !(k === 'C3' && !s.agreed))
      const input = el.querySelector('[data-pick]')
      if (input) input.checked = l.selected.includes(k)
    }
    const issuesBtn = $('[data-action=issues]')
    issuesBtn.innerHTML = `${l.filter ? 'Show all' : 'Open issues'} <b class="count">${openIssues().length}</b>`
    issuesBtn.setAttribute('aria-pressed', String(!!l.filter))
    const prop = $('[data-action=proposal]'), need = order().find(needsMe), nb = $('[data-action=needs]')
    prop.textContent = `Propose tasks (${l.selected.length})`
    prop.classList.toggle('primary', !need)
    nb.hidden = !need
    if (need) { nb.dataset.k = need; nb.innerHTML = `Needs you · ${needsLabel(need)} ${icon('arrow')}` }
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
      const risky = k === 'count' && (!s.agreed || l.pending)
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
    const z = Math.max(.8, Math.min(1.1, (W2 - 40) / w, (H2 - 90) / h))
    l.view = {x:Math.max(20, (W2 - w * z) / 2) - x * z, y:Math.max(20, (H2 - 56 - h * z) / 2) - y * z, z}
    // When the whole map does not fit, slide it so the items needing the viewer are in view
    for (const k of KEYS.filter(needsMe)) reveal(k, false)
    transform()
  }
  // Pan (no zoom change) so card k is fully inside the stage, clear of the bottom toolbar
  function reveal(k, apply = true) {
    if (!l.view || !stage.clientWidth) return
    const {z} = l.view, [x, y] = pos(k), w = W * z, h = (card(k).offsetHeight || 150) * z
    const pad = 16, bottom = stage.clientHeight - ($('.tools')?.offsetHeight || 40) - 28
    let sx = l.view.x + x * z, sy = l.view.y + y * z
    if (sx + w > stage.clientWidth - pad) l.view.x -= sx + w - (stage.clientWidth - pad)
    if (sy + h > bottom) l.view.y -= sy + h - bottom
    sx = l.view.x + x * z; sy = l.view.y + y * z
    if (sx < pad) l.view.x += pad - sx
    if (sy < pad) l.view.y += pad - sy
    if (apply) transform()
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
  const unscroll = () => { if (stage.scrollTop || stage.scrollLeft) { stage.scrollTop = 0; stage.scrollLeft = 0 } }
  stage.addEventListener('scroll', unscroll, {signal})
  stage.addEventListener('focusin', ev => {
    unscroll()
    const el = ev.target.closest('[data-node]')
    if (el) reveal(el.dataset.node)
  }, {signal})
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
  // Brief section route (brief/index.js): <draft|vN>/<section>; 'count' also selects U12 in §8
  function briefRoute(k) { return NODES[k].brief === 'count' ? 'count' : (hasDraft() ? 'draft' : 'v' + s.published) + '/criteria' }
  const body = () => panel.querySelector('.body')
  let opener = null
  function show(k, full = false) {
    const a = document.activeElement
    if (a && root.contains(a) && !panel.contains(a)) opener = {el:a, key:focusKey(a)}
    l.panel = k
    l.full = full
    if (NODES[k]) l.focus = k
    mark(); lines(); drawPanel()
    body().scrollTop = 0
    panel.querySelector('h2')?.focus({preventScroll:true})
    syncHash()
  }
  function close() {
    const k = l.panel
    l.panel = ''; l.full = false; drawPanel(); syncHash()
    // Back to the control that opened the panel; if it is gone or hidden now, the item's card title
    const usable = el => el && el.isConnected && !el.disabled && !el.closest('[hidden]') && el.getClientRects().length
    const back = [opener?.el, opener?.key && root.querySelector(opener.key), NODES[k] && card(k).querySelector('.title')].find(usable)
    opener = null
    ;(back || stage).focus({preventScroll:true})
  }
  // Keep the address on the selected item without adding history entries (Back still leaves the Plan map)
  function syncHash() {
    const k = NODES[l.panel] ? l.panel : ''
    const h = '#plan' + (k ? '/' + k : '')
    if (signal.aborted || location.hash === h) return
    history.replaceState(history.state, '', h)
    l.route = k
  }
  // Re-rendering replaces controls; put focus back on the same control, or on the panel heading
  const focusKey = el => ['action', 'k', 'n', 'src', 'option', 'draft', 'field', 'pick', 'edit'].map(a => el.dataset?.[a] != null ? `[data-${a}="${String(el.dataset[a]).replace(/["\\]/g, '\\$&')}"]` : '').join('')
  function keepFocus(scope, fn) {
    const a = document.activeElement
    const had = a && a !== document.body && scope.contains(a)
    const key = had ? focusKey(a) : ''
    fn()
    if (!had || signal.aborted || scope.contains(document.activeElement)) return
    const back = key && scope.querySelector(key)
    if (back) back.focus({preventScroll:true})
    else (scope.querySelector('h2') || stage).focus({preventScroll:true})
  }
  function drawPanel() {
    const k = l.panel, keep = body()?.scrollTop || 0
    const act = document.activeElement, wasIn = !!act && panel.contains(act), wasKey = wasIn ? focusKey(act) : ''
    panel.hidden = !k
    planner.classList.toggle('has-panel', !!k)
    planner.classList.toggle('wide', !!k && !!l.full)
    if (!k) { panel.innerHTML = ''; return }
    const label = NODES[k] ? kindOf(k) : k === 'issues' ? 'Risks & uncertainties' : 'Execution proposal'
    panel.innerHTML = `<div class="bar"><span class="eyebrow">${label}</span><div>
      ${btn('wide', icon('expand'), 'quiet', `aria-label="${l.full ? 'Exit full width' : 'Full width'}" title="${l.full ? 'Exit full width' : 'Full width'}"`)}${btn('close', icon('close'), 'quiet', 'aria-label="Close details"')}</div></div>
      <div class="body">${NODES[k] ? details(k) : k === 'issues' ? issuesPanel() : proposalPanel()}</div>`
    if (body()) body().scrollTop = keep
    if (!l.focusNext && wasIn && !panel.contains(document.activeElement)) {
      const back = wasKey && panel.querySelector(wasKey)
      ;(back || panel.querySelector('h2'))?.focus({preventScroll:true})
    }
    if (l.focusNext) {
      const b = panel.querySelector(`[data-action="${l.focusNext}"]`)
      l.focusNext = ''
      if (b) { b.scrollIntoView?.({block:'nearest'}); b.focus({preventScroll:true}) }
    }
  }
  const taskLinks = n => `${btn('preview-task', oid(n) + ' ' + icon('expand'), 'quiet', `data-n="${n}" title="Preview ${e(task(n).title)}"`)}${btn('go-task', 'Open ' + oid(n) + ' in Task map ' + icon('arrow'), 'quiet', `data-n="${n}"`)}`
  const taskRows = ns => `<ul class="branches">${ns.map(n => `<li><span><b>${oid(n)}</b> · ${e(task(n).title)} <span class="muted">· ${e(task(n).owner)}</span></span>
    ${held(n) ? '<span class="chip" data-tone="red">Blocked by U12</span>' : task(n).status ? `<span class="chip" data-tone="blue">${e(task(n).status)}</span>` : ''}</li>`).join('')}</ul>
    <div class="links">${ns.map(n => btn('go-task', 'Open ' + oid(n) + ' ' + icon('arrow'), 'quiet', `data-n="${n}"`)).join('')}</div>`
  function details(k) {
    const n = NODES[k], d = desc(k)
    const body = k === 'count' ? countReview() : n.dec ? decisionPanel(k) : `<p class="status-line"><span class="chip" data-tone="${TONE[status(k)] || 'blue'}">${status(k)}</span> Product and Engineering</p>`
    const linked = n.tasks || n.shapes || n.blocks
    return `<h2 tabindex="-1">${n.title}</h2><p class="lead">${n.text}</p>
      <div class="links">${btn('brief', icon('brief') + (hasDraft() ? ' Brief v' + s.briefVersion + ' draft' : ' Brief v' + s.published) + ' · ' + (n.brief === 'count' ? '§8 Open questions' : '§6 Success criteria'), 'quiet', `data-k="${k}"`)}${linked && linked.length === 1 ? taskLinks(linked[0]) : ''}</div>
      ${body}
      ${n.tasks ? `<h3>Tasks</h3>${taskRows(n.tasks)}` : ''}
      ${k === 'C2' ? suggestedLink() : ''}
      ${d.length ? `<h3>Branches</h3><ul class="branches">${d.map(c => `<li><button type="button" class="linkish" data-action="open" data-k="${c}">${NODES[c].title}</button><span class="chip" data-tone="${TONE[status(c)] || 'blue'}">${status(c)}</span></li>`).join('')}</ul>
        <p class="muted">Agreement on one branch does not wait for the others. Tasks still need their own readiness checks.</p>` : ''}
      <h3>Rationale</h3><p>${n.why}</p>
      <h3>Evidence</h3><figure>${pic(n.pic, n.title)}</figure>
      <div class="links">${n.src.map(id => btn('source', 'Preview ' + SOURCE_LABEL[id].toLowerCase() + ' ' + icon('expand'), 'quiet', `data-src="${id}"`)).join('')}</div>
      ${!['count', 'plan'].includes(k) ? reopenBlock(k) : ''}
      <h3>Discussion</h3>${k === 'count' ? '<p><b>Theo · Engineering</b> · Does a task with three questions add one or three to your badge?</p>' : '<p><b>Theo · Engineering</b> · Derive everything from needs-you.ts; do not add a second query.</p>'}
      ${(l.notes[k] || []).map(t => `<p><b>You</b> · ${e(t)}</p>`).join('')}
      <textarea data-draft="note:${k}" aria-label="Discussion comment" placeholder="Add a comment">${e(l.drafts['note:' + k] || '')}</textarea>
      <div class="row">${btn('comment', 'Post comment', '', `data-k="${k}"`)}</div>`
  }
  function suggestedLink() {
    if (l.link === 'confirmed') return `<div class="notice green"><b>Dependency confirmed · OR-5 before OR-6</b><p>A second-role check includes the invite flow.</p>${btn('link-undo', 'Undo', 'quiet')}</div>`
    if (l.link === 'rejected') return `<div class="notice"><b>Suggested link rejected · OR-5 before OR-6</b><p class="muted">OR-6 keeps its existing dependencies.</p>${btn('link-undo', 'Undo', 'quiet')}</div>`
    return `<div class="notice amber"><b>Suggested dependency · unconfirmed</b><p>OR-5 before OR-6. Theo’s agent: a second-role check should include the invite flow.</p>
      <div class="row">${btn('link-confirm', 'Confirm link', 'primary')}${btn('link-reject', 'Reject', 'quiet')}</div></div>`
  }
  function reopenBlock(k) {
    const r = l.reopen[k] || {}
    if (r.sent) return `<div class="notice amber"><b>Reopen requested · work continues during review</b><p>${e(r.sent)}</p>${btn('withdraw', 'Withdraw request', 'quiet', `data-k="${k}"`)}</div>`
    return `<details class="reopen" ${r.open ? 'open' : ''} data-toggle="reopen:${k}"><summary>Reopen with new evidence</summary>
      <p class="muted">Only this branch reopens. Unrelated agreement stays in place.</p>
      <textarea data-draft="reopen:${k}" aria-label="New evidence" placeholder="What changed?">${e(l.drafts['reopen:' + k] || '')}</textarea>
      ${btn('reopen', 'Request reopen', '', `data-k="${k}"`)}</details>`
  }
  function decisionPanel(k) {
    const {dec} = NODES[k]
    const rejected = k === 'D08' && delivery ? [[dec.rejected[0][0], 'Tried in #300 and reverted by #310.']] : dec.rejected
    return `<div class="notice green"><b>Selected direction · ${dec.by}</b><p>${dec.chosen}</p></div>
      <details><summary>Rejected alternatives (${rejected.length})</summary>${rejected.map(([t, w]) => `<div class="rejected"><b>${t}</b><p class="muted">${w}</p></div>`).join('')}</details>
      ${k === 'D07' ? '<p class="muted">Code fact (agent finding): needs-you.ts:58 sets max ?? 3 and line 136 slices to it.</p>' : ''}`
  }
  function optionCards(editable) {
    return `<div class="options">${OPTIONS.map((o, i) => `<label class="option ${l.choice === o.title ? 'chosen' : ''}">
      ${editable ? `<input type="radio" name="count-option" data-option="${i}" aria-labelledby="pl-opt${i}-t" aria-describedby="pl-opt${i}-d pl-opt${i}-p" ${l.choice === o.title ? 'checked' : ''}>` : ''}
      <span${editable ? ` id="pl-opt${i}-p"` : ''}>${pic(o.pic)}</span><b${editable ? ` id="pl-opt${i}-t"` : ''}>${o.title}</b><span${editable ? ` id="pl-opt${i}-d"` : ''}>${o.body}</span>
      <span class="muted">${o.trade}</span><span class="tags"><span>${o.effort}</span>${o.rec ? '<span class="rec">Recommended by agent</span>' : ''}${unit() === o.title ? `<span>${s.agreed ? 'Agreed' : 'Decided by You'}</span>` : ''}</span></label>`).join('')}</div>`
  }
  function impacts() {
    return [['OR-1 · Derive the full action list once', 'Unaffected', 'Continue normally. The list is the same in every unit.'],
      ['OR-2 · Open For you as a complete list', 'Unaffected', 'Continue normally.'],
      ['OR-6 · Second role sees only its actions', 'Potentially affected', 'Warning shown. Work continues during investigation.'],
      ['OR-4 · Badge counts the agreed unit', 'Confirmed conflict?', 'Block only after a person confirms the conflict.'],
      ...(delivery ? [['#311 · OR-4 count fixture', 'Already merged', 'In v2.7.1-rc.1. Investigate whether corrective work is needed.'],
        ['#304 · For you opens the complete grouped list', 'Already deployed', 'In production v2.7.0. Flag for verification that badge and list totals agree.']] : [])]
  }
  function countFooter() {
    const v = viewer(), you = v === 'You', theo = v === 'Theo'
    const reason = t => `<span class="ux-reason">${t}</span>`
    // Engineering step: Theo acts; You get a clearly labelled prototype shortcut; others see why they can't
    const eng = (a, theoLabel, youLabel, r, rTheo, rYou) => theo ? btn(a, theoLabel, 'primary') + btn(r, rTheo, 'quiet')
      : you ? btn(a, youLabel, 'primary') + btn(r, rYou, 'quiet') + '<span class="shortcut">Prototype shortcut · acts as Theo</span>'
      : btn(a, theoLabel, 'primary', 'disabled title="Only Theo (Engineering) confirms"') + reason('Only Theo (Engineering) confirms')
    const product = (html, label) => you ? html : btn('noop', label, 'primary', 'disabled title="Only You (Product) decide U12"') + reason('Only You (Product) decide U12')
    let next, row
    if (l.pending && s.agreed) {
      next = 'Next · Theo (Engineering) confirms or rejects the conflict'
      row = eng('block', 'Confirm conflict · block OR-4', 'Simulate Theo confirming conflict', 'reject-change', 'Reject change', 'Simulate Theo rejecting')
    } else if (s.agreed && l.revising) {
      next = 'Next · You (Product) submit the proposed change'
      row = product(btn('submit-revision', 'Submit proposed change', 'primary', l.choice && l.choice !== unit() ? '' : 'disabled title="Choose a different unit first"') + btn('cancel-revision', 'Keep agreement', 'quiet') + (l.choice && l.choice !== unit() ? '' : reason('Choose a different unit first')), 'Submit proposed change')
    } else if (s.agreed) return ''
    else if (unit()) {
      const actAs = btn('agree', 'Prototype: act as Theo', 'linkish small', 'title="Simulate Theo confirming"')
      if (you) {
        next = l.requested ? `Waiting on Theo · requested ${e(l.requested)}` : `Next · ask Theo (Engineering) to confirm “${e(unit())}”`
        row = (l.requested ? btn('request', 'Remind Theo', 'quiet') : btn('request', 'Request confirmation from Theo', 'primary'))
          + (l.choice && l.choice !== unit() ? btn('propose', 'Update proposal as Product', 'quiet') : '') + actAs
      } else {
        next = `Next · Theo (Engineering) confirms “${e(unit())}”`
        row = eng('agree', 'Confirm as Engineering', '', 'reject', 'Reject proposal', '')
      }
    } else {
      next = 'Next · You (Product) choose a unit and decide'
      row = product(l.choice ? btn('propose', 'Decide as Product', 'primary') : btn('propose', 'Decide as Product', 'primary', 'disabled title="Choose a counting unit first"') + reason('Choose a counting unit above first'), 'Decide as Product')
    }
    return `<div class="actbar" role="region" aria-label="U12 next step"><p class="next">${next}</p><div class="row">${row}</div></div>`
  }
  function countReview() {
    const issue = issues()[0]
    const editable = !s.agreed || l.revising
    let head
    if (s.agreed) head = `<div class="notice green"><b>${agreedText()}</b><p>OR-4 can proceed.</p>${l.revising || l.pending ? '' : viewer() === 'You' ? btn('revise', 'Propose revision') : '<span class="ux-reason">Only You (Product) can propose a revision</span>'}</div>
      <details><summary>Rejected alternatives (${OPTIONS.filter(o => o.title !== unit()).length})</summary>${OPTIONS.filter(o => o.title !== unit()).map(o => `<div class="rejected"><b>${o.title}</b><p class="muted">${o.trade}</p></div>`).join('')}</details>`
    else head = `<div class="notice red"><b>OR-4 blocked · ${unit() ? WAITING : 'Needs a counting unit'}</b>
      <p>Only OR-4 needs this answer. OR-1, OR-2, OR-3 and OR-5 proceed. OR-6 waits on OR-3 and OR-4.</p></div>`
    const opts = editable && !l.pending ? `<h3>${s.agreed ? 'Proposed revision' : 'Compare counting units'}</h3>${optionCards(true)}` : ''
    const reasonField = editable && !l.pending ? `<label class="reason">${s.agreed ? 'New evidence' : 'Reason'} <span class="muted">(optional)</span><textarea data-draft="why" placeholder="${s.agreed ? 'What changed since the agreement?' : 'Why this unit? Left empty, the history says “No reason given”.'}">${e(l.drafts.why || '')}</textarea></label>` : ''
    const form = editable && !l.pending ? `<div class="grid2"><label>Classify uncertainty<select data-field="kind">${KINDS.map(t => `<option ${l.kind === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Affects<input value="OR-4 only" readonly></label></div>` : ''
    const review = !s.agreed && unit() ? `<div class="impact"><h3>Engineering confirmation · Theo</h3><b>${e(unit())}</b><p>${l.reason ? e(l.reason) : '<span class="muted">No reason given</span>'}</p>
      <p class="muted">${l.requested ? 'Waiting on Theo · requested ' + e(l.requested) : 'Request Theo’s confirmation with the button below.'}</p></div>` : ''
    const change = l.pending && s.agreed ? `<div class="impact"><h3>Proposed change · not yet agreed</h3><b>${e(l.pending.option)}</b><p>${l.pending.reason ? e(l.pending.reason) : '<span class="muted">No reason given</span>'}</p>
      <p class="muted">The current agreement stays in force until a person confirms impact.</p>
      <table><thead><tr><th>Work</th><th>Impact</th><th>Then</th></tr></thead><tbody>${impacts().map(([w, i, t]) => `<tr><td>${w}</td><td><span class="chip" data-tone="${/Unaffected/.test(i) ? 'green' : /conflict/.test(i) ? 'red' : 'amber'}">${i}</span></td><td>${t}</td></tr>`).join('')}</tbody></table>
      </div>` : ''
    return `<p class="status-line"><span class="chip" data-tone="${TONE[status('count')]}">${status('count')}</span> <b>${e(s.agreed || unit() ? 'Decision' : issue.kind)}</b> <span class="muted">${s.agreed ? agreedText() : unit() ? (l.requested ? 'Requested ' + e(l.requested) : 'Theo (Engineering) confirms next') : 'Needs: You (Product) → Theo (Engineering)'}</span></p>
      ${head}${review}${change}${opts}${reasonField}${countFooter()}${form}
      <details ${l.analysis || l.investigating ? 'open' : ''} data-toggle="agent"><summary>Investigate impact with agent</summary>
      <p class="muted">Your agent receives U12, D07, this discussion, OR-4 and OR-6.</p>
      <textarea data-draft="instructions" aria-label="Agent instructions">${e(l.drafts.instructions ?? 'Trace dependencies and recommend a counting unit.')}</textarea>
      ${offline() ? offlineNote() : ''}<div class="row">${btn('investigate', l.investigating ? 'Investigating…' : 'Investigate', '', l.investigating ? 'disabled' : offline() ? 'disabled ' + OFFLINE_TITLE : '')}</div>
      ${l.analysis ? `<div class="agent"><b>Agent recommendation · proposal only</b><p>${l.analysis}</p></div>` : ''}</details>
      ${delivery ? '<p class="muted">#311, the OR-4 count fixture, merged ahead of this decision and sits in v2.7.1-rc.1. It does not settle U12' + (s.agreed ? '; check the fixture against the agreed unit.' : ', so OR-4 stays blocked.') + '</p>' : ''}
      <details open><summary>Decision history (${l.history.length})</summary>${l.history.map(h => `<p><b>${e(h.who)}</b> · <span class="muted">${e(h.when)}</span><br>${e(h.text)}${h.why ? `<br><span class="muted">${e(h.why)}</span>` : ''}</p>`).join('')}</details>`
  }
  function issuesPanel() {
    return `<h2 tabindex="-1">Open issues</h2><p class="lead">Each issue shows where it sits and which work it holds up. An unresolved question blocks only the work that needs its answer.</p>
      ${issues().map(i => `<div class="issue ${i.open ? '' : 'closed'}"><div class="top"><span class="chip" data-tone="${!i.open ? 'green' : i.blocks.length ? 'red' : 'amber'}">${i.open ? e(i.kind) : 'Resolved'}</span>
        <button type="button" class="linkish" data-action="open" data-k="${i.node}">${NODES[i.node].title}</button></div><p>${e(i.text)}</p>
        <p class="muted">${i.blocks.length ? 'Blocks ' + taskList(i.blocks) + '. OR-1, OR-2, OR-3 and OR-5 continue.' : i.open ? 'Non-blocking. Linked work continues.' : 'OR-4 can proceed.'}</p>
        <div class="row">${btn('trace', 'Show on map', 'quiet', `data-k="${i.node}"`)}${i.node === 'count' ? taskLinks(4) : i.node === 'C3' ? taskLinks(6) : ''}</div></div>`).join('')}`
  }

  // ---------- execution proposal ----------
  function plan(branches) {
    const need = new Map(), heldBack = new Set()
    const add = (n, origin) => {
      if (held(n)) { heldBack.add(n); return }
      if (!need.has(n)) need.set(n, new Set())
      need.get(n).add(origin)
      after(n).forEach(p => add(p, origin))
    }
    branches.forEach(k => (NODES[k].tasks || []).forEach(n => add(n, k)))
    const rows = [...need].map(([n, origins]) => ({n, origins:[...origins], shared:origins.size > 1, phase:PHASE_INDEX[task(n).phase] ?? 0}))
      .sort((a, b) => a.phase - b.phase || a.n - b.n)
    rows.heldBack = [...heldBack]
    return rows
  }
  const existing = n => l.committed.includes(n) ? 'Already committed' : delivery && task(n).status ? 'Existing · ' + task(n).status + (task(n).prs.length ? ' · #' + task(n).prs.join(', #') : '') : ''
  function proposalPanel() {
    const sel = l.selected
    const chips = sel.map(k => `<span class="chip" data-tone="green">${NODES[k].title}</span>`).join(' ') || '<span class="muted">No branches selected.</span>'
    const heldNote = !s.agreed ? `<div class="notice red"><b>OR-4 held back</b><p>It waits for U12. Selected branches proceed without it. OR-6 can be planned and waits on OR-3 and OR-4.</p>${btn('open', 'Decide U12', 'quiet', 'data-k="count"')}</div>` : ''
    if (!l.proposal) return `<h2 tabindex="-1">Execution proposal</h2><p class="lead">Your agent checks existing work and dependencies across the selected branches, finds shared prerequisites once and proposes phases. Agents propose; people commit.</p>
      <p>${chips}</p>${heldNote}<p class="muted">Select agreed capabilities on the map with their checkboxes.</p>
      ${offline() ? offlineNote() : ''}<div class="row">${btn('generate', l.generating ? 'Proposing…' : 'Generate proposal', offline() ? '' : 'primary', offline() ? 'disabled ' + OFFLINE_TITLE : !sel.length || l.generating ? 'disabled title="Select a capability first"' : '')}</div>
      <p class="muted">Generating a proposal never commits work.</p>`
    const rows = plan(l.proposal.branches)
    const stale = sel.join() !== l.proposal.branches.join() || (l.proposal.link || '') !== l.link || !!l.proposal.agreed !== !!s.agreed
    const prev = l.proposal.previous || []
    const fresh = rows.filter(r => !l.rejected.includes(r.n) && !existing(r.n))
    const target = (l.committedNow || []).includes(2) ? 2 : (l.committedNow || [])[0] || (rows.some(r => r.n === 2) ? 2 : rows[0]?.n || 2)
    return `<h2 tabindex="-1">Execution proposal</h2><p class="muted">Proposed ${e(l.proposal.at)} by your agent from ${l.proposal.branches.map(k => NODES[k].title).join(', ')}. Not committed.</p>
      ${stale ? `<div class="notice amber"><b>Plan changed</b><p>Update the proposal. Existing tasks and your edits are kept.</p>${btn('generate', l.generating ? 'Updating…' : 'Update proposal', '', offline() ? 'disabled ' + OFFLINE_TITLE : !sel.length || l.generating ? 'disabled' : '')}</div>` : ''}${heldNote}
      ${phases.map((ph, i) => {
        const list = rows.filter(r => r.phase === i)
        if (!list.length) return ''
        const parallel = list.filter(r => !l.rejected.includes(r.n)).length > 1
        return `<section class="phase"><div class="top"><span class="eyebrow">${ph.id} · ${e(ph.title)}</span>${parallel ? '<span class="chip" data-tone="blue">Run in parallel</span>' : ''}</div>
          <p class="muted">Outcome · ${e(ph.result)}</p>${list.map(r => {
            const out = l.rejected.includes(r.n), ex = existing(r.n)
            const deps = after(r.n).map(p => held(p) ? `After ${oid(p)} · held back by U12. ` : rows.some(x => x.n === p) ? `After ${oid(p)} · dependency, not a blocker. ` : '').join('')
            return `<div class="ptask ${out ? 'out' : ''}"><div class="top"><b>${oid(r.n)} <span class="muted">· ${e(task(r.n).owner)}</span></b><span class="tags">${r.shared ? `<span class="shared">Shared prerequisite · ${r.origins.length} branches</span>` : ''}${ex ? `<span>${e(ex)} · reused</span>` : ''}${prev.length && !prev.includes(r.n) ? '<span class="new">New</span>' : ''}${l.edits[r.n] ? '<span>Edited</span>' : ''}</span></div>
              <input data-edit="${r.n}" aria-label="Title for ${oid(r.n)}" value="${e(l.edits[r.n] ?? task(r.n).title)}" ${out ? 'disabled' : ''}>
              <p class="muted">${deps}Source · <button type="button" class="linkish" data-action="trace" data-k="${TASK_NODE[r.n]}">${NODES[TASK_NODE[r.n]].title}</button>${r.shared ? ' · needed by ' + r.origins.map(o => NODES[o].title).join(', ') : ''}${task(r.n).ref ? ' · ' + e(task(r.n).ref) : ''}</p>
              <div class="row">${btn(out ? 'restore' : 'reject-task', out ? 'Restore' : 'Remove', 'quiet', `data-n="${r.n}"`)}</div></div>`
          }).join('')}</section>`
      }).join('')}
      ${l.committedNow ? `<div class="notice green"><b>Committed ${l.committedNow.length} task${l.committedNow.length === 1 ? '' : 's'}</b><p>Each task links back to its plan node.</p>${btn('go-task', 'Open ' + oid(target) + ' in Task map ' + icon('arrow'), 'primary', `data-n="${target}"`)}</div>`
        : !fresh.length && !stale ? `<div class="notice green"><b>Nothing new to commit</b><p>Every proposed task already exists. The proposal reuses them.</p>${btn('go-task', 'Open ' + oid(target) + ' in Task map ' + icon('arrow'), '', `data-n="${target}"`)}</div>` : ''}
      <div class="row sticky">${btn('commit', 'Commit ' + fresh.length + ' new task' + (fresh.length === 1 ? '' : 's'), 'primary', stale || !fresh.length ? 'disabled' : '')}${btn('discard', 'Discard proposal', 'quiet')}</div>
      <p class="muted">Edit or remove tasks before committing. Generating never commits work automatically.</p>`
  }

  // ---------- actions ----------
  const refresh = () => { paint(); drawPanel() }
  const actions = {
    expand: k => { l.expanded[k] = !l.expanded[k]; l.focus = k; paint() },
    open: k => show(k),
    needs: k => show(k),
    full: k => show(k, true),
    trace: k => { l.filter = false; show(k); center(k) },
    close,
    wide: () => { l.full = !l.full; drawPanel() },
    issues: () => { l.filter = !l.filter; mark(); if (l.filter) show('issues'); else if (l.panel === 'issues') close() },
    proposal: () => show('proposal'),
    'zoom-in': () => zoom(1.2), 'zoom-out': () => zoom(1 / 1.2), 'zoom-reset': () => zoom(1 / l.view.z), fit,
    layout: () => { l.undoLayout = {...l.positions}; l.positions = {}; paint(); fit(); ctx.toast('Auto layout applied · Undo restores your arrangement') },
    'undo-layout': () => { l.positions = l.undoLayout || {}; l.undoLayout = null; paint() },
    brief: k => ctx.go('brief', briefRoute(k)),
    source: (_, t) => ctx.preview('workshop', t.dataset.src),
    'preview-task': (_, t) => ctx.preview('tasks', oid(t.dataset.n)),
    'go-task': (_, t) => ctx.go('tasks', oid(t.dataset.n)),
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
    'link-confirm': () => { l.link = 'confirmed'; record('You · Product', 'Confirmed suggested link: OR-5 before OR-6.', 'Suggested by Theo’s agent.'); refresh(); ctx.toast('Dependency confirmed · OR-6 now follows OR-5') },
    'link-reject': () => { l.link = 'rejected'; record('You · Product', 'Rejected suggested link: OR-5 before OR-6.'); refresh() },
    'link-undo': () => { l.link = ''; refresh() },
    propose: () => {
      l.reason = (l.drafts.why || '').trim()
      record('You · Product', WAITING + ' · U12: ' + l.choice, l.kind + ' · ' + (l.reason || 'No reason given'))
      l.requested = ''
      l.focusNext = viewer() === 'You' ? 'request' : 'agree'
      ctx.update({[UNIT_KEY]:l.choice, agreed:false})
      ctx.toast(viewer() === 'Theo' ? WAITING + ' · Confirm as Engineering below' : WAITING + ' · Next: Request confirmation from Theo')
    },
    request: () => {
      const again = !!l.requested
      l.requested = now()
      record('You · Product', (again ? 'Reminded' : 'Asked') + ' Theo to confirm U12: ' + unit())
      drawPanel(); ctx.toast(again ? 'Theo reminded' : 'Theo notified · U12 is in Theo’s For you')
    },
    agree: () => {
      record('Theo · Engineering', 'Agreed U12: ' + unit() + ' (You + Theo)', 'Rejected: ' + OPTIONS.filter(o => o.title !== unit()).map(o => o.title).join(', '))
      l.drafts.why = ''; l.requested = ''
      ctx.update({agreed:true})
      ctx.toast('Agreed: ' + unit() + ' (You + Theo) · OR-4 can proceed')
    },
    reject: () => { record('Theo · Engineering', 'Rejected proposal: ' + unit(), 'Needs a different unit.'); ctx.update({[UNIT_KEY]:''}) },
    revise: () => { l.revising = true; l.choice = ''; l.focusNext = 'submit-revision'; drawPanel() },
    'cancel-revision': () => { l.revising = false; l.choice = unit(); drawPanel() },
    'submit-revision': () => {
      if (l.choice === unit()) return ctx.toast('Choose a different unit to propose a change')
      l.pending = {option:l.choice, reason:(l.drafts.why || '').trim()}
      l.revising = false; l.drafts.why = ''
      record('You · Product', 'Proposed change: ' + l.pending.option, l.pending.reason || 'No reason given')
      l.focusNext = 'block'; refresh(); ctx.toast('Change proposed · Current agreement stays in force. Theo reviews it at the bottom of the panel')
    },
    block: () => {
      const p = l.pending
      l.pending = null; l.reason = p.reason
      record('Theo · Engineering', 'Confirmed conflict. Reopened U12 and blocked OR-4 only.', p.reason || 'No reason given')
      ctx.update({agreed:false, [UNIT_KEY]:p.option})
      ctx.toast('OR-4 blocked · Other branches keep their agreement')
    },
    'reject-change': () => { record('Theo · Engineering', 'Rejected proposed change: ' + l.pending.option); l.pending = null; l.choice = unit(); refresh() },
    connect: () => ctx.connect(),
    investigate: () => {
      const j = ctx.job('Trace impact of the For-you badge unit (U12)')
      if (!j) return
      l.investigating = true; drawPanel()
      later(() => {
        l.investigating = false
        l.analysis = 'Recommend “Each action once”. It matches the success criterion. Only OR-4 depends on the answer; OR-1, OR-2 and OR-3 are unaffected. OR-6 should check the badge in the agreed unit for product and engineering' + (delivery ? ', and #311’s fixture should count actions, not rows. Unverified: how the fixture counts today.' : '.')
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
        l.proposal = {branches, link:l.link, agreed:s.agreed, at:now(), rows:plan(branches).map(r => r.n), previous:l.proposal ? l.proposal.rows || [] : []}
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
      if (ids.some(n => l.edits[n])) ctx.update({tasks:s.tasks.map(t => { const n = +t.id.replace('OR-', ''); return ids.includes(n) && l.edits[n] ? {...t, title:l.edits[n]} : t })})
      record('You · Product', 'Committed ' + taskList(ids) + ' to the Task map.', 'From ' + l.proposal.branches.map(k => NODES[k].title).join(', '))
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
    } else if (t.dataset.option) { const i = t.dataset.option; l.choice = OPTIONS[+i].title; drawPanel(); panel.querySelector(`[data-option="${i}"]`)?.focus({preventScroll:true}) }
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
    if (UNIT_KEY in d || 'agreed' in d || 'tasks' in d) { l.choice = unit() || l.choice; refresh() }
    else if ('viewer' in d) refresh()
    else if ('connected' in d) drawPanel()
    if ('briefVersion' in d || 'published' in d) { const el = $('[data-brief-label]'); if (el) el.textContent = 'Agent Board · Planning pipeline · ' + briefLabel(); if (NODES[l.panel]) drawPanel() }
  }, {signal})

  paint()
  drawPanel()
  if (l.view) transform(); else fit()
  if (routeChanged && NODES[l.panel]) requestAnimationFrame(() => !signal.aborted && center(l.panel))
  // The route names an item: its panel heading gets focus. Run after the shell's own focus frame.
  if (NODES[routeKey] && l.panel === routeKey) {
    const head = () => { if (signal.aborted) return; const a = document.activeElement; if (a && a !== document.body && a !== root && root.contains(a) && panel.contains(a)) return; panel.querySelector('h2')?.focus({preventScroll:true}) }
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(head, 0)))
  }
}
