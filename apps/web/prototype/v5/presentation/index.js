// Brief slide mode — reusable presenting, presenter console, and PPTX export
// Scoped under .ux-presentation
import { raiseUnclearItem } from '../sample.js'

export function fmtTimer(sec) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function buildPptxSequence(slides) {
  return (slides || []).map((slide, idx) => ({
    num: idx + 1,
    sourceId: slide.id,
    sectionId: slide.sectionId || '',
    title: slide.title || '',
    kicker: slide.kicker || '',
    bullets: Array.isArray(slide.bullets) ? [...slide.bullets] : [],
    body: slide.body || '',
    kind: slide.kind || 'Section slide',
  }))
}

export function mountSlideMode(root, ctx, opts = {}) {
  const esc = typeof ctx.esc === 'function' ? ctx.esc : (s) => String(s ?? '')
  const icon = typeof ctx.icon === 'function' ? ctx.icon : () => ''
  const toast = typeof ctx.toast === 'function' ? ctx.toast : () => {}
  const setFullscreen = typeof ctx.fullscreen === 'function' ? ctx.fullscreen : () => {}
  const onExit = typeof opts.onExit === 'function' ? opts.onExit : () => {}
  const getSlides = typeof opts.getSlides === 'function' ? opts.getSlides : () => opts.slides || []
  const getMeta = typeof opts.getMeta === 'function' ? opts.getMeta : () => opts.meta || { title: 'Brief', version: 1 }

  const local = {
    mode: opts.initialMode || 'present', // 'present' | 'presenter'
    index: Math.max(0, Number(opts.initialIndex || 0)),
    overviewOpen: false,
    exportOpen: false,
    askOpen: false,
    askDraft: '',
    timerSec: 0,
    timerRunning: false,
  }

  let timerHandle = null
  const ac = new AbortController()
  const signal = ac.signal

  function openCountFor(slide) {
    if (!slide?.sectionId) return 0
    return (ctx.state?.items || []).filter(
      (it) => it.sectionId === slide.sectionId && it.status === 'Blocks'
    ).length
  }

  function syncTimer() {
    if (local.mode === 'presenter' && local.timerRunning && !timerHandle) {
      timerHandle = setInterval(() => {
        local.timerSec += 1
        const el = root.querySelector('.pres-timer-readout')
        if (el) el.textContent = fmtTimer(local.timerSec)
      }, 1000)
    } else if ((!local.timerRunning || local.mode !== 'presenter') && timerHandle) {
      clearInterval(timerHandle)
      timerHandle = null
    }
  }

  function currentSlides() {
    const list = getSlides()
    if (!list.length) return [{ id: 'empty', sectionId: '', kicker: 'Brief', title: 'No slides available', subtitle: '', bullets: [], body: '' }]
    if (local.index >= list.length) local.index = list.length - 1
    if (local.index < 0) local.index = 0
    return list
  }

  function renderSlideStage(slide, slides, idx) {
    const meta = getMeta()
    const openCount = openCountFor(slide)
    const bulletsHtml =
      Array.isArray(slide.bullets) && slide.bullets.length
        ? `<ul class="pres-bullets">${slide.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
        : ''
    const bodyHtml = slide.body ? `<p class="pres-slide-prose">${esc(slide.body)}</p>` : ''
    return `<div class="pres-slide" data-slide-stage="${esc(slide.id)}" data-section-id="${esc(slide.sectionId || '')}">
      <div class="pres-slide-accent-bar"></div>
      <div class="pres-slide-header">
        <div>
          ${slide.kicker ? `<div class="pres-slide-kicker">${esc(slide.kicker)}</div>` : ''}
          <h2 class="pres-slide-title pres-stage-title">${esc(slide.title)}</h2>
          ${slide.subtitle ? `<p class="pres-slide-subtitle pres-stage-subtitle">${esc(slide.subtitle)}</p>` : ''}
        </div>
        <div class="pres-brand-mark">
          <span class="pres-q-count" data-slide-q-count="${esc(slide.id)}">${openCount} open question${openCount === 1 ? '' : 's'}</span>
          <span>Agent Board</span>
        </div>
      </div>
      <div class="pres-slide-body">
        ${bodyHtml}
        ${bulletsHtml}
      </div>
      <div class="pres-slide-footer">
        <span>${esc(meta.title || 'Brief')} · v${esc(meta.version || 1)}</span>
        <span>Slide ${idx + 1} / ${slides.length}</span>
      </div>
    </div>`
  }

  function renderAskBar(slide) {
    if (!local.askOpen) return ''
    return `<form class="pres-ask-form" data-action="submit-question">
      <input type="text" class="pres-ask-input" name="question" value="${esc(local.askDraft)}" placeholder="Raise a question on ${esc(slide.title)} (attaches as Blocks)…" aria-label="Raise a question on this slide" autocomplete="off">
      <button type="submit" class="btn primary">Raise question</button>
      <button type="button" class="btn" data-action="close-ask">Cancel</button>
    </form>`
  }

  function renderExportDrawer(slides) {
    if (!local.exportOpen) return ''
    const seq = buildPptxSequence(slides)
    const meta = getMeta()
    return `<div class="pres-modal-backdrop" data-action="close-export-backdrop">
      <div class="pres-drawer" role="dialog" aria-label="Export to PowerPoint">
        <div class="pres-drawer-head">
          <div>
            <strong>Export .pptx</strong>
            <div class="muted" style="font-size:12px;">${seq.length} slides from Brief v${esc(meta.version || 1)} · audience content only</div>
          </div>
          <button type="button" class="btn pres-btn-sm" data-action="close-export">${icon('close')} Close</button>
        </div>
        <div class="pres-drawer-body">
          <div class="pres-pptx-list">
            ${seq
              .map(
                (item) => `<div class="pres-pptx-card">
                  <div class="pres-pptx-thumb">Slide ${item.num}</div>
                  <div>
                    <strong style="font-size:13px;">${esc(item.title)}</strong>
                    <div class="muted" style="font-size:12px;">${esc(item.kicker || item.kind)}</div>
                  </div>
                </div>`
              )
              .join('')}
          </div>
        </div>
        <div class="pres-drawer-foot">
          <button type="button" class="btn" data-action="close-export">Cancel</button>
          <button type="button" class="btn primary" data-action="confirm-pptx">Export .pptx (${seq.length} slides)</button>
        </div>
      </div>
    </div>`
  }

  function renderPresent(slides, slide, idx) {
    return `<div class="pres-present-wrap">
      ${
        local.overviewOpen
          ? `<div class="pres-overview-grid" aria-label="Slide overview">
              ${slides
                .map(
                  (s, i) => `<button type="button" class="pres-overview-tile ${i === idx ? 'active' : ''}" data-action="jump-slide" data-slide-index="${i}">
                    <span class="eyebrow">Slide ${i + 1}</span>
                    <strong style="font-size:13px;">${esc(s.title)}</strong>
                    ${s.kicker ? `<span style="font-size:11px;color:#a3aba2;">${esc(s.kicker)}</span>` : ''}
                  </button>`
                )
                .join('')}
            </div>`
          : renderSlideStage(slide, slides, idx)
      }
      <div class="pres-present-bar" role="toolbar" aria-label="Presentation controls">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn" data-action="nav-slide" data-dir="-1" ${idx === 0 ? 'disabled title="First slide"' : ''}>${icon('left')} Prev</button>
          <span style="font-size:13px;font-weight:600;">${idx + 1} / ${slides.length}</span>
          <button type="button" class="btn" data-action="nav-slide" data-dir="1" ${idx >= slides.length - 1 ? 'disabled title="Last slide"' : ''}>Next ${icon('right')}</button>
          <button type="button" class="btn" aria-pressed="${local.overviewOpen ? 'true' : 'false'}" data-action="toggle-overview">${local.overviewOpen ? 'Back to slide' : 'Overview (G)'}</button>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn" data-action="toggle-ask" aria-pressed="${local.askOpen ? 'true' : 'false'}">Raise question</button>
          <button type="button" class="btn" data-action="open-export">Export .pptx</button>
          <button type="button" class="btn" data-action="enter-presenter">Presenter view (P)</button>
          <button type="button" class="btn primary" data-action="exit-present">Exit (Esc)</button>
        </div>
      </div>
      ${renderAskBar(slide)}
      ${renderExportDrawer(slides)}
    </div>`
  }

  function renderPresenterConsole(slides, slide, idx) {
    const nextSlide = slides[idx + 1] || null
    const meta = getMeta()
    return `<div class="pres-dual-shell">
      <div class="pres-dual-top">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <strong>Presenter view</strong>
          <span class="pres-pill ok">Brief v${esc(meta.version || 1)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn" data-action="open-export">Export .pptx</button>
          <button type="button" class="btn" data-action="enter-present">Audience view (P)</button>
          <button type="button" class="btn primary" data-action="exit-present">Exit (Esc)</button>
        </div>
      </div>
      <div class="pres-dual-grid">
        <div class="pres-dual-pane">
          <div class="pres-pane-badge">
            <span class="pres-pill ok">Audience display</span>
          </div>
          ${renderSlideStage(slide, slides, idx)}
          <div class="pres-present-bar">
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" class="btn" data-action="nav-slide" data-dir="-1" ${idx === 0 ? 'disabled title="First slide"' : ''}>Prev</button>
              <span style="font-size:13px;font-weight:600;">Slide ${idx + 1} / ${slides.length}</span>
              <button type="button" class="btn" data-action="nav-slide" data-dir="1" ${idx >= slides.length - 1 ? 'disabled title="Last slide"' : ''}>Next</button>
            </div>
          </div>
        </div>
        <aside class="pres-dual-pane" aria-label="Presenter tools">
          <div class="pres-pane-badge">
            <span class="pres-pill">Presenter</span>
          </div>
          <div class="pres-private-box">
            <div class="pres-timer-row">
              <div>
                <div class="eyebrow" style="color:#a3aba2;">Elapsed time</div>
                <div class="pres-timer-readout">${fmtTimer(local.timerSec)}</div>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn" data-action="timer-toggle">${local.timerRunning ? 'Pause' : 'Start'}</button>
                <button type="button" class="btn" data-action="timer-reset">Reset</button>
              </div>
            </div>
          </div>
          <div class="pres-private-box">
            <div class="eyebrow" style="color:#a3aba2;">Raise a question on this section</div>
            <form class="pres-ask-form is-inline" data-action="submit-question">
              <input type="text" class="pres-ask-input" name="question" value="${esc(local.askDraft)}" placeholder="Question for ${esc(slide.title)}…" aria-label="Raise a question on this slide" autocomplete="off">
              <button type="submit" class="btn primary">Raise</button>
            </form>
          </div>
          <div class="pres-private-box">
            <div class="eyebrow" style="color:#a3aba2;">Up next</div>
            ${
              nextSlide
                ? `<div><strong style="font-size:13px;">${esc(nextSlide.title)}</strong>${nextSlide.kicker ? `<div style="font-size:12px;color:#a3aba2;margin-top:2px;">${esc(nextSlide.kicker)}</div>` : ''}</div>`
                : `<div style="font-size:12px;color:#a3aba2;">Final slide</div>`
            }
          </div>
        </aside>
      </div>
      ${renderExportDrawer(slides)}
    </div>`
  }

  function render() {
    const slides = currentSlides()
    const slide = slides[local.index]
    root.classList.add('ux-presentation')
    root.classList.toggle('is-present', local.mode === 'present')
    root.classList.toggle('is-presenter', local.mode === 'presenter')
    setFullscreen(true, { hideExitPill: true })
    root.innerHTML =
      local.mode === 'presenter'
        ? renderPresenterConsole(slides, slide, local.index)
        : renderPresent(slides, slide, local.index)
    syncTimer()
  }

  function stepSlide(dir) {
    const slides = currentSlides()
    const nextIdx = Math.max(0, Math.min(slides.length - 1, local.index + dir))
    if (nextIdx !== local.index) {
      local.index = nextIdx
      local.overviewOpen = false
      render()
    }
  }

  function exit() {
    destroy()
    onExit()
  }

  function destroy() {
    if (timerHandle) {
      clearInterval(timerHandle)
      timerHandle = null
    }
    ac.abort()
    setFullscreen(false)
  }

  root.addEventListener(
    'click',
    (e) => {
      if (e.target.matches('[data-action="close-export-backdrop"]')) {
        local.exportOpen = false
        render()
        return
      }
      const btn = e.target.closest('[data-action]')
      if (!btn || btn.disabled) return
      const action = btn.dataset.action
      if (action === 'nav-slide') {
        stepSlide(Number(btn.dataset.dir || 0))
      } else if (action === 'jump-slide') {
        local.index = Number(btn.dataset.slideIndex || 0)
        local.overviewOpen = false
        render()
      } else if (action === 'toggle-overview') {
        local.overviewOpen = !local.overviewOpen
        render()
      } else if (action === 'enter-presenter') {
        local.mode = 'presenter'
        local.overviewOpen = false
        render()
      } else if (action === 'enter-present') {
        local.mode = 'present'
        render()
      } else if (action === 'timer-toggle') {
        local.timerRunning = !local.timerRunning
        render()
      } else if (action === 'timer-reset') {
        local.timerSec = 0
        local.timerRunning = false
        render()
      } else if (action === 'toggle-ask') {
        local.askOpen = !local.askOpen
        render()
        if (local.askOpen) root.querySelector('.pres-ask-input')?.focus()
      } else if (action === 'close-ask') {
        local.askOpen = false
        local.askDraft = ''
        render()
      } else if (action === 'open-export') {
        local.exportOpen = true
        render()
      } else if (action === 'close-export') {
        local.exportOpen = false
        render()
      } else if (action === 'confirm-pptx') {
        const count = buildPptxSequence(currentSlides()).length
        local.exportOpen = false
        render()
        toast(`Exported ${count} slides to PowerPoint (.pptx)`)
      } else if (action === 'exit-present') {
        exit()
      }
    },
    { signal }
  )

  root.addEventListener(
    'input',
    (e) => {
      if (e.target.matches('.pres-ask-input')) local.askDraft = e.target.value
    },
    { signal }
  )

  root.addEventListener(
    'submit',
    (e) => {
      const form = e.target.closest('[data-action="submit-question"]')
      if (!form) return
      e.preventDefault()
      const text = String(form.querySelector('input[name="question"]')?.value || '').trim()
      if (!text) return
      const slides = currentSlides()
      const slide = slides[local.index]
      const targetSec = slide?.sectionId && slide.sectionId !== 's10' && slide.sectionId !== 's11' ? slide.sectionId : 's1'
      const created = raiseUnclearItem(ctx.state, {
        sectionId: targetSec,
        slideId: slide?.id || '',
        title: text,
        by: ctx.state?.viewer || 'You',
        at: ctx.state?.dates?.now || '19 Dec 10:42',
      })
      local.askDraft = ''
      local.askOpen = false
      ctx.update?.({ items: ctx.state.items })
      render()
      toast(`Raised ${created.code} (Blocks) on ${slide?.title || targetSec}`)
    },
    { signal }
  )

  window.addEventListener(
    'uxchange',
    () => {
      if (!root.isConnected) return
      render()
    },
    { signal }
  )

  window.addEventListener(
    'keydown',
    (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return
      if (e.key === 'Escape') {
        e.preventDefault()
        if (local.exportOpen) {
          local.exportOpen = false
          render()
        } else if (local.overviewOpen) {
          local.overviewOpen = false
          render()
        } else {
          exit()
        }
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault()
        stepSlide(1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        stepSlide(-1)
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault()
        local.mode = local.mode === 'presenter' ? 'present' : 'presenter'
        local.overviewOpen = false
        render()
      } else if (e.key.toLowerCase() === 'g' && local.mode === 'present') {
        e.preventDefault()
        local.overviewOpen = !local.overviewOpen
        render()
      }
    },
    { signal }
  )

  if (ctx.signal) {
    ctx.signal.addEventListener('abort', destroy, { once: true })
  }

  render()
  return { destroy, render }
}
