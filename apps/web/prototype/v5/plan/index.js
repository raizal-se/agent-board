// Plan — the 7-dimension Plan Contract derived from the Brief, with shared unclear items and Product + Engineering agreement.
import {
  roleGroupOf,
  dimensionsForSection,
  blockersForDimension,
  dimensionCanAgree,
  planStatus,
  canResolveItem,
  answerUnclearItem,
  assumeUnclearItem,
  agreePlanDimensions,
} from '../sample.js'

const W = 290
const ALIAS = { D04: 'D07', U12: 'count' }
const TONE = { Agreed: 'green', Draft: 'blue', Changed: 'amber', Blocks: 'red', Assumed: 'amber', Answered: 'green' }

const DIM_POS = {
  intention: [380, 40],
  outcome: [380, 420],
  scope: [380, 800],
  commitment: [760, 800],
  context: [1140, 40],
  approach: [1140, 420],
  uncertainty: [1140, 800],
}

function parseScope(text) {
  const raw = String(text || '')
  const labelRe = /\b(In scope|Out of scope)\s*:/gi
  const matches = []
  let m
  while ((m = labelRe.exec(raw))) {
    matches.push({ kind: m[1].toLowerCase(), start: m.index, bodyStart: m.index + m[0].length })
  }
  const splitList = (s) =>
    String(s || '')
      .split(/(?:[.;,]\s*)+/)
      .map((x) => x.replace(/^\s*and\s+/i, '').replace(/[.;,\s]+$/, '').trim())
      .filter(Boolean)
  const inList = []
  const outList = []
  const extra = matches.length ? raw.slice(0, matches[0].start).trim() : ''
  matches.forEach((cur, idx) => {
    const end = idx + 1 < matches.length ? matches[idx + 1].start : raw.length
    const items = splitList(raw.slice(cur.bodyStart, end))
    if (cur.kind === 'in scope') inList.push(...items)
    else outList.push(...items)
  })
  return { inList, outList, extra }
}

