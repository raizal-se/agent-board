// v4-neon prototype · app.js
// Single-record shell, 4-step lens spine, scripted demos (Newcomer + Material Change),
// role switcher, scenario presets, and Inspector/History drawer.

import {
  PEOPLE,
  createScenario,
  deriveClarity,
  toggleSourceVerify,
  addScratchNote,
  promoteScratchNote,
  pullExistingKnowledge,
  draftFromGather,
  promoteAssumptionToGap,
  setDepth,
  moveScopeItem,
  editCriterionText,
  resolveQuestion,
  assumeQuestion,
  deferQuestion,
  reopenQuestion,
  raiseNewGap,
  confirmAreaClarity,
  triggerMaterialChangeDemo,
  deriveLinearContractText,
} from './store.js';
import { renderGather, esc } from './views-gather.js';
import { renderUnderstand } from './views-understand.js';
import { renderShape } from './views-shape.js';
import { renderAgree } from './views-agree.js';

const STEPS = [
  { id: 'gather', num: '1', label: 'Gather', q: 'What do we have?' },
  { id: 'understand', num: '2', label: 'Understand', q: 'What project is this?' },
  { id: 'shape', num: '3', label: 'Shape', q: 'Which path?' },
  { id: 'agree', num: '4', label: 'Agree', q: 'What is unclear?' },
];

export const DEMO_SCRIPTS = {
  newcomer: {
    id: 'newcomer',
    title: 'Demo 1: Newcomer joins (Kai)',
    beats: [
      {
        title: '1/4 · One place to see what this is and why',
        text: 'Kai joins mid-planning and opens Understand. In one view, he sees the v2.6.0 "For you 3" screenshot beside the live desired list, why now (17 Dec rehearsal), and what is Known versus Assumed.',
        apply(s) {
          s.viewer = 'Kai';
          s.step = 'understand';
          s.selectedNodeId = null;
        },
      },
      {
        title: '2/4 · Prove understanding by applying the plan',
        text: 'Scroll to "Check understanding by applying the plan" below and pick an answer. Understanding is shown by applying the plan to a concrete case, not by signing a long document.',
        apply(s) {
          s.viewer = 'Kai';
          s.step = 'understand';
          s.selectedNodeId = null;
        },
      },
      {
        title: '3/4 · Trace relations and rejected dead ends visually',
        text: 'On Shape, C3 is highlighted on the live Path Map. Dashed amber lines point straight to U12 (the open badge unit), while D08 shows why "mark as read" (#300) was already tried and reverted.',
        apply(s) {
          s.viewer = 'Kai';
          s.step = 'shape';
          s.selectedNodeId = 'C3';
        },
      },
      {
        title: '4/4 · See only what is still unclear',
        text: 'In Agree, Kai sees the two unresolved gaps (U12 and U14) and each area check. Everything settled is quiet; everything unclear stands in the centre.',
        apply(s) {
          s.viewer = 'Kai';
          s.step = 'agree';
          s.selectedNodeId = 'U12';
        },
      },
    ],
  },
  change: {
    id: 'change',
    title: 'Demo 2: A material change arrives',
    beats: [
      {
        title: '1/3 · Product updates C2.1 mid-planning',
        text: 'You (Product) edited C2.1 to also require restoring keyboard focus on close. On Shape, ONLY C2 turns amber (v2 changed). C1 and C3 stay untouched because they did not change.',
        apply(s) {
          triggerMaterialChangeDemo(s);
          s.viewer = 'You';
          s.step = 'shape';
          s.selectedNodeId = 'C2';
        },
      },
      {
        title: '2/3 · Only affected areas are asked to re-check',
        text: 'Switching to Ines (Design, which owns C2): Agree shows an inline word diff on Design and Engineering only. QA (which covers C1 and C3) is unaffected and stays clear.',
        apply(s) {
          triggerMaterialChangeDemo(s);
          s.viewer = 'Ines';
          s.step = 'agree';
          s.selectedNodeId = null;
        },
      },
      {
        title: '3/3 · Scoped confirmation without re-signing the whole plan',
        text: 'Try clicking "Still clear for my area" on Design\'s card (right column), then switch to Theo (Engineering) to clear C2 without touching C1 or C3.',
        apply(s) {
          triggerMaterialChangeDemo(s);
          s.viewer = 'Ines';
          s.step = 'agree';
          s.selectedNodeId = null;
        },
      },
    ],
  },
};

