// v4-neon prototype · views-understand.js
// Step 2: Understand ("What kind of project is this?")
// A visual Before -> After Story that lets any newcomer learn what this project is and why from one place,
// plus Known vs Assumed ledger and an "Explain it back" application check.

import { PEOPLE, getBadgePreviewModel, deriveClarity } from './store.js';
import { esc } from './views-gather.js';

export function renderUnderstand(state) {
  const clarity = deriveClarity(state);

  if (!clarity.hasShape) {
    return `
      <section class="step-view understand-view" aria-labelledby="understand-heading">
        <div class="step-intro">
          <div>
            <p class="step-kicker">Step 2 of 4 · Understand</p>
            <h1 id="understand-heading" class="step-title">No Story drafted yet</h1>
            <p class="step-sub">
              Gather currently has ${state.sources.length} source(s) and ${state.scratchpad.length} thinking note(s). Once you gather evidence, ask the agent to synthesize a Before/After Story you can review.
            </p>
          </div>
        </div>
        <div class="empty-box empty-box-lg">
          <p class="empty-title">Start from reality before writing a plan.</p>
          <p class="empty-desc">The agent can inspect your Gather sources and draft the Story, three Shape pillars, and the open gaps that need human answers.</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary" data-action="draft-from-gather">Draft Story and Shape with agent</button>
            <button type="button" class="btn btn-secondary" data-action="go-step" data-step="gather">Return to Gather</button>
          </div>
        </div>
      </section>
    `;
  }

  const badgeModel = getBadgePreviewModel(state);
  const boardSource = state.sources.find((x) => x.id === 'board');
  const verifiedFacts = state.sources.filter((x) => x.verified);
  const uncheckedFacts = state.sources.filter((x) => !x.verified);
  const openGaps = clarity.openBlocking;
  const check = state.explainCheck;

  const explainOptions = [
    {
      id: 'wrong-cap',
      label: 'Theo sees the top 3 task questions first, and the plan approval appears after one is answered.',
      correct: false,
      feedback: 'That is the v2.6.0 bug this Epic removes. Under D07 and C1.2, the plan approval must never hide behind task questions.',
    },
    {
      id: 'right',
      label: badgeModel.settled
        ? `Theo sees the badge (${badgeModel.countLabel}), opens the complete grouped list with Plan review on top, and items stay until acted on.`
        : 'Theo opens the complete grouped list with Plan review on top, items stay until acted on, and the exact badge count still waits on U12.',
      correct: true,
      feedback: badgeModel.settled
        ? `Exact match. D07 derives all items once, D08 keeps items until acted on, D09 opens the grouped list, and U12 settled the badge unit (${badgeModel.unitLabel}).`
        : 'Exact match. You spotted both what is settled (D07, D08, D09) and the one open gap (U12) that still blocks C3.',
    },
    {
      id: 'wrong-read',
      label: 'Theo opens the grouped list and every item clears automatically once he reads it.',
      correct: false,
      feedback: 'D08 explicitly rejected "mark as read" because PR #300 tried it and #310 had to revert it after approvals went missing.',
    },
  ];

  const chosenExplain = explainOptions.find((o) => o.id === check.choice);

  return `
    <section class="step-view understand-view" aria-labelledby="understand-heading">
      <div class="story-hero">
        <div class="story-hero-main">
          <p class="step-kicker">Step 2 of 4 · Understand · One place for any newcomer</p>
          <h1 id="understand-heading" class="story-headline">${esc(state.epic.direction)}</h1>
          <p class="story-context">${esc(state.epic.productLine)}</p>
        </div>
        <div class="story-why-box">
          <span class="why-label">Why now</span>
          <p class="why-text">${esc(state.epic.whyNow)}</p>
          <button type="button" class="link-inline" data-action="inspect-item" data-kind="source" data-id="rehearsal">Source: 17 Dec rehearsal notes</button>
        </div>
      </div>

      <div class="shift-section" aria-label="Current reality versus desired reality">
        <div class="shift-card shift-before">
          <div class="shift-head">
            <span class="shift-pill pill-before">Today · ${esc(state.epic.baseline)} · Verified</span>
            <button type="button" class="link-inline" data-action="inspect-item" data-kind="source" data-id="board">Inspect source</button>
          </div>
          <h2 class="shift-title">Hidden approvals behind a 3-item cap</h2>
          <p class="shift-copy">${esc(state.epic.currentReality)}</p>
          ${
            boardSource?.image
              ? `<figure class="shift-figure">
                  <img src="${esc(boardSource.image)}" alt="Current v2.6.0 Epic board with For you 3 cap" width="640" height="368" fetchpriority="high" />
                  <div class="shift-overlay-note">
                    <strong>3 of 15 shown:</strong> badge reads <code>For you 3</code>; Plan approval sits unseen at #4.
                  </div>
                  <figcaption>${esc(boardSource.imageCaption)}</figcaption>
                </figure>`
              : ''
          }
        </div>

        <div class="shift-bridge" aria-hidden="true">
          <svg viewBox="0 0 48 160" width="48" height="160">
            <line x1="24" y1="10" x2="24" y2="150" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.35"></line>
            <circle cx="24" cy="80" r="18" fill="var(--paper)" stroke="var(--accent)" stroke-width="1.5"></circle>
            <path d="M18 80h12m-4-4 4 4-4 4" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path>
          </svg>
        </div>

        <div class="shift-card shift-after">
          <div class="shift-head">
            <span class="shift-pill pill-after">Desired reality · Live from record</span>
            <button type="button" class="link-inline" data-action="go-step" data-step="shape">See how it is shaped</button>
          </div>
          <h2 class="shift-title">One complete grouped list, honest badge</h2>
          <p class="shift-copy">${esc(state.epic.desiredReality)}</p>

          <div class="live-schematic" aria-label="Derived schematic of desired For you panel">
            <div class="schematic-topbar">
              <span class="schematic-brand">Epic board · ${esc(state.epic.id)}</span>
              <span class="schematic-badge ${badgeModel.settled ? 'is-settled' : 'is-pending'}">
                For you <strong>${esc(badgeModel.countLabel)}</strong>
              </span>
            </div>
            <div class="schematic-body">
              <div class="schematic-group">
                <div class="schematic-group-head">
                  <span>Plan reviews (never hidden · C1.2)</span>
                  <span class="schematic-count">1</span>
                </div>
                <div class="schematic-row is-highlight">
                  <span class="row-dot is-solid"></span>
                  <span>Plan contract waiting for confirmation</span>
                  <span class="row-cta">Open</span>
                </div>
              </div>
              <div class="schematic-group">
                <div class="schematic-group-head">
                  <span>Task questions · grouped per task (C1.1)</span>
                  <span class="schematic-count">3</span>
                </div>
                <div class="schematic-row">
                  <span class="row-dot is-muted"></span>
                  <span>Task with 3 open questions (stays until acted on · D08)</span>
                  <span class="row-cta">Open</span>
                </div>
              </div>
            </div>
            <div class="schematic-foot ${badgeModel.settled ? '' : 'is-warn'}">
              <span>${esc(badgeModel.unitLabel)}</span>
              ${
                !badgeModel.settled
                  ? `<button type="button" class="link-inline" data-action="jump-node" data-step="agree" data-node="U12">Settle U12 in Agree</button>`
                  : `<button type="button" class="link-inline" data-action="go-step" data-step="agree">View in Agree</button>`
              }
            </div>
          </div>
        </div>
      </div>

      <div class="understand-lower">
        <section class="ledger-panel" aria-labelledby="known-assumed-heading">
          <div class="panel-head">
            <h2 id="known-assumed-heading">Known vs. Assumed</h2>
            <p>Separate verified reality from assumptions so nobody mistakes a guess for evidence.</p>
          </div>
          <div class="ledger-cols">
            <div class="ledger-col ledger-known">
              <h3>Known (backed by Gather)</h3>
              <ul class="ledger-list">
                ${verifiedFacts
                  .map(
                    (f) => `
                  <li class="ledger-item is-known">
                    <span class="ledger-text">${esc(f.facts)}</span>
                    <button type="button" class="link-chip" data-action="inspect-item" data-kind="source" data-id="${esc(f.id)}">${esc(f.kind)}</button>
                  </li>`
                  )
                  .join('')}
                ${uncheckedFacts
                  .map(
                    (f) => `
                  <li class="ledger-item is-unchecked">
                    <div>
                      <span class="ledger-text">${esc(f.facts)}</span>
                      <span class="ledger-note">Unchecked: ${esc(f.unverifiedNote || 'Needs human verification')}</span>
                    </div>
                    <button type="button" class="link-chip" data-action="go-step" data-step="gather">Check in Gather</button>
                  </li>`
                  )
                  .join('')}
              </ul>
            </div>

            <div class="ledger-col ledger-assumed">
              <h3>Assumed or still open</h3>
              <ul class="ledger-list">
                ${state.assumptions
                  .map(
                    (a) => `
                  <li class="ledger-item is-assumed">
                    <div>
                      <span class="ledger-text"><strong>${esc(a.id)}:</strong> ${esc(a.text)}</span>
                      <span class="ledger-note">Owner: ${esc(a.owner)} · Revisit: ${esc(a.revisitTrigger)}</span>
                    </div>
                    <button type="button" class="btn btn-xs btn-ghost" data-action="challenge-assumption" data-id="${esc(a.id)}">Challenge as gap</button>
                  </li>`
                  )
                  .join('')}
                ${openGaps
                  .map(
                    (q) => `
                  <li class="ledger-item is-gap">
                    <div>
                      <span class="ledger-text"><strong>${esc(q.id)} (blocking):</strong> ${esc(q.title)}</span>
                      <span class="ledger-note">Waiting on ${esc(q.addressedTo)} (${esc(q.area)})</span>
                    </div>
                    <button type="button" class="link-chip" data-action="jump-node" data-step="agree" data-node="${esc(q.id)}">Settle in Agree</button>
                  </li>`
                  )
                  .join('')}
              </ul>
            </div>
          </div>
        </section>

        <section class="explain-panel" aria-labelledby="explain-heading">
          <div class="panel-head">
            <h2 id="explain-heading">Check understanding by applying the plan</h2>
            <p>Understanding is shown by applying the plan to a real case, not by signing a document. Try this 20-second check:</p>
          </div>
          <div class="explain-scenario">
            <p class="explain-question">
              <strong>Scenario:</strong> Theo opens the board while <strong>1 plan approval</strong> and <strong>3 questions on one task</strong> are waiting. Under this plan, what happens?
            </p>
            <div class="explain-options" role="radiogroup" aria-label="Apply the plan check">
              ${explainOptions
                .map(
                  (opt) => `
                <button
                  type="button"
                  role="radio"
                  aria-checked="${check.choice === opt.id}"
                  class="explain-opt ${check.choice === opt.id ? (opt.correct ? 'is-correct' : 'is-wrong') : ''}"
                  data-action="answer-explain"
                  data-choice="${opt.id}"
                  data-correct="${opt.correct}"
                >
                  <span class="opt-radio" aria-hidden="true"></span>
                  <span>${esc(opt.label)}</span>
                </button>`
                )
                .join('')}
            </div>
            ${
              chosenExplain
                ? `<div class="explain-feedback ${chosenExplain.correct ? 'is-correct' : 'is-wrong'}" role="status">
                    <strong>${chosenExplain.correct ? 'You have the mental model.' : 'Not quite:'}</strong> ${esc(chosenExplain.feedback)}
                  </div>`
                : ''
            }
          </div>

          <div class="team-stakes">
            <h3>Who this Epic affects</h3>
            <ul class="stake-grid">
              ${PEOPLE.map(
                (p) => `
                <li class="stake-card ${state.viewer === p.id ? 'is-viewer' : ''}">
                  <div class="stake-name">${esc(p.name)} <span>${esc(p.area)}</span></div>
                  <p class="stake-text">${esc(p.stake)}</p>
                </li>`
              ).join('')}
            </ul>
          </div>
        </section>
      </div>
    </section>
  `;
}