export function mount(root, ctx) {
  const { local: l, state: s, esc: e, icon, signal } = ctx
  const $ = (q) => root.querySelector(q)
  const btn = (action, label, cls = '', attrs = '') =>
    `<button type="button" class="btn ${cls}" data-action="${action}" ${attrs}>${label}</button>`

  const viewer = () => s.viewer || 'You'
  const viewerRole = () => roleGroupOf(s, viewer())
  const now = () => s.dates?.now || '19 Dec 10:42'
  const secById = (id) => (s.brief?.sections || []).find((x) => x.id === id)
  const srcById = (id) => (s.sources || []).find((x) => x.id === id)

  if (!s.brief || !s.plan) {
    root.innerHTML = `<section class="start"><div class="eyebrow">Agent Board · Planning pipeline</div><h1>Plan</h1>
      <p>Generate a Brief in Workshop to bring the Plan Contract, decisions and unclear items into the Plan.</p>
      ${btn('start', 'Start in Workshop', 'primary')}</section>`
    $('button').addEventListener('click', () => ctx.go('workshop'), { signal })
    return
  }

  l.positions ??= {}
  l.expanded ??= {}
  l.notes ??= {}
  l.drafts ??= {}

  function buildGraph() {
    const nodes = {}
    const dims = s.plan.dimensions || []
    const items = s.items || []
    const decisions = s.plan.decisions || []
    const overall = planStatus(s)

    nodes.plan = {
      id: 'plan',
      nodeType: 'epic',
      x: 760,
      y: 420,
      parent: null,
      kind: 'Epic · Plan Contract',
      title: s.epic?.title || 'Planning pipeline',
      text: s.epic?.increment || 'For you: find and act on every pending item',
      status: overall,
      cites: ['s1'],
      src: ['roadmap', 'board', 'finding'],
    }

    dims.forEach((dim) => {
      const citedSecs = (dim.cites || []).map(secById).filter((cs) => cs && !cs.generated)
      const summary = citedSecs.map((cs) => cs.text).filter(Boolean).join(' ')
      const [dx, dy] = DIM_POS[dim.id] || [760, 40]
      nodes[dim.id] = {
        id: dim.id,
        nodeType: 'dimension',
        dim,
        x: dx,
        y: dy,
        parent: 'plan',
        kind: 'Contract dimension',
        title: dim.title,
        text: summary.length > 175 ? summary.slice(0, 172) + '…' : summary,
        fullText: summary,
        status: dim.status,
        cites: dim.cites || [],
        src: dim.src || [],
      }
    })

    const childCounts = {}
    const placeChild = (parentId) => {
      const pNode = nodes[parentId] || nodes.plan
      const idx = childCounts[parentId] || 0
      childCounts[parentId] = idx + 1
      if (pNode.x >= 1100) {
        return [1520, Math.max(20, pNode.y - 20 + idx * 205)]
      }
      if (pNode.x <= 420) {
        return [20, Math.max(20, pNode.y - 20 + idx * 205)]
      }
      if (parentId === 'plan') {
        return [760 + idx * 310, 40]
      }
      return [760 + idx * 310, 1120]
    }

    for (const dec of decisions) {
      const parentId = nodes[dec.dimensionId] ? dec.dimensionId : 'approach'
      const [cx, cy] = placeChild(parentId)
      nodes[dec.id] = {
        id: dec.id,
        nodeType: 'decision',
        decision: dec,
        x: cx,
        y: cy,
        parent: parentId,
        kind: `Decision · ${dec.id}`,
        title: dec.title,
        text: dec.chosen,
        status: '',
        cites: nodes[parentId]?.cites || [],
        src: dec.src || [],
      }
    }

    for (const it of items) {
      const matchingDims = dimensionsForSection(s, it.sectionId)
      const parentId = it.status === 'Answered' ? 'approach' : nodes[matchingDims[0]] ? matchingDims[0] : 'plan'
      const [cx, cy] = placeChild(parentId)
      nodes[it.id] = {
        id: it.id,
        nodeType: 'item',
        item: it,
        allDims: matchingDims,
        x: cx,
        y: cy,
        parent: parentId,
        kind: it.status === 'Answered' ? `Decision · ${it.code}` : `Unclear item · ${it.code}`,
        title: it.title,
        text:
          it.status === 'Answered'
            ? `Answered: ${it.answer}`
            : it.status === 'Assumed'
              ? `Assumed (${it.assumptionOwner}): ${it.assumption}`
              : it.detail || 'Blocks agreement until answered or assumed.',
        status: it.status,
        cites: [it.sectionId],
        src: it.id === 'count' ? ['finding', 'board'] : [],
      }
    }

    const keys = Object.keys(nodes)
    const maxX = Math.max(1860, ...keys.map((k) => nodes[k].x + W + 60))
    const maxY = Math.max(1060, ...keys.map((k) => nodes[k].y + 280))
    return { nodes, keys, world: { width: maxX, height: maxY } }
  }

  let G = buildGraph()
  const routeKey = ALIAS[ctx.id] || ctx.id
  const routeChanged = l.route !== ctx.id
  if (routeChanged) {
    l.route = ctx.id
    l.panel = G.nodes[routeKey] ? routeKey : l.panel || ''
    l.full = false
    if (G.nodes[l.panel]) l.focus = l.panel
  }

  root.innerHTML = `<div class="planner">
    <header class="hd">
      <div>
        <div class="eyebrow" data-brief-label></div>
        <div class="hd-title-row"><h1>Plan</h1><span class="chip" data-plan-status></span></div>
        <p class="muted sub">${e(s.epic?.increment || 'For you: find and act on every pending item')}</p>
      </div>
      <div class="hd-actions" data-hd-actions></div>
    </header>
    <div class="stage dots" tabindex="0" aria-label="Plan canvas. Drag cards to arrange, drag empty space to pan, wheel or pinch to zoom, F to fit.">
      <div class="world"><svg class="edges" width="${G.world.width}" height="${G.world.height}" aria-hidden="true"></svg></div>
      <div class="tools" role="toolbar" aria-label="Canvas">
        ${btn('zoom-out', icon('minus'), 'quiet', 'aria-label="Zoom out" title="Zoom out"')}${btn('zoom-reset', '100%', 'quiet zoom', 'title="Reset zoom"')}${btn('zoom-in', icon('plus'), 'quiet', 'aria-label="Zoom in" title="Zoom in"')}
        ${btn('fit', icon('expand'), 'quiet', 'aria-label="Fit map" title="Fit map (F)"')}<span class="sep"></span>${btn('layout', 'Auto layout', 'quiet')}${btn('undo-layout', 'Undo', 'quiet', 'hidden')}
      </div>
      <p class="hint">Double-click a card for full width</p>
    </div>
    <aside class="panel" hidden aria-label="Plan details"></aside>
  </div>`

  const planner = $('.planner'),
    stage = $('.stage'),
    world = $('.world'),
    svg = $('.edges'),
    panel = $('aside')

  const card = (k) => world.querySelector(`[data-node="${CSS.escape(k)}"]`)
  const pos = (k) => l.positions[k] || [G.nodes[k].x, G.nodes[k].y]
  const kids = (k) => G.keys.filter((c) => G.nodes[c].parent === k)

  function sigSummary(dim) {
    const pr = dim.signatures?.Product
    const en = dim.signatures?.Engineering
    if (pr && en) return `Agreed by ${pr.by} (Product) + ${en.by} (Engineering) · Brief v${dim.agreedVersion}`
    if (pr) return `Product signed (${pr.by}) · waiting on Engineering`
    if (en) return `Engineering signed (${en.by}) · waiting on Product`
    return dim.status === 'Changed' ? `Changed since Brief v${dim.agreedVersion || 1} · needs Product + Engineering` : 'Needs Product + Engineering'
  }

  function renderHeader() {
    const overall = planStatus(s)
    const v = s.brief?.version || 1
    const bl = $('[data-brief-label]')
    if (bl) bl.textContent = `Planning pipeline · Plan Contract · Brief v${v}`
    const stEl = $('[data-plan-status]')
    if (stEl) {
      stEl.textContent = overall
      stEl.dataset.tone = TONE[overall] || 'blue'
    }
    const role = viewerRole()
    const canRoleAgree = role === 'Product' || role === 'Engineering'
    const blocks = (s.items || []).filter((it) => it.status === 'Blocks')
    const unagreedDims = (s.plan.dimensions || []).filter((d) => d.status !== 'Agreed')
    const eligibleForRole = unagreedDims.filter((d) => dimensionCanAgree(s, d).ok && !d.signatures?.[role])
    const allEligible = unagreedDims.length > 0 && unagreedDims.every((d) => dimensionCanAgree(s, d).ok)
    const alreadySigned = canRoleAgree && unagreedDims.length > 0 && eligibleForRole.length === 0 && !blocks.length && unagreedDims.every((d) => d.signatures?.[role])

    let agreeBtn = ''
    if (overall === 'Draft') {
      if (!canRoleAgree) {
        agreeBtn = `<span class="ux-reason">Product and Engineering agree the Plan</span>`
      } else if (blocks.length) {
        agreeBtn = `${btn('agree-plan', `Agree as ${role}`, 'primary', `disabled title="Resolve ${e(blocks.map((b) => b.code).join(', '))} first."`)}`
      } else if (alreadySigned) {
        const other = role === 'Product' ? 'Engineering' : 'Product'
        agreeBtn = `<span class="ux-reason">${e(role)} agreed · waiting on ${other}</span>`
      } else if (!allEligible || !eligibleForRole.length) {
        const why = unagreedDims.map((d) => dimensionCanAgree(s, d).reason).find(Boolean) || 'Confirm cited Brief sections first.'
        agreeBtn = `${btn('agree-plan', `Agree as ${role}`, 'primary', `disabled title="${e(why)}"`)}`
      } else {
        agreeBtn = btn('agree-plan', `Agree as ${role}`, 'primary')
      }
    }

    const histBtn = ctx.openHistory ? btn('history', 'History') : ''
    const blockersBtn = btn(
      'issues',
      `${l.filter ? 'Show all' : 'Blockers'} <b class="count">${blocks.length}</b>`,
      '',
      `aria-pressed="${!!l.filter}"`
    )
    $('[data-hd-actions]').innerHTML = `${agreeBtn}${blockersBtn}${histBtn}`
  }

  function citeChips(cites) {
    return (cites || [])
      .map((sid) => {
        const cs = secById(sid)
        if (!cs) return ''
        return btn('brief', `${icon('brief')} §${cs.n} ${e(cs.title)}`, 'quiet sm-cite', `data-sec="${e(sid)}"`)
      })
      .filter(Boolean)
      .join('')
  }

  function dimensionBodyHTML(dim, n) {
    if (dim.id === 'scope') {
      const s6 = secById('s6')
      const { inList, outList, extra } = parseScope(s6?.text || '')
      if (inList.length || outList.length) {
        return `<div class="scope-lists">
          <div><b>In</b><ul>${inList.map((x) => `<li>${e(x)}</li>`).join('')}</ul></div>
          <div><b>Out</b><ul>${outList.map((x) => `<li>${e(x)}</li>`).join('')}</ul></div>
        </div>${extra ? `<p class="text">${e(extra)}</p>` : ''}`
      }
    }
    if (dim.id === 'commitment') {
      const s8 = secById('s8')
      const people = s.people || []
      const byRole = (rg) => people.filter((p) => p.roleGroup === rg).map((p) => p.name).join(', ')
      return `<p class="text">${e(s8?.text || n.text)}</p>
        <p class="meta"><b>Responsible:</b> Product (${e(byRole('Product'))}) · Engineering (${e(byRole('Engineering'))}) · QA (${e(byRole('QA'))})</p>`
    }
    if (dim.id === 'uncertainty') {
      const baseAssumptions = (s.brief?.assumptions || []).map((a) => ({ text: a.text, owner: a.owner }))
      const assumedItems = (s.items || []).filter((it) => it.status === 'Assumed').map((it) => ({ text: it.assumption, owner: it.assumptionOwner }))
      const allAssumed = [...baseAssumptions, ...assumedItems]
      const blocks = (s.items || []).filter((it) => it.status === 'Blocks')
      return `<div class="unc-lists">
        ${blocks.length ? `<div class="unc-group"><b>Blocks (${blocks.length})</b><ul>${blocks.map((b) => `<li>${e(b.code)}: ${e(b.title)}</li>`).join('')}</ul></div>` : `<p class="meta">No blocking items.</p>`}
        ${allAssumed.length ? `<div class="unc-group"><b>Assumed (${allAssumed.length})</b><ul>${allAssumed.map((a) => `<li>${e(a.text)} <span class="muted">(${e(a.owner)})</span></li>`).join('')}</ul></div>` : ''}
      </div>`
    }
    return `<p class="text">${e(n.text)}</p>`
  }

  function cardHTML(k) {
    const n = G.nodes[k]
    const st = n.status
    const d = kids(k)
    let bodyHTML = `<p class="text">${e(n.text)}</p>`
    let extra = ''
    let foot = ''

    if (n.nodeType === 'dimension') {
      const dim = n.dim
      bodyHTML = dimensionBodyHTML(dim, n)
      const blocks = blockersForDimension(s, dim.id)
      const check = dimensionCanAgree(s, dim)
      const role = viewerRole()
      // Per-dimension agree button appears ONLY on Changed dimensions
      const canReagree = dim.status === 'Changed' && (role === 'Product' || role === 'Engineering') && check.ok && !dim.signatures?.[role]
      extra += `<p class="meta">${e(sigSummary(dim))}</p>`
      extra += `<div class="cite-row">${citeChips(dim.cites)}</div>`
      if (blocks.length) extra += `<p class="flag red"><b>Blocks</b> · ${e(blocks.map((b) => b.code).join(', '))}</p>`
      if (canReagree) extra += `<div class="row">${btn('agree-dim', `Agree ${e(dim.title)} as ${e(role)}`, 'primary sm-act', `data-k="${e(dim.id)}"`)}</div>`
      foot =
        dim.status === 'Agreed'
          ? `<span class="ok">${icon('check')} Brief v${dim.agreedVersion}</span>`
          : `<span class="muted">${e(dim.status)}</span>`
    } else if (n.nodeType === 'item') {
      const it = n.item
      const origin = secById(it.sectionId)
      extra += `<p class="meta">From ${origin ? `§${origin.n} ${e(origin.title)}` : e(it.sectionId)} · ${e(it.addressee)}</p>`
      // Direct answer actions on the Plan map for U12 / option items (Task 18 & Q24 6-click target)
      if (it.status === 'Blocks' && it.options?.length && canResolveItem(s, it, viewer())) {
        extra += `<div class="quick-opts">${it.options
          .map(
            (o) =>
              `<div class="quick-opt-row">${btn('quick-answer', e(o.title), 'sm-act', `data-k="${e(it.id)}" data-ans="${e(o.title)}"`)}${o.rec ? '<span class="rec">Agent suggestion</span>' : ''}</div>`
          )
          .join('')}</div>`
      }
      foot =
        it.status === 'Answered'
          ? `<span class="ok">${icon('check')} Answered</span>`
          : it.status === 'Assumed'
            ? `<span class="muted">Assumed · ${e(it.assumptionOwner)}</span>`
            : `<span class="blocked">${icon('close')} Blocks</span>`
    } else if (n.nodeType === 'decision') {
      extra += `<p class="meta">${e(n.decision.by)}</p>`
      foot = `<span class="ok">${icon('check')} Decision</span>`
    } else {
      const dims = s.plan.dimensions || []
      const agreedN = dims.filter((x) => x.status === 'Agreed').length
      extra += `<p class="meta">${agreedN} of ${dims.length} dimensions agreed</p>`
      foot = `<span class="muted">${e(st)}</span>`
    }

    const more = l.expanded[k]
      ? `<div class="more">
          ${n.fullText ? `<p>${e(n.fullText)}</p>` : ''}
          ${d.length ? `<p class="muted">${d.map((c) => `${e(G.nodes[c].title)}${G.nodes[c].status ? ' · ' + e(G.nodes[c].status) : ''}`).join('<br>')}</p>` : ''}
          <div class="row">${btn('open', 'Details', '', `data-k="${e(k)}"`)}${btn('full', 'Full width ' + icon('expand'), 'quiet', `data-k="${e(k)}"`)}</div>
        </div>`
      : ''

    return `<div class="top"><span class="eyebrow">${e(n.kind)}</span>${st ? `<span class="chip" data-tone="${TONE[st] || 'blue'}">${e(st)}</span>` : ''}</div>
      <button type="button" class="title" data-action="open" data-k="${e(k)}" title="Open details">${e(n.title)}</button>
      ${bodyHTML}${extra}${more}
      <div class="foot">${foot}<span class="foot-actions">${btn('expand', l.expanded[k] ? 'Less' : 'More', 'quiet', `data-k="${e(k)}" aria-expanded="${!!l.expanded[k]}"`)}${btn('open', 'Details ' + icon('right'), 'quiet', `data-k="${e(k)}"`)}</span></div>`
  }

  function paint() {
    G = buildGraph()
    world.style.width = G.world.width + 'px'
    world.style.height = G.world.height + 'px'
    svg.setAttribute('width', String(G.world.width))
    svg.setAttribute('height', String(G.world.height))

    const existing = new Set([...world.querySelectorAll('.node')].map((el) => el.dataset.node))
    for (const k of existing) {
      if (!G.nodes[k]) card(k)?.remove()
    }
    for (const k of G.keys) {
      if (!card(k)) world.insertAdjacentHTML('beforeend', `<article class="node" data-node="${e(k)}"></article>`)
      const el = card(k)
      el.dataset.status = G.nodes[k].status || ''
      el.dataset.type = G.nodes[k].nodeType || ''
      el.innerHTML = cardHTML(k)
    }
    renderHeader()
    mark()
    lines()
  }

  function mark() {
    const blockingIds = new Set((s.items || []).filter((it) => it.status === 'Blocks').map((it) => it.id))
    for (const k of G.keys) {
      const el = card(k)
      if (!el) continue
      el.classList.toggle('focused', l.focus === k)
      const isHit = blockingIds.has(k) || (G.nodes[k].nodeType === 'dimension' && blockersForDimension(s, k).length > 0)
      el.classList.toggle('dim', !!l.filter && !isHit)
    }
    $('[data-action=undo-layout]').hidden = !l.undoLayout
  }

  function lines() {
    for (const k of G.keys) {
      const el = card(k)
      if (!el) continue
      const [x, y] = pos(k)
      el.style.transform = `translate(${x}px,${y}px)`
    }
    const focusPath = []
    for (let k = l.focus; k && G.nodes[k]; k = G.nodes[k].parent) focusPath.push(k)
    svg.innerHTML = G.keys
      .filter((k) => G.nodes[k].parent && G.nodes[G.nodes[k].parent])
      .map((k) => {
        const p = G.nodes[k].parent
        const [x, y] = pos(p),
          [u, v] = pos(k)
        const ph = card(p)?.offsetHeight || 160
        const ch = card(k)?.offsetHeight || 160
        const a = y + ph / 2
        const b = v + ch / 2
        let pathD = ''
        if (u >= x + W - 20) {
          const sx = x + W
          const mid = (sx + u) / 2
          pathD = `M${sx} ${a} C${mid} ${a} ${mid} ${b} ${u} ${b}`
        } else if (u + W <= x + 20) {
          const sx = x
          const tx = u + W
          const mid = (sx + tx) / 2
          pathD = `M${sx} ${a} C${mid} ${a} ${mid} ${b} ${tx} ${b}`
        } else {
          const sx = x + W / 2
          const tx = u + W / 2
          const sy = v > y ? y + ph : y
          const ty = v > y ? v : v + ch
          const mid = (sy + ty) / 2
          pathD = `M${sx} ${sy} C${sx} ${mid} ${tx} ${mid} ${tx} ${ty}`
        }
        const risky = G.nodes[k].status === 'Blocks' || G.nodes[k].status === 'Changed'
        const on = focusPath.includes(k)
        return `<path d="${pathD}" class="${risky ? 'risky' : ''} ${on ? 'on' : ''}"/>`
      })
      .join('')
  }

  // ---------- canvas pan & zoom ----------
  const zoomBtn = $('[data-action=zoom-reset]')
  function transform() {
    const { x, y, z } = l.view
    world.style.transform = `translate(${x}px,${y}px) scale(${z})`
    world.classList.toggle('far', z < 0.55)
    zoomBtn.textContent = Math.round(z * 100) + '%'
  }
  function fit() {
    const W2 = stage.clientWidth,
      H2 = stage.clientHeight
    if (!W2 || !H2) return requestAnimationFrame(() => !signal.aborted && fit())
    const xs = G.keys.map((k) => pos(k)[0]),
      ys = G.keys.map((k) => pos(k)[1])
    const x = Math.min(...xs),
      y = Math.min(...ys)
    const w = Math.max(...G.keys.map((k) => pos(k)[0] + W)) - x
    const h = Math.max(...G.keys.map((k) => pos(k)[1] + (card(k)?.offsetHeight || 180))) - y
    const z = Math.max(0.45, Math.min(1.0, (W2 - 48) / w, (H2 - 90) / h))
    l.view = { x: Math.max(20, (W2 - w * z) / 2) - x * z, y: Math.max(20, (H2 - 56 - h * z) / 2) - y * z, z }
    transform()
  }
  function zoom(f, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2) {
    const v = l.view,
      z = Math.min(2, Math.max(0.25, v.z * f))
    l.view = { x: cx - ((cx - v.x) * z) / v.z, y: cy - ((cy - v.y) * z) / v.z, z }
    transform()
  }
  function center(k) {
    if (!stage.clientWidth || !l.view || !G.nodes[k]) return
    const [x, y] = pos(k),
      z = Math.max(l.view.z, 0.72)
    l.view = { x: stage.clientWidth / 2 - (x + W / 2) * z, y: stage.clientHeight / 2 - (y + 90) * z, z }
    transform()
  }

  const points = new Map()
  let drag = null,
    pinch = 0
  stage.addEventListener(
    'pointerdown',
    (ev) => {
      if (ev.button > 0 || ev.target.closest('.tools,button,input,select,textarea,label,a')) return
      stage.setPointerCapture(ev.pointerId)
      points.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
      if (points.size === 2) {
        const [a, b] = points.values()
        pinch = Math.hypot(a.x - b.x, a.y - b.y)
        drag = null
        return
      }
      const el = ev.target.closest('[data-node]')
      drag = el ? { k: el.dataset.node, x0: ev.clientX, y0: ev.clientY, start: pos(el.dataset.node), moved: false } : { pan: true }
      stage.classList.add('grabbing')
    },
    { signal }
  )
  stage.addEventListener(
    'pointermove',
    (ev) => {
      const p = points.get(ev.pointerId)
      if (!p) return
      const dx = ev.clientX - p.x,
        dy = ev.clientY - p.y
      p.x = ev.clientX
      p.y = ev.clientY
      if (points.size === 2) {
        const [a, b] = points.values(),
          d = Math.hypot(a.x - b.x, a.y - b.y),
          r = stage.getBoundingClientRect()
        if (pinch) zoom(d / pinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top)
        pinch = d
      } else if (drag?.pan) {
        l.view = { ...l.view, x: l.view.x + dx, y: l.view.y + dy }
        transform()
      } else if (drag) {
        const tx = ev.clientX - drag.x0,
          ty = ev.clientY - drag.y0
        if (!drag.moved && Math.hypot(tx, ty) < 5) return
        drag.moved = true
        l.positions[drag.k] = [Math.round(drag.start[0] + tx / l.view.z), Math.round(drag.start[1] + ty / l.view.z)]
        lines()
      }
    },
    { signal }
  )
  const release = (ev) => {
    points.delete(ev.pointerId)
    if (points.size) return
    if (drag?.k && !drag.moved) {
      l.focus = drag.k
      mark()
      lines()
    }
    if (drag?.moved) {
      l.undoLayout = null
      mark()
    }
    drag = null
    pinch = 0
    stage.classList.remove('grabbing')
  }
  stage.addEventListener('pointerup', release, { signal })
  stage.addEventListener('pointercancel', release, { signal })
  stage.addEventListener(
    'wheel',
    (ev) => {
      ev.preventDefault()
      const r = stage.getBoundingClientRect()
      zoom(Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.002)), ev.clientX - r.left, ev.clientY - r.top)
    },
    { signal, passive: false }
  )
  stage.addEventListener(
    'dblclick',
    (ev) => {
      const el = ev.target.closest('[data-node]')
      if (el && !ev.target.closest('button,input,label')) show(el.dataset.node, true)
    },
    { signal }
  )
  stage.addEventListener(
    'keydown',
    (ev) => {
      if (ev.target.closest('input,textarea,select') || ev.metaKey || ev.ctrlKey) return
      const key = ev.key.toLowerCase()
      if (key === 'f') fit()
      else if (key === '+' || key === '=') zoom(1.2)
      else if (key === '-') zoom(1 / 1.2)
      else if (key === '0') zoom(1 / l.view.z)
      else return
      ev.preventDefault()
    },
    { signal }
  )

  // ---------- side panel ----------
  const body = () => panel.querySelector('.body')
  function show(k, full = false) {
    l.panel = k
    l.full = full
    if (G.nodes[k]) l.focus = k
    mark()
    lines()
    drawPanel()
    if (body()) body().scrollTop = 0
    panel.querySelector('h2')?.focus({ preventScroll: true })
    syncHash()
  }
  function close() {
    l.panel = ''
    l.full = false
    drawPanel()
    syncHash()
  }
  function syncHash() {
    const k = G.nodes[l.panel] ? l.panel : ''
    const h = '#plan' + (k ? '/' + k : '')
    if (signal.aborted || location.hash === h) return
    history.replaceState(history.state, '', h)
    l.route = k
  }

  function itemDetails(n) {
    const it = n.item
    const origin = secById(it.sectionId)
    const canAct = canResolveItem(s, it, viewer())
    const people = s.people || []

    let statusBox = ''
    if (it.status === 'Answered') {
      statusBox = `<div class="notice green"><b>Answered: ${e(it.answer)}</b><p>Recorded by ${e(it.answeredBy || '')}${it.answeredAt ? ' · ' + e(it.answeredAt) : ''}. This decision lives under Approach.</p></div>`
      if (it.rejected?.length) {
        statusBox += `<details open><summary>Rejected options (${it.rejected.length})</summary>${it.rejected
          .map((r) => `<div class="rejected"><b>${e(r.title)}</b>${r.why ? `<p class="muted">${e(r.why)}</p>` : ''}</div>`)
          .join('')}</details>`
      }
    } else if (it.status === 'Assumed') {
      statusBox = `<div class="notice amber"><b>Assumed · Owner: ${e(it.assumptionOwner)}</b><p>${e(it.assumption)}</p><p class="muted">Also listed in Brief §9 Assumptions and under Uncertainty. Does not block agreement.</p></div>`
    } else {
      statusBox = `<div class="notice red"><b>Blocks</b><p>${e(it.detail || 'Answer or write an assumption with a named owner to clear this blocker.')}</p></div>`
    }

    let resolveControls = ''
    if (it.status !== 'Answered' && canAct) {
      const optHtml = it.options?.length
        ? `<h3>Choose an answer</h3><div class="options">${it.options
            .map(
              (o) => `<div class="option">
                <b>${e(o.title)}</b>
                <span>${e(o.body)}</span>
                <span class="muted">${e(o.trade)}</span>
                <span class="tags">${o.rec ? '<span class="rec">Agent suggestion</span>' : ''}</span>
                ${btn('quick-answer', `Answer: ${e(o.title)}`, '', `data-k="${e(it.id)}" data-ans="${e(o.title)}"`)}
              </div>`
            )
            .join('')}</div>`
        : `<h3>Record an answer</h3>
           <textarea data-draft="ans:${e(it.id)}" aria-label="Answer text" placeholder="Write the decision…">${e(l.drafts['ans:' + it.id] || '')}</textarea>
           <div class="row">${btn('answer-free', 'Record answer', 'primary', `data-k="${e(it.id)}"`)}</div>`

      const assumeHtml = `<h3>Or write down an assumption</h3>
        <label>Assumption text<textarea data-draft="assume:${e(it.id)}" placeholder="What are we assuming for now?">${e(l.drafts['assume:' + it.id] || '')}</textarea></label>
        <label>Assumption owner<select data-draft="assume-owner:${e(it.id)}">
          <option value="">Choose a person…</option>
          ${people.map((p) => `<option value="${e(p.name)}"${l.drafts['assume-owner:' + it.id] === p.name ? ' selected' : ''}>${e(p.name)} · ${e(p.role)}</option>`).join('')}
        </select></label>
        <div class="row">${btn('assume', 'Record as Assumed', '', `data-k="${e(it.id)}"`)}</div>`

      resolveControls = optHtml + assumeHtml
    } else if (it.status !== 'Answered' && !canAct) {
      resolveControls = `<p class="ux-reason">Only ${e(it.addressee)}, Product, or Engineering can answer or assume this item.</p>`
    }

    return `<h2 tabindex="-1">${e(it.title)}</h2>
      <p class="status-line"><span class="chip" data-tone="${TONE[it.status] || 'red'}">${e(it.status)}</span> <span class="muted">Addressed to ${e(it.addressee)}</span></p>
      <div class="links">${origin ? btn('brief', `${icon('brief')} Origin: §${origin.n} ${e(origin.title)}`, 'quiet', `data-sec="${e(origin.id)}"`) : ''}</div>
      ${statusBox}
      ${resolveControls}`
  }

  function dimensionDetails(n) {
    const dim = n.dim
    const citedSecs = (dim.cites || []).map(secById).filter(Boolean)
    const blocks = blockersForDimension(s, dim.id)
    const check = dimensionCanAgree(s, dim)
    const role = viewerRole()
    const canReagree = dim.status === 'Changed' && (role === 'Product' || role === 'Engineering') && check.ok && !dim.signatures?.[role]
    const children = kids(dim.id)

    return `<h2 tabindex="-1">${e(dim.title)}</h2>
      <p class="status-line"><span class="chip" data-tone="${TONE[dim.status] || 'blue'}">${e(dim.status)}</span> <span class="muted">${e(sigSummary(dim))}</span></p>
      ${dim.agreedVersion ? `<p class="muted">Agreed against: <b>Brief v${dim.agreedVersion}</b></p>` : ''}
      ${canReagree ? `<div class="row">${btn('agree-dim', `Agree ${e(dim.title)} as ${e(role)}`, 'primary', `data-k="${e(dim.id)}"`)}</div>` : !check.ok && dim.status !== 'Agreed' ? `<p class="ux-reason">${e(check.reason)}</p>` : ''}
      ${dim.id === 'scope' || dim.id === 'commitment' || dim.id === 'uncertainty' ? dimensionBodyHTML(dim, n) : ''}
      <h3>Cited Brief sections (live)</h3>
      ${citedSecs
        .map(
          (cs) => `<div class="notice">
            <div class="top"><b>§${cs.n} ${e(cs.title)}</b>${!cs.generated && cs.status ? `<span class="chip" data-tone="${cs.status === 'Confirmed' ? 'green' : cs.status === 'Changed' ? 'amber' : 'blue'}">${e(cs.status)}</span>` : ''}</div>
            ${cs.text ? `<p>${e(cs.text)}</p>` : ''}
            ${btn('brief', `${icon('brief')} Open §${cs.n} in Brief`, 'quiet', `data-sec="${e(cs.id)}"`)}
          </div>`
        )
        .join('')}
      ${children.length ? `<h3>Decisions &amp; unclear items</h3><ul class="branches">${children.map((c) => `<li><button type="button" class="linkish" data-action="open" data-k="${e(c)}">${e(G.nodes[c].title)}</button>${G.nodes[c].status ? `<span class="chip" data-tone="${TONE[G.nodes[c].status] || 'blue'}">${e(G.nodes[c].status)}</span>` : ''}</li>`).join('')}</ul>` : ''}
      ${blocks.length ? `<div class="notice red"><b>Blocking agreement</b><p>${e(blocks.map((b) => `${b.code}: ${b.title}`).join(' · '))}</p></div>` : ''}
      ${dim.src?.length ? `<h3>Workshop evidence</h3><div class="links">${dim.src.map((sid) => { const src = srcById(sid); return src ? btn('source', `Preview ${e(src.title)} ${icon('expand')}`, 'quiet', `data-src="${e(sid)}"`) : '' }).join('')}</div>` : ''}`
  }

  function decisionDetails(n) {
    const dec = n.decision
    return `<h2 tabindex="-1">${e(dec.title)}</h2>
      <div class="notice green"><b>Decision · ${e(dec.id)}</b><p>${e(dec.chosen)}</p><p class="muted">${e(dec.by)} · ${e(dec.at)}</p></div>
      <details open><summary>Rejected options (${(dec.rejected || []).length})</summary>${(dec.rejected || [])
        .map((r) => `<div class="rejected"><b>${e(r.title)}</b><p class="muted">${e(r.why)}</p></div>`)
        .join('')}</details>
      ${dec.src?.length ? `<h3>Evidence</h3><div class="links">${dec.src.map((sid) => { const src = srcById(sid); return src ? btn('source', `Preview ${e(src.title)} ${icon('expand')}`, 'quiet', `data-src="${e(sid)}"`) : '' }).join('')}</div>` : ''}`
  }

  function epicDetails(n) {
    const dims = s.plan.dimensions || []
    return `<h2 tabindex="-1">${e(n.title)}</h2>
      <p class="lead">${e(n.text)}</p>
      <p class="status-line"><span class="chip" data-tone="${TONE[n.status] || 'blue'}">${e(n.status)}</span> <span class="muted">Brief v${s.brief?.version || 1}</span></p>
      <h3>Contract dimensions</h3>
      <ul class="branches">${dims.map((d) => `<li><button type="button" class="linkish" data-action="open" data-k="${e(d.id)}">${e(d.title)}</button><span class="chip" data-tone="${TONE[d.status] || 'blue'}">${e(d.status)}</span></li>`).join('')}</ul>`
  }

  function issuesPanel() {
    const items = s.items || []
    return `<h2 tabindex="-1">Unclear items</h2><p class="lead">Blocking items must be answered or assumed before Product and Engineering can agree.</p>
      ${items.length ? items.map((it) => `<div class="issue ${it.status === 'Blocks' ? '' : 'closed'}">
        <div class="top"><span class="chip" data-tone="${TONE[it.status] || 'blue'}">${e(it.status)}</span>
        <button type="button" class="linkish" data-action="open" data-k="${e(it.id)}">${e(it.code)} · ${e(it.title)}</button></div>
        <div class="row">${btn('trace', 'Show on map', 'quiet', `data-k="${e(it.id)}"`)}</div>
      </div>`).join('') : '<p class="muted">No unclear items.</p>'}`
  }

  function drawPanel() {
    const k = l.panel
    const keep = body()?.scrollTop || 0
    if (!k || (!G.nodes[k] && k !== 'issues')) {
      panel.hidden = true
      planner.classList.remove('has-panel', 'wide')
      panel.innerHTML = ''
      return
    }
    panel.hidden = false
    planner.classList.add('has-panel')
    planner.classList.toggle('wide', !!l.full)
    const label = G.nodes[k] ? G.nodes[k].kind : 'Unclear items'
    let content = ''
    if (k === 'issues') content = issuesPanel()
    else if (G.nodes[k].nodeType === 'item') content = itemDetails(G.nodes[k])
    else if (G.nodes[k].nodeType === 'dimension') content = dimensionDetails(G.nodes[k])
    else if (G.nodes[k].nodeType === 'decision') content = decisionDetails(G.nodes[k])
    else content = epicDetails(G.nodes[k])
    panel.innerHTML = `<div class="bar"><span class="eyebrow">${e(label)}</span><div>
      ${btn('wide', icon('expand'), 'quiet', `aria-label="${l.full ? 'Exit full width' : 'Full width'}" title="${l.full ? 'Exit full width' : 'Full width'}"`)}${btn('close', icon('close'), 'quiet', 'aria-label="Close details"')}</div></div>
      <div class="body">${content}</div>`
    if (body()) body().scrollTop = keep
  }

  const refresh = () => {
    paint()
    drawPanel()
  }

  const actions = {
    expand: (k) => { l.expanded[k] = !l.expanded[k]; l.focus = k; paint() },
    open: (k) => show(k),
    full: (k) => show(k, true),
    trace: (k) => { l.filter = false; show(k); center(k) },
    close,
    wide: () => { l.full = !l.full; drawPanel() },
    issues: () => { l.filter = !l.filter; mark(); if (l.filter) show('issues'); else if (l.panel === 'issues') close() },
    history: () => ctx.openHistory?.('plan'),
    'zoom-in': () => zoom(1.2),
    'zoom-out': () => zoom(1 / 1.2),
    'zoom-reset': () => zoom(1 / l.view.z),
    fit,
    layout: () => { l.undoLayout = { ...l.positions }; l.positions = {}; paint(); fit(); ctx.toast('Auto layout applied') },
    'undo-layout': () => { l.positions = l.undoLayout || {}; l.undoLayout = null; paint() },
    brief: (_, t) => ctx.go('brief', t.dataset.sec || ''),
    source: (_, t) => ctx.preview('workshop', t.dataset.src),
    'quick-answer': (k, t) => {
      const ans = t.dataset.ans || ''
      if (answerUnclearItem(s, k, ans, { by: viewer(), at: now() })) {
        ctx.update({ items: s.items })
        ctx.toast(`Answered: ${ans}`)
      }
    },
    'answer-free': (k) => {
      const ans = (l.drafts['ans:' + k] || '').trim()
      if (!ans) return ctx.toast('Write an answer first')
      if (answerUnclearItem(s, k, ans, { by: viewer(), at: now() })) {
        l.drafts['ans:' + k] = ''
        ctx.update({ items: s.items })
        ctx.toast('Answer recorded as a decision')
      }
    },
    assume: (k) => {
      const txt = (l.drafts['assume:' + k] || '').trim()
      const own = (l.drafts['assume-owner:' + k] || '').trim()
      if (!txt || !own) return ctx.toast('Enter both the assumption text and a named owner')
      if (assumeUnclearItem(s, k, txt, own, { by: viewer(), at: now() })) {
        l.drafts['assume:' + k] = ''
        l.drafts['assume-owner:' + k] = ''
        ctx.update({ items: s.items })
        ctx.toast(`Assumed (owner: ${own}) · added to Brief §9`)
      }
    },
    'agree-plan': () => {
      const res = agreePlanDimensions(s, { by: viewer(), at: now() })
      if (!res.ok) return ctx.toast(res.reason)
      ctx.update({ plan: s.plan })
      ctx.toast(res.planStatus === 'Agreed' ? `Plan Agreed · Brief v${s.brief.version}` : `${res.role} agreement recorded · waiting on ${res.role === 'Product' ? 'Engineering' : 'Product'}`)
    },
    'agree-dim': (k) => {
      const res = agreePlanDimensions(s, { dimensionId: k, by: viewer(), at: now() })
      if (!res.ok) return ctx.toast(res.reason)
      ctx.update({ plan: s.plan })
      const dim = (s.plan.dimensions || []).find((d) => d.id === k)
      ctx.toast(dim?.status === 'Agreed' ? `${dim.title} Agreed · Brief v${dim.agreedVersion}` : `${res.role} agreed ${dim?.title || k}`)
    },
  }

  root.addEventListener(
    'click',
    (ev) => {
      const t = ev.target.closest('[data-action]')
      if (!t || !root.contains(t) || t.disabled) return
      actions[t.dataset.action]?.(t.dataset.k, t)
    },
    { signal }
  )
  root.addEventListener(
    'input',
    (ev) => {
      if (ev.target.dataset?.draft) l.drafts[ev.target.dataset.draft] = ev.target.value
    },
    { signal }
  )
  root.addEventListener(
    'change',
    (ev) => {
      if (ev.target.dataset?.draft) l.drafts[ev.target.dataset.draft] = ev.target.value
    },
    { signal }
  )
  root.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key === 'Escape' && l.panel && !document.querySelector('dialog[open]')) {
        ev.preventDefault()
        close()
      }
    },
    { signal }
  )
  window.addEventListener('uxchange', () => refresh(), { signal })

  paint()
  drawPanel()
  if (l.view) transform()
  else fit()
  if (routeChanged && G.nodes[l.panel]) requestAnimationFrame(() => !signal.aborted && center(l.panel))
}
