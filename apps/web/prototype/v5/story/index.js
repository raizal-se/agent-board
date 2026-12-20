import { roleGroupOf, updateStoryFromBrief } from '../sample.js'

const FALLBACK_ESC = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

function createHelpers(ctx) {
  return {
    esc: typeof ctx.esc === 'function' ? ctx.esc : FALLBACK_ESC,
    capture: typeof ctx.capture === 'function' ? ctx.capture : (id) => `../captures/${id}.png`,
    icon: typeof ctx.icon === 'function' ? ctx.icon : () => '',
    go: typeof ctx.go === 'function' ? ctx.go : () => {},
    update: typeof ctx.update === 'function' ? ctx.update : () => {},
    toast: typeof ctx.toast === 'function' ? ctx.toast : () => {},
  }
}

const BEFORE_MOCK_ROWS = [
  'Question on header count',
  'Question on preview rows',
  'Question on mobile drawer',
  'Question on filter order',
  'Question on badge reset',
  'Question on empty list',
  'Question on keyboard focus',
  'Question on sort order',
]

function renderBeatVisual(kind, h, scene) {
  const cap = Number.isFinite(scene?.cap) && scene.cap > 0 ? scene.cap : 3
  const total = Number.isFinite(scene?.total) && scene.total > cap ? scene.total : Math.max(15, cap + 1)
  const more = Math.max(0, total - cap)
  if (kind === 'today') {
    return `<figure class="story-visual-card">
      <div class="story-visual-frame">
        <img src="${h.esc(h.capture('ab-epic-board'))}" alt="Epic board today showing For you ${cap}">
      </div>
      <figcaption class="story-visual-body"><p class="story-visual-caption">Today: the badge stops at ${cap} and hides the rest of the queue.</p></figcaption>
    </figure>`
  }
  if (kind === 'after') {
    const beforeRows = Array.from({ length: cap }, (_, i) => BEFORE_MOCK_ROWS[i] || `Question ${i + 1}`)
    const moreLabel =
      more === 1
        ? '1 more waiting item stays out of sight.'
        : `${more} more waiting items stay out of sight.`
    return `<figure class="story-visual-card">
      <div class="story-visual-frame story-visual-diagram">
        <div class="story-ba-grid" role="img" aria-label="Before and after of the Epic board For you list">
          <div class="story-ba-pane is-before">
            <div class="story-mock-bar"><span>Epic board</span><span class="story-mock-badge is-capped">For you ${cap}</span></div>
            <ul class="story-mock-list">
              ${beforeRows.map((row) => `<li>${h.esc(row)}</li>`).join('')}
            </ul>
            <p class="story-mock-note">${h.esc(moreLabel)}</p>
          </div>
          <div class="story-ba-arrow" aria-hidden="true">→</div>
          <div class="story-ba-pane is-after">
            <div class="story-mock-bar"><span>Epic board</span><span class="story-mock-badge is-full">For you ${total}</span></div>
            <ul class="story-mock-list">
              <li><b>Sign-off waiting</b> · opens directly</li>
              <li><b>Header count question</b> · opens directly</li>
              <li><b>${Math.max(0, total - 2)} more grouped items</b> · all listed</li>
            </ul>
            <p class="story-mock-note">Every waiting item is visible until acted on.</p>
          </div>
        </div>
      </div>
      <figcaption class="story-visual-body"><p class="story-visual-caption">The same screen after: full count on the badge and every waiting item in one grouped list.</p></figcaption>
    </figure>`
  }
  return ''
}