function renderDemoBar(state) {
  if (!state.demo) return '';
  const script = DEMO_SCRIPTS[state.demo.id];
  if (!script) return '';
  const beat = script.beats[state.demo.beat];
  const isFirst = state.demo.beat === 0;
  const isLast = state.demo.beat === script.beats.length - 1;
  return `
    <div class="demo-bar" role="region" aria-label="${esc(script.title)}">
      <div class="demo-bar-copy">
        <span class="demo-kicker">${esc(script.title)} · ${esc(beat.title)}</span>
        <p>${esc(beat.text)}</p>
      </div>
      <div class="demo-bar-controls">
        <button type="button" class="btn btn-xs btn-secondary" data-action="demo-prev" ${isFirst ? 'disabled' : ''}>Back</button>
        ${
          isLast
            ? `<button type="button" class="btn btn-xs btn-primary" data-action="demo-close">Finish demo</button>`
            : `<button type="button" class="btn btn-xs btn-primary" data-action="demo-next">Next beat</button>`
        }
        <button type="button" class="btn btn-xs btn-ghost" data-action="demo-close" aria-label="Close demo guide">Dismiss</button>
      </div>
    </div>
  `;
}

function renderDrawer(state) {
  if (!state.inspector) return '';
  const { kind, id } = state.inspector;
  let title = 'Record history';
  let body = '';

  if (kind === 'history') {
    title = `Append-only history (${state.history.length})`;
    body = `
      <p class="drawer-sub">Every edit, decision, assumption, and area check lives in one timeline.</p>
      <ul class="history-list">
        ${state.history
          .map(
            (h) => `
          <li class="history-item">
            <div class="history-meta">
              <span class="tag tag-neutral">${esc(h.kind)}</span>
              <span>${esc(h.by)} · ${esc(h.at)}</span>
            </div>
            <p class="history-text">${esc(h.text)}</p>
            ${h.detail ? `<p class="history-detail">${esc(h.detail)}</p>` : ''}
          </li>`
          )
          .join('')}
      </ul>
    `;
  } else if (kind === 'source') {
    const src = state.sources.find((x) => x.id === id);
    if (src) {
      title = src.title;
      body = `
        <div class="drawer-meta">
          <span class="tag tag-origin">${esc(src.kind)}</span>
          <span class="tag ${src.verified ? 'tag-clear' : 'tag-warn'}">${src.verified ? `Verified (${esc(src.verifiedBy || 'Team')})` : 'Unchecked'}</span>
        </div>
        <p class="drawer-path"><code>${esc(src.path)}</code> · added by ${esc(src.by)} (${esc(src.at)})</p>
        ${src.image ? `<img class="drawer-img" src="${esc(src.image)}" alt="${esc(src.title)}" width="420" height="240" />` : ''}
        ${src.codeSnippet ? `<pre class="code-evidence"><code>${esc(src.codeSnippet)}</code></pre>` : ''}
        <p class="drawer-copy">${esc(src.facts)}</p>
        ${src.unverifiedNote ? `<div class="unverified-banner"><strong>Unchecked:</strong> ${esc(src.unverifiedNote)}</div>` : ''}
        <div class="drawer-actions">
          <button type="button" class="btn btn-sm btn-secondary" data-action="toggle-verify" data-id="${esc(src.id)}">${src.verified ? 'Mark unchecked' : 'Verify source'}</button>
          <button type="button" class="btn btn-sm btn-ghost" data-action="go-step" data-step="gather">Open in Gather</button>
        </div>
      `;
    }
  } else if (kind === 'pillar') {
    const p = state.pillars.find((x) => x.id === id);
    if (p) {
      title = `${p.id} · ${p.title}`;
      body = `
        <div class="drawer-meta">
          <span class="tag tag-neutral">Version v${p.version}</span>
          ${p.areas.map((a) => `<span class="tag tag-neutral">${esc(a)}</span>`).join('')}
        </div>
        <p class="drawer-copy">${esc(p.summary)}</p>
        ${p.diffBefore ? `<div class="unverified-banner"><strong>Last change (${esc(p.lastChangedBy)}):</strong> ${esc(p.diffBefore)} -> ${esc(p.diffAfter)}</div>` : ''}
        <div class="drawer-actions">
          <button type="button" class="btn btn-sm btn-primary" data-action="go-step" data-step="agree">Check clarity in Agree</button>
        </div>
      `;
    }
  } else if (kind === 'decision') {
    const d = state.decisions.find((x) => x.id === id);
    if (d) {
      title = `${d.id} · ${d.title}`;
      body = `
        <p class="drawer-sub">Settled by ${esc(d.by)} at ${esc(d.at)} · serves ${esc(d.pillar)}</p>
        <div class="decision-chosen"><span class="choice-label is-chosen">Chosen</span><p>${esc(d.chosen)}</p></div>
        <div class="decision-rejected"><span class="choice-label is-rejected">Rejected</span><ul>${d.rejected.map((r) => `<li><strong>${esc(r.option)}:</strong> ${esc(r.why)}</li>`).join('')}</ul></div>
      `;
    }
  } else if (kind === 'criterion') {
    const c = state.criteria.find((x) => x.id === id);
    if (c) {
      title = `${c.id} (${c.env})`;
      body = `
        <p class="drawer-copy">${esc(c.text)}</p>
        <p class="drawer-sub"><strong>Concrete example:</strong> ${esc(c.example)}</p>
      `;
    }
  }

  return `
    <div class="drawer-backdrop" data-action="close-drawer">
      <aside class="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="drawer-title" data-stop="true">
        <div class="drawer-head">
          <h2 id="drawer-title">${esc(title)}</h2>
          <button type="button" class="btn btn-xs btn-ghost" data-action="close-drawer" aria-label="Close inspector">Close</button>
        </div>
        <div class="drawer-body">${body}</div>
      </aside>
    </div>
  `;
}

