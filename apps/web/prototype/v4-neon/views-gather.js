// v4-neon prototype · views-gather.js
// Step 1: Gather ("What do we already have?")
// Visual evidence wall + Search existing knowledge first (6.1, 6.2, 7.6) + Freeform thinking scratchpad (7.2).

import { EXISTING_KNOWLEDGE, deriveClarity } from './store.js';

export function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function feedTargetLabel(id) {
  if (id === 'story') return { label: 'Story', step: 'understand', node: null };
  if (id.startsWith('U')) return { label: id, step: 'agree', node: id };
  return { label: id, step: 'shape', node: id };
}

export function renderGather(state, ui) {
  const clarity = deriveClarity(state);
  const filter = ui.gatherFilter || 'all';
  const query = (ui.kbQuery || '').trim().toLowerCase();

  const filteredSources = state.sources.filter((src) => {
    if (filter === 'unchecked') return !src.verified;
    if (filter === 'existing') return src.origin === 'Existing repo' || src.origin === 'Existing docs';
    if (filter === 'observed') return src.origin === 'Observed reality' || src.origin === 'Team session';
    return true;
  });

  const matchingKb = EXISTING_KNOWLEDGE.filter((kb) => {
    if (!query) return true;
    const hay = `${kb.title} ${kb.summary} ${kb.path} ${kb.keywords.join(' ')}`.toLowerCase();
    return hay.includes(query);
  });

  const uncheckedCount = clarity.uncheckedSources.length;

  return `
    <section class="step-view gather-view" aria-labelledby="gather-heading">
      <div class="step-intro">
        <div>
          <p class="step-kicker">Step 1 of 4 · Gather</p>
          <h1 id="gather-heading" class="step-title">What do we already have?</h1>
          <p class="step-sub">
            Collect screenshots, codebase facts, and rough notes before writing a plan. Each card keeps its origin and check status so nothing looks verified when it is still a guess.
          </p>
        </div>
        <div class="step-intro-actions">
          ${
            !clarity.hasShape
              ? `<button type="button" class="btn btn-primary" data-action="draft-from-gather">Draft Story and Shape with agent</button>`
              : `<button type="button" class="btn btn-secondary" data-action="go-step" data-step="understand">Read the Story</button>`
          }
        </div>
      </div>

      <div class="gather-layout">
        <div class="gather-main">
          <div class="toolbar-row">
            <div class="filter-group" role="group" aria-label="Filter sources">
              ${[
                ['all', `All sources (${state.sources.length})`],
                ['existing', 'Existing repo and docs'],
                ['observed', 'Observed reality'],
                ['unchecked', `Unchecked (${uncheckedCount})`],
              ]
                .map(
                  ([key, label]) => `
                <button type="button" class="chip-btn ${filter === key ? 'is-active' : ''}" data-action="gather-filter" data-filter="${key}" aria-pressed="${filter === key}">
                  ${esc(label)}
                </button>`
                )
                .join('')}
            </div>
          </div>

          ${
            filteredSources.length === 0
              ? `<div class="empty-box">
                  <p class="empty-title">No sources match this filter.</p>
                  <p class="empty-desc">Switch back to All sources, pull an existing finding from the right rail, or promote a note from the thinking space.</p>
                  <button type="button" class="btn btn-secondary" data-action="gather-filter" data-filter="all">Show all sources</button>
                </div>`
              : `<div class="evidence-grid">
                  ${filteredSources
                    .map((src) => {
                      const isVisual = Boolean(src.image);
                      return `
                        <article class="evidence-card ${isVisual ? 'is-wide' : ''} ${src.verified ? 'is-verified' : 'is-unchecked'}">
                          <div class="evidence-head">
                            <div class="evidence-meta">
                              <span class="tag tag-origin">${esc(src.kind)}</span>
                              <span class="meta-text">${esc(src.by)} · ${esc(src.at)}</span>
                            </div>
                            <button
                              type="button"
                              class="verify-btn ${src.verified ? 'is-verified' : 'is-unchecked'}"
                              data-action="toggle-verify"
                              data-id="${esc(src.id)}"
                              aria-pressed="${src.verified}"
                            >
                              ${src.verified ? `Verified (${esc(src.verifiedBy || 'Team')})` : 'Unchecked · Verify'}
                            </button>
                          </div>

                          <h2 class="evidence-title">${esc(src.title)}</h2>
                          <p class="evidence-path"><code>${esc(src.path)}</code></p>

                          ${
                            src.image
                              ? `<figure class="evidence-figure">
                                  <div class="figure-frame">
                                    <img src="${esc(src.image)}" alt="v2.6.0 Epic board showing For you 3 badge and three rows" width="800" height="460" />
                                    <div class="figure-callout" aria-label="Screenshot callout">
                                      <span class="callout-label">Issue spotted</span>
                                      <span>${esc(src.callout)}</span>
                                    </div>
                                  </div>
                                  <figcaption>${esc(src.imageCaption)}</figcaption>
                                </figure>`
                              : ''
                          }

                          ${
                            src.codeSnippet
                              ? `<pre class="code-evidence"><code>${esc(src.codeSnippet)}</code></pre>`
                              : ''
                          }

                          <p class="evidence-facts">${esc(src.facts)}</p>

                          ${
                            src.recommendation
                              ? `<p class="agent-rec"><strong>Agent suggestion:</strong> ${esc(src.recommendation)}</p>`
                              : ''
                          }

                          ${
                            !src.verified && src.unverifiedNote
                              ? `<div class="unverified-banner">
                                  <strong>Still unchecked:</strong> ${esc(src.unverifiedNote)}
                                </div>`
                              : ''
                          }

                          <div class="evidence-foot">
                            <span class="foot-label">Feeds into:</span>
                            <div class="feed-links">
                              ${(src.feeds || [])
                                .map((fid) => {
                                  const t = feedTargetLabel(fid);
                                  return `<button type="button" class="link-chip" data-action="jump-node" data-step="${t.step}" data-node="${esc(t.node || '')}">${esc(t.label)}</button>`;
                                })
                                .join('')}
                            </div>
                          </div>
                        </article>
                      `;
                    })
                    .join('')}
                </div>`
          }
        </div>

        <aside class="gather-rail" aria-label="Search existing knowledge and thinking scratchpad">
          <div class="rail-card kb-card">
            <div class="rail-head">
              <h2>Search existing knowledge first</h2>
              <p>Check shipped behaviour, past reverts, and codebase files before writing anything new.</p>
            </div>
            <label for="kb-search-input" class="sr-only">Search repo, past PRs, and docs</label>
            <input
              id="kb-search-input"
              type="search"
              class="text-input"
              placeholder="Try: mark as read, Still OK, EpicCard..."
              value="${esc(ui.kbQuery || '')}"
              data-input="kb-query"
            />
            <ul class="kb-list">
              ${
                matchingKb.length === 0
                  ? `<li class="kb-empty">No existing repo notes matched "${esc(ui.kbQuery)}".</li>`
                  : matchingKb
                      .map((kb) => {
                        const pulled = state.sources.some((x) => x.id === kb.id);
                        return `
                          <li class="kb-item">
                            <div class="kb-item-top">
                              <span class="tag tag-neutral">${esc(kb.kind)}</span>
                              <code>${esc(kb.path)}</code>
                            </div>
                            <p class="kb-item-title">${esc(kb.title)}</p>
                            <p class="kb-item-summary">${esc(kb.summary)}</p>
                            <div class="kb-item-foot">
                              ${
                                pulled
                                  ? `<span class="pulled-label">Pulled into Gather</span>`
                                  : `<button type="button" class="btn btn-sm btn-secondary" data-action="pull-kb" data-id="${esc(kb.id)}">Pull into Gather</button>`
                              }
                            </div>
                          </li>
                        `;
                      })
                      .join('')
              }
            </ul>
          </div>

          <div class="rail-card scratch-card">
            <div class="scratch-banner">Freeform thinking space · Not in the plan yet</div>
            <div class="rail-head">
              <h2>Drop a rough thought</h2>
              <p>Capture half-baked ideas fast with no required fields. Promote only what earns a place in the record.</p>
            </div>
            <form class="scratch-form" data-form="scratch">
              <label for="scratch-input" class="sr-only">Add a quick thinking note</label>
              <textarea
                id="scratch-input"
                name="note"
                rows="2"
                class="text-area"
                placeholder="Type an idea, hunch, or question as ${esc(state.viewer)}..."
              ></textarea>
              <button type="submit" class="btn btn-sm btn-primary">Drop note</button>
            </form>
            <ul class="scratch-list">
              ${
                state.scratchpad.length === 0
                  ? `<li class="kb-empty">No scratchpad notes yet.</li>`
                  : state.scratchpad
                      .map(
                        (n) => `
                        <li class="scratch-item ${n.promotedTo ? 'is-promoted' : ''}">
                          <div class="scratch-meta">${esc(n.by)} · ${esc(n.at)}</div>
                          <p class="scratch-text">${esc(n.text)}</p>
                          <div class="scratch-actions">
                            ${
                              n.promotedTo
                                ? `<span class="pulled-label">Promoted to ${esc(n.promotedTo)}</span>`
                                : `<button type="button" class="btn btn-xs btn-secondary" data-action="promote-scratch" data-id="${esc(n.id)}" data-mode="source">Promote to Source</button>
                                   <button type="button" class="btn btn-xs btn-ghost" data-action="promote-scratch" data-id="${esc(n.id)}" data-mode="gap">Turn into Open Gap</button>`
                            }
                          </div>
                        </li>
                      `
                      )
                      .join('')
              }
            </ul>
          </div>
        </aside>
      </div>
    </section>
  `;
}
