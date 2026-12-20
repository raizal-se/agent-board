// v4-neon prototype · views-agree.js
// Step 4: Agree = Collecting clarity ("What isn't clear yet?")
// Puts open gaps centre stage with interactive concrete simulators, supports Decide / Assume with owner / Defer,
// and checks clarity per role area (revalidating ONLY affected pillars when a material change arrives).

import {
  PEOPLE,
  deriveClarity,
  getViewerPerson,
  deriveLinearContractText,
} from './store.js';
import { esc } from './views-gather.js';

function renderWordDiff(beforeText, afterText) {
  const a = String(beforeText || '').trim().split(/\s+/).filter(Boolean);
  const b = String(afterText || '').trim().split(/\s+/).filter(Boolean);
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push(esc(a[i]));
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push(`<del class="diff-del">${esc(a[i++])}</del>`);
    } else {
      out.push(`<ins class="diff-add">${esc(b[j++])}</ins>`);
    }
  }
  while (i < m) out.push(`<del class="diff-del">${esc(a[i++])}</del>`);
  while (j < n) out.push(`<ins class="diff-add">${esc(b[j++])}</ins>`);
  return out.join(' ');
}

function renderSimulator(q, selectedOpt) {
  if (q.simulator === 'badge' && selectedOpt) {
    return `
      <div class="gap-sim" aria-label="Live badge preview for ${esc(selectedOpt.label)}">
        <div class="sim-label">Live preview if you choose "${esc(selectedOpt.label)}"</div>
        <div class="sim-row">
          <div class="sim-board-pill">
            <span>Epic header</span>
            <span class="sim-badge">For you <strong>${selectedOpt.badgeTotal}</strong></span>
          </div>
          <div class="sim-breakdown">
            <span>1 Plan approval</span>
            <span>+</span>
            <span>Task with 3 questions (counts as <strong>${selectedOpt.taskContrib}</strong>)</span>
            <span>=</span>
            <strong>${selectedOpt.badgeTotal}</strong>
          </div>
        </div>
        <div class="sim-crit-preview">
          <strong>Updates C3.1 to:</strong> ${esc(selectedOpt.criterionText)}
        </div>
      </div>
    `;
  }
  if (q.simulator === 'draft' && selectedOpt) {
    const isSheet = selectedOpt.id === 'sheet';
    return `
      <div class="gap-sim" aria-label="Live interaction preview for ${esc(selectedOpt.label)}">
        <div class="sim-label">Live interaction preview</div>
        <div class="sim-draft-stage ${isSheet ? 'is-sheet' : 'is-guard'}">
          <div class="sim-pane sim-pane-left">
            <span class="sim-pane-head">Active draft</span>
            <span class="sim-pane-note">${isSheet ? 'Stays open and editable' : 'Blocked by Leave? dialog'}</span>
          </div>
          <div class="sim-pane sim-pane-right">
            <span class="sim-pane-head">${isSheet ? 'Side sheet: For-you item' : 'Modal: Save or discard?'}</span>
            <span class="sim-pane-note">${isSheet ? 'Act immediately, press Esc to return' : 'Extra click before viewing item'}</span>
          </div>
        </div>
      </div>
    `;
  }
  return '';
}