export function renderApp(state, ui) {
  const clarity = deriveClarity(state);

  let mainHtml = '';
  if (state.step === 'gather') mainHtml = renderGather(state, ui);
  else if (state.step === 'understand') mainHtml = renderUnderstand(state, ui);
  else if (state.step === 'shape') mainHtml = renderShape(state, ui);
  else mainHtml = renderAgree(state, ui);

  return `
    <div class="app-shell">
      <header class="top-header">
        <div class="header-left">
          <span class="brand-mark" aria-hidden="true">AB</span>
          <div class="epic-ident">
            <div class="epic-name">${esc(state.epic.title)}</div>
            <div class="epic-meta">One shared record · ${esc(state.now)} · Tasks live in Linear</div>
          </div>
        </div>

        <div class="header-controls">
          <div class="demo-triggers" role="group" aria-label="Scripted walkthroughs">
            <button type="button" class="btn btn-xs ${state.demo?.id === 'newcomer' ? 'btn-primary' : 'btn-secondary'}" data-action="start-demo" data-demo="newcomer">
              Demo: Newcomer
            </button>
            <button type="button" class="btn btn-xs ${state.demo?.id === 'change' ? 'btn-primary' : 'btn-secondary'}" data-action="start-demo" data-demo="change">
              Demo: Change arrives
            </button>
          </div>

          <label class="inline-select">
            <span class="select-caption">View as</span>
            <select aria-label="View as teammate" data-select="viewer">
              ${PEOPLE.map((p) => `<option value="${esc(p.id)}" ${state.viewer === p.id ? 'selected' : ''}>${esc(p.name)} · ${esc(p.area)}</option>`).join('')}
            </select>
          </label>

          <label class="inline-select">
            <span class="select-caption">State</span>
            <select aria-label="Load scenario state" data-select="scenario">
              <option value="planning" ${state.scenario === 'planning' ? 'selected' : ''}>Mid-planning</option>
              <option value="empty" ${state.scenario === 'empty' ? 'selected' : ''}>Fresh start</option>
              <option value="clear" ${state.scenario === 'clear' ? 'selected' : ''}>Clear for Linear</option>
            </select>
          </label>

          <button type="button" class="btn btn-xs btn-ghost" data-action="open-history">
            History (${state.history.length})
          </button>
        </div>
      </header>

      <nav class="step-spine" aria-label="Planning steps">
        <div class="step-spine-inner" role="tablist" aria-label="Epic planning lenses">
          ${STEPS.map((st) => {
            const active = state.step === st.id;
            const sig = clarity.stepSignals[st.id];
            const isReadyAgree = st.id === 'agree' && clarity.readyForLinear;
            const isWarnAgree = st.id === 'agree' && clarity.hasShape && !clarity.readyForLinear;
            return `
              <button
                type="button"
                role="tab"
                aria-selected="${active}"
                class="step-tab ${active ? 'is-active' : ''} ${isReadyAgree ? 'is-clear' : ''} ${isWarnAgree ? 'is-warn' : ''}"
                data-action="go-step"
                data-step="${st.id}"
              >
                <span class="step-num">${st.num}</span>
                <span class="step-tab-body">
                  <span class="step-tab-top">
                    <strong>${st.label}</strong>
                    <span class="step-signal ${isReadyAgree ? 'sig-clear' : isWarnAgree ? 'sig-warn' : ''}">${esc(sig)}</span>
                  </span>
                  <span class="step-tab-q">${esc(st.q)}</span>
                </span>
              </button>
            `;
          }).join('')}
        </div>
      </nav>

      ${renderDemoBar(state)}

      ${
        ui.toast
          ? `<div class="receipt-bar" role="status">
              <span>${esc(ui.toast)}</span>
              <button type="button" class="btn btn-xs btn-ghost" data-action="dismiss-toast" aria-label="Dismiss notice">Dismiss</button>
            </div>`
          : ''
      }

      <main id="main-content" class="main-stage" tabindex="-1">
        ${mainHtml}
      </main>

      ${renderDrawer(state)}
    </div>
  `;
}