export function mount(root, ctx) {
  const h = createHelpers(ctx)
  const signal = ctx.signal
  const state = ctx.state || {}

  function viewer() {
    return state.viewer || 'You'
  }

  function isProduct() {
    return roleGroupOf(state, viewer()) === 'Product'
  }

  function renderEmptyView() {
    return `<div class="story-topbar">
      <div class="story-scope-group">
        <span class="story-scope-badge">Story</span>
      </div>
      <div class="story-topbar-actions">
        <button type="button" class="btn primary story-btn-sm" data-action="go" data-page="workshop" data-id="">${h.icon('workshop')} Open Workshop</button>
      </div>
    </div>
    <div class="story-empty-wrap">
      <header class="story-hero">
        <div class="story-hero-meta">
          <span class="eyebrow">Agent Board · ${h.esc(state.epic?.title || 'Planning pipeline')}</span>
        </div>
        <h1 tabindex="-1">Nothing to read yet</h1>
        <p class="story-lead">Collect your materials in Workshop and generate the first Brief to create the Story.</p>
        <div class="story-hero-actions">
          <button type="button" class="btn primary" data-action="go" data-page="workshop" data-id="">${h.icon('workshop')} Open Workshop</button>
        </div>
      </header>
    </div>`
  }

  function renderNarrativeView() {
    const story = state.story
    const beats = story.beats || []
    const byId = (id) => beats.find((b) => b.id === id)
    const headline = byId('headline')
    const today = byId('today')
    const after = byId('after')
    const whyNow = byId('why-now')
    const notDoing = byId('not-doing')
    const when = byId('when')

    const isStale = Boolean(story.stale)
    const statusText = isStale ? 'Out of date' : 'Up to date'
    const basisText = isStale
      ? `Based on Brief v${story.briefVersion} · the Brief has changed since`
      : `Based on Brief v${story.briefVersion}`
    const canUpdate = isProduct()

    const openCount = (state.items || []).filter((it) => it.status === 'Blocks').length
    const openLinkLabel =
      openCount === 0
        ? '0 questions still open'
        : `${openCount} question${openCount === 1 ? '' : 's'} still open`

    const shapingTag = (beat) => (beat?.shaping ? `<div class="story-shaping">still being shaped</div>` : '')

    return `<div class="story-topbar">
      <div class="story-scope-group">
        <span class="story-pill ${isStale ? 'is-amber' : 'is-green'}">${statusText}</span>
        <span class="story-basis">${h.esc(basisText)}</span>
      </div>
      <div class="story-topbar-actions">
        ${
          canUpdate && isStale
            ? `<button type="button" class="btn primary story-btn-sm" data-action="update-story">Update Story</button>`
            : !canUpdate && isStale
              ? `<span class="ux-reason">Only Product can update the Story</span>`
              : ''
        }
        ${ctx.openHistory ? `<button type="button" class="btn story-btn-sm" data-action="history">History</button>` : ''}
        <button type="button" class="btn story-btn-sm" data-action="go" data-page="brief" data-id="">${h.icon('brief')} Open Brief</button>
      </div>
    </div>

    <div class="story-flow-wrap">
      <article class="story-narrative">
        <header class="story-headline-beat">
          <h1 tabindex="-1">${h.esc(headline?.text || 'Everyone who opens the Epic sees all the work waiting for them.')}</h1>
          ${shapingTag(headline)}
        </header>

        <div class="story-beat" data-beat="today">
          <p class="story-prose">${h.esc(today?.text || '')}</p>
          ${shapingTag(today)}
          ${renderBeatVisual('today', h, story.scene)}
        </div>

        <div class="story-beat" data-beat="after">
          <p class="story-prose">${h.esc(after?.text || '')}</p>
          ${shapingTag(after)}
          ${renderBeatVisual('after', h, story.scene)}
        </div>

        <div class="story-beat" data-beat="why-now">
          <p class="story-prose">${h.esc(whyNow?.text || '')}</p>
          ${shapingTag(whyNow)}
        </div>

        <div class="story-beat story-beat-muted" data-beat="not-doing">
          <p class="story-prose">${h.esc(notDoing?.text || '')}</p>
          ${shapingTag(notDoing)}
        </div>

        <div class="story-beat story-beat-when" data-beat="when">
          <p class="story-prose">${h.esc(when?.text || '')}</p>
          ${shapingTag(when)}
          <p class="story-open-row">
            <button type="button" class="story-open-link" data-action="go" data-page="brief" data-id="s10">${h.esc(openLinkLabel)} ${h.icon('right')}</button>
          </p>
        </div>
      </article>
    </div>`
  }

  function renderFull() {
    if (!state.brief || !state.story) {
      root.innerHTML = renderEmptyView()
      return
    }
    root.innerHTML = renderNarrativeView()
  }

  root.addEventListener(
    'click',
    (e) => {
      const btn = e.target.closest('[data-action]')
      if (!btn || btn.disabled) return
      const action = btn.dataset.action

      if (action === 'go') {
        h.go(btn.dataset.page, btn.dataset.id || '')
        return
      }

      if (action === 'history') {
        ctx.openHistory?.('story')
        return
      }

      if (action === 'update-story') {
        if (!isProduct()) return
        const ok = updateStoryFromBrief(state, { by: viewer(), at: state.dates?.now || '19 Dec 10:42' })
        if (ok) {
          h.update({ story: state.story, history: state.history })
          h.toast(`Story updated from Brief v${state.story.briefVersion}.`)
        }
      }
    },
    { signal }
  )

  window.addEventListener(
    'uxchange',
    () => {
      const prevScroll = root.scrollTop
      renderFull()
      root.scrollTop = prevScroll
    },
    { signal }
  )

  renderFull()
}