function renderOpenGapCard(q, state, ui) {
  const viewer = getViewerPerson(state);
  const isForViewer = q.addressedTo === state.viewer || q.area === viewer.area;
  const activeMode = ui.gapMode?.[q.id] || 'decide'; // decide | assume | defer
  const previewOptId = q.previewOption || q.recommended || q.options[0]?.id;
  const selectedOpt = q.options.find((o) => o.id === previewOptId) || q.options[0];
  const isHighlighted = state.selectedNodeId === q.id;

  return `
    <article id="gap-${esc(q.id)}" class="gap-card ${isForViewer ? 'is-yours' : ''} ${isHighlighted ? 'is-spotlight' : ''}">
      <div class="gap-head">
        <div class="gap-badges">
          <span class="tag tag-warn">Open gap · ${esc(q.id)}</span>
          <span class="tag tag-neutral">Blocks ${esc(q.pillar)}</span>
          <span class="tag ${isForViewer ? 'tag-accent' : 'tag-neutral'}">
            Addressed to ${esc(q.addressedTo)} (${esc(q.area)})${isForViewer ? ' · Your area' : ''}
          </span>
        </div>
        <span class="meta-text">Raised by ${esc(q.raisedBy)} · ${esc(q.at)}</span>
      </div>

      <h3 class="gap-title">${esc(q.title)}</h3>
      <p class="gap-prompt">${esc(q.prompt)}</p>

      ${
        q.recommendedReason
          ? `<p class="agent-hint"><strong>${esc(q.recommendedBy)} checked sources:</strong> recommends "${esc(q.options.find((o) => o.id === q.recommended)?.label || '')}". ${esc(q.recommendedReason)}</p>`
          : ''
      }

      <div class="settle-tabs" role="tablist" aria-label="How to settle ${esc(q.id)}">
        ${[
          ['decide', 'Decide now'],
          ['assume', 'Assume with owner'],
          ['defer', 'Defer out of scope'],
        ]
          .map(
            ([m, lbl]) => `
          <button
            type="button"
            role="tab"
            aria-selected="${activeMode === m}"
            class="settle-tab ${activeMode === m ? 'is-active' : ''}"
            data-action="gap-mode"
            data-id="${esc(q.id)}"
            data-mode="${m}"
          >${lbl}</button>`
          )
          .join('')}
      </div>

      ${
        activeMode === 'decide'
          ? `
            <div class="gap-options" role="radiogroup" aria-label="Options for ${esc(q.id)}">
              ${q.options
                .map((opt) => {
                  const checked = opt.id === previewOptId;
                  return `
                    <button
                      type="button"
                      role="radio"
                      aria-checked="${checked}"
                      class="gap-opt-btn ${checked ? 'is-selected' : ''}"
                      data-action="preview-gap-option"
                      data-id="${esc(q.id)}"
                      data-opt="${esc(opt.id)}"
                    >
                      <span class="opt-radio" aria-hidden="true"></span>
                      <span class="opt-body">
                        <span class="opt-label">
                          ${esc(opt.label)}
                          ${opt.id === q.recommended ? '<span class="rec-tag">Recommended</span>' : ''}
                        </span>
                        <span class="opt-effect">${esc(opt.effect)}</span>
                      </span>
                    </button>
                  `;
                })
                .join('')}
            </div>

            ${renderSimulator(q, selectedOpt)}

            <div class="gap-commit-bar">
              <span class="commit-hint">Settling as <strong>${esc(state.viewer)}</strong> updates ${esc(q.pillar)}, Story, and Shape at once.</span>
              <button
                type="button"
                class="btn btn-primary"
                data-action="decide-gap"
                data-id="${esc(q.id)}"
                data-opt="${esc(selectedOpt.id)}"
              >Decide: ${esc(selectedOpt.label)}</button>
            </div>
          `
          : activeMode === 'assume'
            ? `
              <form class="settle-form" data-form="assume-gap" data-id="${esc(q.id)}">
                <p class="form-help">Uncertainties do not always have to block execution if someone owns the assumption and names when to revisit it.</p>
                <div class="form-row-2">
                  <div class="field">
                    <label for="assume-owner-${esc(q.id)}">Named owner</label>
                    <select id="assume-owner-${esc(q.id)}" name="owner" class="select-input">
                      ${PEOPLE.map((p) => `<option value="${esc(p.id)}" ${p.id === q.addressedTo ? 'selected' : ''}>${esc(p.name)} (${esc(p.area)})</option>`).join('')}
                    </select>
                  </div>
                  <div class="field">
                    <label for="assume-trigger-${esc(q.id)}">When we revisit</label>
                    <input id="assume-trigger-${esc(q.id)}" name="trigger" type="text" class="text-input" placeholder="e.g. Before staging deploy" value="During first staging review" />
                  </div>
                </div>
                <div class="field">
                  <label for="assume-text-${esc(q.id)}">Working assumption</label>
                  <input id="assume-text-${esc(q.id)}" name="assumption" type="text" class="text-input" required placeholder="State what we assume so nobody guesses" value="Assume '${esc(selectedOpt?.label || '')}' until staging feedback" />
                </div>
                <div class="gap-commit-bar">
                  <span class="commit-hint">Recorded in the Assumption ledger with a named owner.</span>
                  <button type="submit" class="btn btn-primary">Proceed with assumption</button>
                </div>
              </form>
            `
            : `
              <form class="settle-form" data-form="defer-gap" data-id="${esc(q.id)}">
                <p class="form-help">Deferring removes this blocker from the current Epic and moves it to Later in the Scope fence.</p>
                <div class="field">
                  <label for="defer-reason-${esc(q.id)}">Why defer out of this Epic?</label>
                  <input id="defer-reason-${esc(q.id)}" name="reason" type="text" class="text-input" required placeholder="Explain what stays out and why" />
                </div>
                <div class="gap-commit-bar">
                  <span class="commit-hint">Updates Shape's Scope fence automatically.</span>
                  <button type="submit" class="btn btn-secondary">Defer to Later</button>
                </div>
              </form>
            `
      }
    </article>
  `;
}