// ---------------------------------------------------------------- Browser boot (guarded so Node tests can import renderApp)

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const params = new URLSearchParams(window.location.search);
  const initialScenario = ['planning', 'empty', 'clear'].includes(params.get('scenario'))
    ? params.get('scenario')
    : 'planning';
  let state = createScenario(initialScenario);

  if (params.get('viewer') && PEOPLE.some((p) => p.id === params.get('viewer'))) {
    state.viewer = params.get('viewer');
  }
  if (['gather', 'understand', 'shape', 'agree'].includes(params.get('step'))) {
    state.step = params.get('step');
  }

  const ui = {
    gatherFilter: 'all',
    kbQuery: '',
    editingCritId: null,
    gapMode: {},
    showLinearExport: false,
    copiedLinear: false,
    showRaiseGap: false,
    toast: '',
  };

  const root = document.getElementById('app');
  const live = document.getElementById('live');

  function announce(msg) {
    if (live) {
      live.textContent = '';
      window.setTimeout(() => {
        live.textContent = msg;
      }, 20);
    }
  }

  function render() {
    const activeEl = document.activeElement;
    const preserveId = activeEl && activeEl.id && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA') ? activeEl.id : null;
    const selStart = preserveId && typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null;

    root.innerHTML = renderApp(state, ui);

    if (preserveId) {
      const next = document.getElementById(preserveId);
      if (next) {
        next.focus();
        if (selStart !== null && typeof next.setSelectionRange === 'function') {
          next.setSelectionRange(selStart, selStart);
        }
      }
    }
  }

  function setToast(msg) {
    ui.toast = msg;
    announce(msg);
  }

  function runDemoBeat(demoId, beatIdx) {
    const script = DEMO_SCRIPTS[demoId];
    if (!script) return;
    const idx = Math.max(0, Math.min(script.beats.length - 1, beatIdx));
    state.demo = { id: demoId, beat: idx };
    script.beats[idx].apply(state);
    ui.toast = '';
    render();
    announce(`${script.title}: ${script.beats[idx].title}`);
  }

  root.addEventListener('click', (e) => {
    const stop = e.target.closest('[data-stop="true"]');
    const btn = e.target.closest('[data-action]');
    if (!btn) {
      if (e.target.classList.contains('drawer-backdrop') && !stop) {
        state.inspector = null;
        render();
      }
      return;
    }

    const action = btn.dataset.action;
    if (action === 'go-step') {
      state.step = btn.dataset.step;
      state.inspector = null;
      ui.editingCritId = null;
      render();
      announce(`Opened ${state.step}`);
      return;
    }
    if (action === 'jump-node') {
      state.step = btn.dataset.step;
      state.selectedNodeId = btn.dataset.node || null;
      state.inspector = null;
      render();
      if (btn.dataset.node && state.step === 'agree') {
        const el = document.getElementById(`gap-${btn.dataset.node}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    if (action === 'gather-filter') {
      ui.gatherFilter = btn.dataset.filter;
      render();
      return;
    }
    if (action === 'toggle-verify') {
      const src = toggleSourceVerify(state, btn.dataset.id, state.viewer);
      if (src) setToast(`${src.verified ? 'Verified' : 'Marked unchecked'}: ${src.title}`);
      render();
      return;
    }
    if (action === 'pull-kb') {
      const pulled = pullExistingKnowledge(state, btn.dataset.id, state.viewer);
      if (pulled) setToast(`Pulled "${pulled.title}" into Gather sources.`);
      render();
      return;
    }
    if (action === 'promote-scratch') {
      const res = promoteScratchNote(state, btn.dataset.id, btn.dataset.mode, state.viewer);
      if (res) {
        setToast(
          btn.dataset.mode === 'gap'
            ? `Turned thinking note into open gap ${res.id} in Agree.`
            : 'Promoted thinking note into Gather sources (marked unchecked).'
        );
      }
      render();
      return;
    }
    if (action === 'draft-from-gather') {
      if (draftFromGather(state, state.viewer)) {
        state.step = 'understand';
        setToast("Theo's agent drafted the Story, 3 Shape pillars, and 2 open gaps from Gather.");
        render();
      }
      return;
    }
    if (action === 'answer-explain') {
      state.explainCheck = {
        answered: true,
        choice: btn.dataset.choice,
        correct: btn.dataset.correct === 'true',
      };
      render();
      announce(state.explainCheck.correct ? 'Correct application of the plan.' : 'Check the feedback for why that differs from the plan.');
      return;
    }
    if (action === 'challenge-assumption') {
      const q = promoteAssumptionToGap(state, btn.dataset.id, state.viewer);
      if (q) {
        state.step = 'agree';
        state.selectedNodeId = q.id;
        setToast(`Moved assumption into Agree as open gap ${q.id}.`);
        render();
      }
      return;
    }
    if (action === 'select-node') {
      const id = btn.dataset.id;
      state.selectedNodeId = state.selectedNodeId === id || !id ? null : id;
      render();
      return;
    }
    if (action === 'set-depth') {
      if (setDepth(state, btn.dataset.depth, state.viewer)) {
        setToast(`Planning depth set to ${btn.dataset.depth}. Agree requirements updated.`);
        render();
      }
      return;
    }
    if (action === 'move-scope') {
      if (moveScopeItem(state, btn.dataset.id, btn.dataset.from, btn.dataset.to, '', state.viewer)) {
        setToast(`Moved scope item to "${btn.dataset.to}". Affected pillar flagged for re-check in Agree.`);
        render();
      }
      return;
    }
    if (action === 'start-edit-crit') {
      ui.editingCritId = btn.dataset.id;
      render();
      return;
    }
    if (action === 'cancel-edit-crit') {
      ui.editingCritId = null;
      render();
      return;
    }
    if (action === 'gap-mode') {
      ui.gapMode[btn.dataset.id] = btn.dataset.mode;
      render();
      return;
    }
    if (action === 'preview-gap-option') {
      const q = state.questions.find((x) => x.id === btn.dataset.id);
      if (q) {
        q.previewOption = btn.dataset.opt;
        render();
      }
      return;
    }
    if (action === 'decide-gap') {
      if (resolveQuestion(state, btn.dataset.id, btn.dataset.opt, state.viewer)) {
        setToast(`Settled ${btn.dataset.id}. Story, Shape, and Agree updated from one record.`);
        render();
      }
      return;
    }
    if (action === 'reopen-gap') {
      if (reopenQuestion(state, btn.dataset.id, state.viewer)) {
        setToast(`Reopened ${btn.dataset.id} in Agree.`);
        render();
      }
      return;
    }
    if (action === 'toggle-linear-export') {
      ui.showLinearExport = !ui.showLinearExport;
      ui.copiedLinear = false;
      render();
      return;
    }
    if (action === 'copy-linear') {
      const txt = deriveLinearContractText(state);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).catch(() => {});
      }
      ui.copiedLinear = true;
      setToast('Plan Contract summary copied for Linear.');
      render();
      return;
    }
    if (action === 'toggle-raise-gap') {
      ui.showRaiseGap = !ui.showRaiseGap;
      render();
      return;
    }
    if (action === 'switch-viewer') {
      state.viewer = btn.dataset.viewer;
      setToast(`Now viewing as ${state.viewer}.`);
      render();
      return;
    }
    if (action === 'inspect-item') {
      state.inspector = { kind: btn.dataset.kind, id: btn.dataset.id };
      render();
      return;
    }
    if (action === 'open-history') {
      state.inspector = { kind: 'history', id: 'all' };
      render();
      return;
    }
    if (action === 'close-drawer') {
      state.inspector = null;
      render();
      return;
    }
    if (action === 'dismiss-toast') {
      ui.toast = '';
      render();
      return;
    }
    if (action === 'start-demo') {
      const demoId = btn.dataset.demo;
      state = createScenario('planning');
      ui.showLinearExport = false;
      ui.showRaiseGap = false;
      runDemoBeat(demoId, 0);
      return;
    }
    if (action === 'demo-prev' && state.demo) {
      runDemoBeat(state.demo.id, state.demo.beat - 1);
      return;
    }
    if (action === 'demo-next' && state.demo) {
      runDemoBeat(state.demo.id, state.demo.beat + 1);
      return;
    }
    if (action === 'demo-close') {
      state.demo = null;
      render();
      return;
    }
  });

  root.addEventListener('input', (e) => {
    if (e.target.dataset.input === 'kb-query') {
      ui.kbQuery = e.target.value;
      render();
    }
  });

  root.addEventListener('change', (e) => {
    if (e.target.dataset.select === 'viewer') {
      state.viewer = e.target.value;
      setToast(`Switched view to ${state.viewer}.`);
      render();
      return;
    }
    if (e.target.dataset.select === 'scenario') {
      state = createScenario(e.target.value);
      ui.showLinearExport = false;
      ui.showRaiseGap = false;
      ui.editingCritId = null;
      setToast(`Loaded "${e.target.value}" scenario.`);
      render();
    }
  });

  root.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-form]');
    if (!form) return;
    e.preventDefault();
    const fd = new FormData(form);
    const kind = form.dataset.form;

    if (kind === 'scratch') {
      const note = addScratchNote(state, fd.get('note'), state.viewer);
      if (note) {
        setToast('Dropped note into freeform thinking space (not in the plan yet).');
        render();
      }
      return;
    }
    if (kind === 'edit-crit') {
      const ok = editCriterionText(state, form.dataset.id, fd.get('text'), state.viewer);
      ui.editingCritId = null;
      if (ok) {
        setToast(`Saved ${form.dataset.id}. Affected pillar bumped version; unaffected pillars stay clear.`);
      }
      render();
      return;
    }
    if (kind === 'assume-gap') {
      const ok = assumeQuestion(
        state,
        form.dataset.id,
        fd.get('owner'),
        fd.get('assumption'),
        fd.get('trigger'),
        state.viewer
      );
      if (ok) {
        setToast(`Recorded working assumption on ${form.dataset.id} with named owner ${fd.get('owner')}.`);
        render();
      }
      return;
    }
    if (kind === 'defer-gap') {
      const ok = deferQuestion(state, form.dataset.id, fd.get('reason'), state.viewer);
      if (ok) {
        setToast(`Deferred ${form.dataset.id} to Later in the Scope fence.`);
        render();
      }
      return;
    }
    if (kind === 'raise-gap') {
      const addressed = String(fd.get('addressedTo') || 'You');
      const person = PEOPLE.find((p) => p.id === addressed) || PEOPLE[0];
      const q = raiseNewGap(state, {
        title: fd.get('title'),
        pillar: fd.get('pillar'),
        addressedTo: addressed,
        area: person.area,
        by: state.viewer,
      });
      if (q) {
        ui.showRaiseGap = false;
        setToast(`Added open gap ${q.id} for ${person.name} (${person.area}).`);
        render();
      }
      return;
    }
    if (kind === 'confirm-area') {
      const area = form.dataset.area;
      if (confirmAreaClarity(state, area, state.viewer, String(fd.get('note') || ''))) {
        setToast(`${state.viewer} confirmed clarity for ${area}.`);
        render();
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.inspector) {
        state.inspector = null;
        render();
      } else if (ui.editingCritId) {
        ui.editingCritId = null;
        render();
      } else if (ui.showRaiseGap) {
        ui.showRaiseGap = false;
        render();
      }
    }
  });

  render();
}
