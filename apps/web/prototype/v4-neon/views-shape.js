// v4-neon prototype · views-shape.js
// Step 3: Shape ("Which path do we take?")
// Pure record-derived Path Map (zero drift), proportional planning depth (2.7),
// interactive Scope Fence, Decision trade-off cards (1.5), and observable criteria with live examples.

import {
  DEPTH_LEVELS,
  deriveClarity,
  derivePathGraph,
  getConnectedIds,
  getEffectiveCriterion,
} from './store.js';
import { esc } from './views-gather.js';

function renderPathMap(state) {
  const graph = derivePathGraph(state);
  const focusId = state.selectedNodeId;
  const connected = getConnectedIds(graph, focusId);

  const colTitles = ['1. Sources', '2. Pillars', '3. Decisions and gaps', '4. Observable criteria'];
  const cols = [0, 1, 2, 3].map((c) => graph.nodes.filter((n) => n.col === c));

  // Deterministic SVG geometry derived purely from column counts (zero saved coordinates)
  const colX = [16, 266, 516, 780];
  const colW = [214, 214, 228, 224];
  const rowH = 74;
  const rowGap = 14;
  const topPad = 42;

  const maxRows = Math.max(1, ...cols.map((arr) => arr.length));
  const svgW = 1020;
  const svgH = topPad + maxRows * (rowH + rowGap) + 12;

  const pos = new Map();
  cols.forEach((arr, cIdx) => {
    const colTotalH = arr.length * rowH + Math.max(0, arr.length - 1) * rowGap;
    const availH = svgH - topPad - 12;
    const startY = topPad + Math.max(0, Math.floor((availH - colTotalH) / 2));
    arr.forEach((node, rIdx) => {
      const x = colX[cIdx];
      const y = startY + rIdx * (rowH + rowGap);
      pos.set(node.id, { x, y, w: colW[cIdx], h: rowH, cx: x + colW[cIdx] / 2, cy: y + rowH / 2 });
    });
  });

  const edgePaths = graph.edges
    .map((e) => {
      const a = pos.get(e.from);
      const b = pos.get(e.to);
      if (!a || !b) return '';
      const x1 = a.x + a.w;
      const y1 = a.cy;
      const x2 = b.x;
      const y2 = b.cy;
      const mx = (x1 + x2) / 2;
      const isLit = !connected || (connected.has(e.from) && connected.has(e.to));
      const toneClass =
        e.tone === 'unclear'
          ? 'edge-unclear'
          : e.tone === 'changed'
            ? 'edge-changed'
            : e.tone === 'assumed'
              ? 'edge-assumed'
              : e.tone === 'clear'
                ? 'edge-clear'
                : 'edge-neutral';
      return `<path
        d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}"
        class="map-edge ${toneClass} ${e.dashed ? 'is-dashed' : ''} ${isLit ? 'is-lit' : 'is-dim'}"
      />`;
    })
    .join('');

  const focusNode = graph.nodes.find((n) => n.id === focusId);

  return `
    <div class="path-map-wrap">
      <div class="path-map-head">
        <div>
          <h2>Path map (generated live from the record)</h2>
          <p>Select any node to trace what backs it and what depends on it. Dashed amber edges mark unresolved clarity gaps.</p>
        </div>
        <div class="map-legend" aria-label="Diagram legend">
          <span class="legend-item"><span class="legend-line is-solid"></span>Settled / verified</span>
          <span class="legend-item"><span class="legend-line is-dashed"></span>Open gap or changed</span>
          ${
            focusId
              ? `<button type="button" class="btn btn-xs btn-ghost" data-action="select-node" data-id="">Clear trace</button>`
              : ''
          }
        </div>
      </div>

      <div class="path-map-stage" style="min-height:${svgH}px;">
        <svg class="path-map-svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" aria-hidden="true">
          ${colTitles
            .map(
              (title, idx) =>
                `<text x="${colX[idx]}" y="22" class="svg-col-label">${esc(title)}</text>`
            )
            .join('')}
          ${edgePaths}
        </svg>

        <div class="path-map-nodes" style="width:${svgW}px;height:${svgH}px;">
          ${graph.nodes
            .map((n) => {
              const p = pos.get(n.id);
              const isSelected = n.id === focusId;
              const isLit = !connected || connected.has(n.id);
              return `
                <button
                  type="button"
                  class="map-node is-${n.kind} state-${n.state} ${isSelected ? 'is-selected' : ''} ${isLit ? '' : 'is-dim'}"
                  style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px;"
                  data-action="select-node"
                  data-id="${esc(n.id)}"
                  aria-pressed="${isSelected}"
                >
                  <span class="map-node-top">
                    <span class="map-node-badge badge-${n.state}">${esc(n.badge)}</span>
                  </span>
                  <span class="map-node-title">${esc(n.title)}</span>
                  <span class="map-node-meta">${esc(n.meta)}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>

      ${
        focusNode
          ? `<div class="map-trace-bar" role="status">
              <div>
                <strong>Tracing ${esc(focusNode.title)}:</strong>
                <span>${esc(focusNode.meta)} · ${connected.size - 1} connected item(s) highlighted.</span>
              </div>
              <div class="trace-actions">
                ${
                  focusNode.kind === 'question'
                    ? `<button type="button" class="btn btn-xs btn-primary" data-action="jump-node" data-step="agree" data-node="${esc(focusNode.id)}">Settle in Agree</button>`
                    : `<button type="button" class="btn btn-xs btn-secondary" data-action="inspect-item" data-kind="${esc(focusNode.kind)}" data-id="${esc(focusNode.id)}">Inspect details</button>`
                }
              </div>
            </div>`
          : ''
      }
    </div>
  `;
}

export function renderShape(state, ui) {
  const clarity = deriveClarity(state);

  if (!clarity.hasShape) {
    return `
      <section class="step-view shape-view" aria-labelledby="shape-heading">
        <div class="step-intro">
          <div>
            <p class="step-kicker">Step 3 of 4 · Shape</p>
            <h1 id="shape-heading" class="step-title">No path shaped yet</h1>
            <p class="step-sub">Gather your evidence first, then draft the scope fence, key trade-offs, and observable criteria.</p>
          </div>
        </div>
        <div class="empty-box empty-box-lg">
          <p class="empty-title">Shape turns raw sources into a testable path.</p>
          <p class="empty-desc">Draft three starter pillars and their open gaps from your Gather sources so the team can trade off scope visually.</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary" data-action="draft-from-gather">Draft Story and Shape with agent</button>
            <button type="button" class="btn btn-secondary" data-action="go-step" data-step="gather">Go to Gather</button>
          </div>
        </div>
      </section>
    `;
  }

  const depth = DEPTH_LEVELS[state.epic.depth] || DEPTH_LEVELS.medium;
  const editingCritId = ui.editingCritId || null;

  return `
    <section class="step-view shape-view" aria-labelledby="shape-heading">
      <div class="step-intro">
        <div>
          <p class="step-kicker">Step 3 of 4 · Shape</p>
          <h1 id="shape-heading" class="step-title">Which path do we take?</h1>
          <p class="step-sub">
            See how sources support each pillar, which trade-offs were rejected, what stays out of scope, and which gaps block clarity.
          </p>
        </div>
        <div class="depth-box" aria-label="Planning depth selector">
          <div class="depth-head">
            <span class="depth-label">Planning depth (cost of being wrong)</span>
            <div class="depth-pills" role="group" aria-label="Choose planning depth">
              ${Object.values(DEPTH_LEVELS)
                .map(
                  (d) => `
                <button
                  type="button"
                  class="depth-pill ${state.epic.depth === d.id ? 'is-active' : ''}"
                  data-action="set-depth"
                  data-depth="${d.id}"
                  aria-pressed="${state.epic.depth === d.id}"
                >${esc(d.label)}</button>`
                )
                .join('')}
            </div>
          </div>
          <p class="depth-desc">${esc(depth.summary)}</p>
        </div>
      </div>

      ${renderPathMap(state)}

      <div class="shape-grid">
        <section class="shape-section scope-section" aria-labelledby="scope-heading">
          <div class="panel-head">
            <h2 id="scope-heading">Scope fence</h2>
            <p>Explicit boundaries prevent silent scope creep. Moving an item flags only the affected pillar for re-check in Agree.</p>
          </div>
          <div class="fence-cols">
            <div class="fence-col is-in">
              <h3>In this Epic (${state.scope.in.length})</h3>
              <ul class="fence-list">
                ${state.scope.in
                  .map(
                    (item) => `
                  <li class="fence-item">
                    <div>
                      <span class="fence-text">${esc(item.text)}</span>
                      <span class="fence-meta">Serves ${esc(item.pillar || 'C1')}</span>
                    </div>
                    <div class="fence-btns">
                      <button type="button" class="btn btn-xs btn-ghost" data-action="move-scope" data-id="${esc(item.id)}" data-from="in" data-to="out">Move Out</button>
                      <button type="button" class="btn btn-xs btn-ghost" data-action="move-scope" data-id="${esc(item.id)}" data-from="in" data-to="later">Later</button>
                    </div>
                  </li>`
                  )
                  .join('')}
              </ul>
            </div>

            <div class="fence-col is-out">
              <h3>Explicitly Out (${state.scope.out.length})</h3>
              <ul class="fence-list">
                ${state.scope.out
                  .map(
                    (item) => `
                  <li class="fence-item">
                    <div>
                      <span class="fence-text is-struck">${esc(item.text)}</span>
                      <span class="fence-meta">${esc(item.why)}</span>
                    </div>
                    <div class="fence-btns">
                      <button type="button" class="btn btn-xs btn-ghost" data-action="move-scope" data-id="${esc(item.id)}" data-from="out" data-to="in">Bring In</button>
                    </div>
                  </li>`
                  )
                  .join('')}
              </ul>
            </div>

            <div class="fence-col is-later">
              <h3>Later / M3+ (${state.scope.later.length})</h3>
              <ul class="fence-list">
                ${state.scope.later
                  .map(
                    (item) => `
                  <li class="fence-item">
                    <div>
                      <span class="fence-text">${esc(item.text)}</span>
                      <span class="fence-meta">${esc(item.why)}</span>
                    </div>
                    <div class="fence-btns">
                      <button type="button" class="btn btn-xs btn-ghost" data-action="move-scope" data-id="${esc(item.id)}" data-from="later" data-to="in">Bring In</button>
                    </div>
                  </li>`
                  )
                  .join('')}
              </ul>
            </div>
          </div>
        </section>

        <section class="shape-section criteria-section" aria-labelledby="criteria-heading">
          <div class="panel-head">
            <h2 id="criteria-heading">Pillars and observable criteria</h2>
            <p>Each criterion carries a concrete example so engineering and QA can verify it without guessing.</p>
          </div>
          <div class="pillar-stack">
            ${state.pillars
              .map((p) => {
                const crits = state.criteria.filter((c) => c.pillar === p.id);
                const pGaps = state.questions.filter((q) => q.pillar === p.id && q.status === 'open');
                return `
                  <article class="pillar-card ${p.version > 1 ? 'is-changed' : ''}">
                    <div class="pillar-head">
                      <div>
                        <span class="pillar-id">${esc(p.id)} · v${p.version}</span>
                        <h3>${esc(p.title)}</h3>
                      </div>
                      <div class="pillar-tags">
                        ${p.areas.map((a) => `<span class="tag tag-neutral">${esc(a)}</span>`).join('')}
                        ${
                          pGaps.length > 0
                            ? `<button type="button" class="tag tag-warn-btn" data-action="jump-node" data-step="agree" data-node="${esc(pGaps[0].id)}">${pGaps.length} open gap (${esc(pGaps[0].id)})</button>`
                            : ''
                        }
                      </div>
                    </div>
                    <p class="pillar-summary">${esc(p.summary)}</p>
                    <ul class="criteria-list">
                      ${crits
                        .map((c) => {
                          const eff = getEffectiveCriterion(state, c);
                          const isEditing = editingCritId === c.id;
                          return `
                            <li class="crit-row ${eff.pending ? 'is-pending' : ''}">
                              <div class="crit-main">
                                <div class="crit-top">
                                  <code>${esc(c.id)}</code>
                                  <span class="tag tag-env">${esc(c.env)}</span>
                                  ${eff.via ? `<span class="crit-via">${esc(eff.via)}</span>` : ''}
                                </div>
                                ${
                                  isEditing
                                    ? `<form class="inline-edit-form" data-form="edit-crit" data-id="${esc(c.id)}">
                                        <label for="edit-crit-${esc(c.id)}" class="sr-only">Edit criterion ${esc(c.id)}</label>
                                        <input id="edit-crit-${esc(c.id)}" name="text" type="text" class="text-input" value="${esc(c.text)}" />
                                        <div class="inline-edit-actions">
                                          <button type="submit" class="btn btn-xs btn-primary">Save change (bumps ${esc(p.id)})</button>
                                          <button type="button" class="btn btn-xs btn-ghost" data-action="cancel-edit-crit">Cancel</button>
                                        </div>
                                      </form>`
                                    : `<p class="crit-text">${esc(eff.text)}</p>
                                       <p class="crit-example"><strong>Example:</strong> ${esc(eff.example)}</p>`
                                }
                              </div>
                              ${
                                !isEditing && !c.linkedQuestion
                                  ? `<button type="button" class="btn btn-xs btn-ghost" data-action="start-edit-crit" data-id="${esc(c.id)}">Edit</button>`
                                  : c.linkedQuestion && eff.pending
                                    ? `<button type="button" class="btn btn-xs btn-secondary" data-action="jump-node" data-step="agree" data-node="${esc(c.linkedQuestion)}">Settle ${esc(c.linkedQuestion)}</button>`
                                    : ''
                              }
                            </li>
                          `;
                        })
                        .join('')}
                    </ul>
                  </article>
                `;
              })
              .join('')}
          </div>
        </section>

        <section class="shape-section decisions-section" aria-labelledby="decisions-heading">
          <div class="panel-head">
            <h2 id="decisions-heading">Key decisions and rejected paths</h2>
            <p>Preserve why each choice won so future teammates do not repeat dead ends like PR #300.</p>
          </div>
          <div class="decision-grid">
            ${state.decisions
              .map(
                (d) => `
              <article class="decision-card">
                <div class="decision-head">
                  <span class="decision-id">${esc(d.id)} · ${esc(d.pillar)}</span>
                  <span class="meta-text">${esc(d.by)} · ${esc(d.at)}</span>
                </div>
                <h3>${esc(d.title)}</h3>
                <div class="decision-chosen">
                  <span class="choice-label is-chosen">Chosen</span>
                  <p>${esc(d.chosen)}</p>
                </div>
                <div class="decision-rejected">
                  <span class="choice-label is-rejected">Rejected</span>
                  <ul>
                    ${d.rejected
                      .map(
                        (r) => `<li><strong>${esc(r.option)}:</strong> ${esc(r.why)}</li>`
                      )
                      .join('')}
                  </ul>
                </div>
              </article>
            `
              )
              .join('')}
          </div>
        </section>
      </div>
    </section>
  `;
}