export function renderAgree(state, ui) {
  const clarity = deriveClarity(state);

  if (!clarity.hasShape) {
    return `
      <section class="step-view agree-view" aria-labelledby="agree-heading">
        <div class="step-intro">
          <div>
            <p class="step-kicker">Step 4 of 4 · Agree = Collecting clarity</p>
            <h1 id="agree-heading" class="step-title">Nothing shaped to agree on yet</h1>
            <p class="step-sub">Agree settles what is still unclear in a shaped path. Gather evidence and draft a Shape first.</p>
          </div>
        </div>
        <div class="empty-box empty-box-lg">
          <p class="empty-title">No Plan Contract draft yet.</p>
          <p class="empty-desc">Draft the Story and Shape from Gather so each role can check their area and resolve open gaps.</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary" data-action="draft-from-gather">Draft Story and Shape with agent</button>
            <button type="button" class="btn btn-secondary" data-action="go-step" data-step="gather">Go to Gather</button>
          </div>
        </div>
      </section>
    `;
  }

  const viewer = getViewerPerson(state);
  const openGaps = state.questions.filter((q) => q.status === 'open');
  const settledGaps = state.questions.filter((q) => q.status !== 'open');

  // Sort open gaps so viewer's own area gaps appear first
  const sortedOpen = [...openGaps].sort((a, b) => {
    const aMine = a.addressedTo === state.viewer || a.area === viewer.area ? 0 : 1;
    const bMine = b.addressedTo === state.viewer || b.area === viewer.area ? 0 : 1;
    return aMine - bMine;
  });

  // Sort areas so viewer's own area appears first
  const sortedAreas = [...clarity.areaStatuses].sort((a, b) => {
    if (a.area === viewer.area) return -1;
    if (b.area === viewer.area) return 1;
    return 0;
  });

  const contractText = deriveLinearContractText(state);

  return `
    <section class="step-view agree-view" aria-labelledby="agree-heading">
      <div class="clarity-banner ${clarity.readyForLinear ? 'is-clear' : 'is-open'}">
        <div class="clarity-banner-main">
          <p class="step-kicker">Step 4 of 4 · Agree = Collecting clarity</p>
          <h1 id="agree-heading" class="step-title">
            ${
              clarity.readyForLinear
                ? 'Plan Contract is clear. Ready to hand off to Linear.'
                : `${clarity.blockers.length} clarity ${clarity.blockers.length === 1 ? 'item' : 'items'} left before committing`
            }
          </h1>
          <p class="step-sub">
            ${
              clarity.readyForLinear
                ? 'Nothing that matters for the next commitment is still unclear. Tasks can now be created and tracked in Linear.'
                : 'Agreed does not mean a pile of signatures. Settle every open gap below and confirm each affected area understands how the plan applies.'
            }
          </p>
        </div>
        <div class="clarity-banner-actions">
          <button
            type="button"
            class="btn ${clarity.readyForLinear ? 'btn-primary' : 'btn-secondary'}"
            data-action="toggle-linear-export"
            aria-expanded="${Boolean(ui.showLinearExport)}"
          >
            ${ui.showLinearExport ? 'Hide Linear summary' : clarity.readyForLinear ? 'Open Linear handoff summary' : 'Preview Plan Contract'}
          </button>
          <button
            type="button"
            class="btn btn-ghost"
            data-action="toggle-raise-gap"
            aria-expanded="${Boolean(ui.showRaiseGap)}"
          >+ Surface something unclear</button>
        </div>
      </div>

      ${
        ui.showLinearExport
          ? `<div class="linear-export-box">
              <div class="linear-export-head">
                <div>
                  <strong>Plan Contract summary for Linear</strong>
                  <span>Tasks live in Linear (7.7). Paste this settled contract into the Linear project overview.</span>
                </div>
                <button type="button" class="btn btn-sm btn-primary" data-action="copy-linear">
                  ${ui.copiedLinear ? 'Copied to clipboard' : 'Copy summary'}
                </button>
              </div>
              <pre class="linear-pre"><code>${esc(contractText)}</code></pre>
            </div>`
          : ''
      }

      ${
        ui.showRaiseGap
          ? `<form class="raise-gap-box" data-form="raise-gap">
              <h3>Surface something that isn't clear yet</h3>
              <div class="form-row-3">
                <div class="field field-grow">
                  <label for="new-gap-title">What is unclear or needs a decision?</label>
                  <input id="new-gap-title" name="title" type="text" class="text-input" required placeholder="e.g. Should archived epics count in the badge?" />
                </div>
                <div class="field">
                  <label for="new-gap-pillar">Pillar</label>
                  <select id="new-gap-pillar" name="pillar" class="select-input">
                    ${state.pillars.map((p) => `<option value="${esc(p.id)}">${esc(p.id)} · ${esc(p.short)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="new-gap-to">Addressed to</label>
                  <select id="new-gap-to" name="addressedTo" class="select-input">
                    ${PEOPLE.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} (${esc(p.area)})</option>`).join('')}
                  </select>
                </div>
              </div>
              <div class="inline-edit-actions">
                <button type="submit" class="btn btn-sm btn-primary">Add to Unclear Queue</button>
                <button type="button" class="btn btn-sm btn-ghost" data-action="toggle-raise-gap">Cancel</button>
              </div>
            </form>`
          : ''
      }

      <div class="coverage-strip" aria-label="Clarity status by area">
        ${clarity.areaStatuses
          .map((a) => {
            const chk = state.areaChecks[a.area];
            const isMine = a.area === viewer.area;
            return `
              <div class="cov-pill state-${a.status} ${isMine ? 'is-mine' : ''}">
                <div class="cov-top">
                  <strong>${esc(a.area)}</strong>
                  <span>${esc(chk?.owner || '')}${isMine ? ' (You)' : ''}</span>
                </div>
                <div class="cov-status">${esc(a.label)}${!a.required ? ' · optional at Light depth' : ''}</div>
              </div>
            `;
          })
          .join('')}
      </div>

      <div class="agree-layout">
        <div class="agree-main">
          <div class="section-bar">
            <h2>What isn't clear yet (${sortedOpen.length})</h2>
            <span>Settle each item by deciding, assuming with a named owner, or deferring.</span>
          </div>

          ${
            sortedOpen.length === 0
              ? `<div class="all-clear-card">
                  <h3>Zero open gaps</h3>
                  <p>Every blocking question has been decided, assigned an assumption owner, or explicitly deferred out of scope.</p>
                </div>`
              : `<div class="gap-stack">
                  ${sortedOpen.map((q) => renderOpenGapCard(q, state, ui)).join('')}
                </div>`
          }

          ${
            settledGaps.length > 0
              ? `<div class="settled-section">
                  <h3>Settled and assumed (${settledGaps.length})</h3>
                  <ul class="settled-list">
                    ${settledGaps
                      .map((q) => {
                        const opt = q.options.find((o) => o.id === q.chosenOption);
                        const detail =
                          q.status === 'decided'
                            ? `Decided: ${opt?.label || ''} (${q.resolvedBy})`
                            : q.status === 'assumed'
                              ? `Assumed by ${q.assumptionOwner}: ${q.assumptionText} · Revisit: ${q.revisitTrigger}`
                              : `Deferred: ${q.deferReason}`;
                        return `
                          <li class="settled-row is-${q.status}">
                            <div>
                              <div class="settled-top">
                                <span class="tag tag-settled-${q.status}">${esc(q.status)}</span>
                                <strong>${esc(q.id)} · ${esc(q.short)}</strong>
                              </div>
                              <p class="settled-detail">${esc(detail)}</p>
                            </div>
                            <button type="button" class="btn btn-xs btn-ghost" data-action="reopen-gap" data-id="${esc(q.id)}">Reopen</button>
                          </li>
                        `;
                      })
                      .join('')}
                  </ul>
                </div>`
              : ''
          }
        </div>

        <aside class="agree-areas" aria-label="Area clarity checks">
          <div class="section-bar">
            <h2>Check your area</h2>
            <span>Viewing as <strong>${esc(viewer.name)} · ${esc(viewer.area)}</strong></span>
          </div>

          <div class="area-stack">
            ${sortedAreas
              .map((a) => {
                const chk = state.areaChecks[a.area];
                const isMine = a.area === viewer.area;
                const isChanged = a.status === 'changed';
                return `
                  <article class="area-card state-${a.status} ${isMine ? 'is-mine' : ''}">
                    <div class="area-head">
                      <div>
                        <h3>${esc(a.area)} ${isMine ? '<span class="mine-tag">Your area</span>' : ''}</h3>
                        <span class="meta-text">Owner: ${esc(chk.owner)} · Covers ${chk.focusPillars.join(', ') || 'All'}</span>
                      </div>
                      <span class="area-status-pill state-${a.status}">${esc(a.label)}</span>
                    </div>

                    <p class="area-prompt">${esc(chk.checkPrompt)}</p>

                    ${
                      isChanged
                        ? `<div class="change-diff-box">
                            <div class="diff-head">Material change since you checked (${a.changedPillars.map((p) => `${p.id} v${p.version}`).join(', ')})</div>
                            ${a.changedPillars
                              .map(
                                (p) => `
                              <div class="diff-item">
                                <div class="diff-meta">${esc(p.id)} edited by ${esc(p.lastChangedBy)} at ${esc(p.lastChangedAt)}:</div>
                                <div class="diff-line">${renderWordDiff(p.diffBefore, p.diffAfter)}</div>
                              </div>`
                              )
                              .join('')}
                            <p class="diff-note">Unaffected pillars stay clear. Only ${esc(a.area)} needs to confirm this change.</p>
                          </div>`
                        : ''
                    }

                    ${
                      chk.note
                        ? `<p class="area-note"><strong>${esc(chk.checkedBy || chk.owner)}'s note:</strong> "${esc(chk.note)}"</p>`
                        : ''
                    }

                    ${
                      isMine
                        ? `<form class="area-confirm-form" data-form="confirm-area" data-area="${esc(a.area)}">
                            <label for="area-note-${esc(a.area)}" class="sr-only">How you verified ${esc(a.area)}</label>
                            <input
                              id="area-note-${esc(a.area)}"
                              name="note"
                              type="text"
                              class="text-input input-sm"
                              placeholder="One line: what you checked or how this applies..."
                              value=""
                            />
                            <div class="area-confirm-actions">
                              <button type="submit" class="btn btn-sm ${isChanged || a.status === 'needs-check' ? 'btn-primary' : 'btn-secondary'}">
                                ${isChanged ? 'Still clear for my area' : a.status === 'clear' ? 'Update check note' : 'Confirm area is clear'}
                              </button>
                            </div>
                          </form>`
                        : `<div class="area-switch-hint">
                            <span>Switch "View as" to ${esc(chk.owner)} to check ${esc(a.area)}.</span>
                            <button type="button" class="link-inline" data-action="switch-viewer" data-viewer="${esc(chk.owner)}">View as ${esc(chk.owner)}</button>
                          </div>`
                    }
                  </article>
                `;
              })
              .join('')}
          </div>
        </aside>
      </div>
    </section>
  `;
}
