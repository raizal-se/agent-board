// UX-07 · Evolution — explain a release and guide verification.
// Reads shared state (scenario, connected, labelReviewed, agreed, expiry); never writes it.
// All per-view state lives in ctx.local so returning restores tabs, filters, drafts and progress.

const REPO = 'acme/notification-centre'
const LAST_SYNC = 'Dec 19 · 09:12 WIB'

// ── Original delta: PR titles became commit titles, which the existing release process lists ──
const PR = {
  241: { orig: 'feat(email): send approval emails from workflow events (#241)', title: 'Send approval emails from workflow events', author: 'Mira', task: 'NC-41', sha: '1b77e0d', merged: 'Dec 2', feature: 'approval' },
  244: { orig: 'feat(email): batch approval emails into a daily digest (#244)', title: 'Batch approval emails into a daily digest', author: 'Mira', task: 'NC-41', sha: '3e0a51b', merged: 'Dec 9', feature: 'digest' },
  245: { orig: 'fix(prefs): respect opt-outs before sending (#245)', title: 'Respect opt-outs before sending', author: 'Sam', task: 'NC-43', sha: '5d0c4aa', merged: 'Dec 10', feature: 'preferences' },
  246: { orig: 'feat(prefs): confirm preference changes (#246)', title: 'Confirm preference changes', author: 'Sam', task: 'NC-43', sha: '77b2c10', merged: 'Dec 17', feature: 'preferences' },
  247: { orig: 'chore(deps): bump mjml to 4.15.3 (#247)', title: 'Update email template renderer', author: 'Rafi', task: '', sha: '9a4f3d2', merged: 'Dec 16', feature: 'platform' },
  248: { orig: 'feat(email): link approval email directly to request (#248)', title: 'Link the approval email directly to the request', author: 'Rafi', task: 'NC-42', sha: 'e5c8a71', merged: 'Dec 18', feature: 'approval' },
  249: { orig: 'fix(auth): check request access before redirect (#249)', title: 'Check request access before redirecting', author: 'Rafi', task: 'NC-42', sha: 'f02d6b4', merged: 'Dec 17', feature: 'approval' },
  250: { orig: 'hotfix(smtp): raise retry timeout to 30s (#250)', title: 'Raise SMTP retry timeout', author: 'Mira', task: '', sha: 'b19e44c', merged: 'Dec 18', feature: 'platform', hotfix: true },
  251: { orig: 'feat(links): record expired link failures (#251)', title: 'Record expired link failures', author: 'Rafi', task: 'NC-44', sha: 'c4e91f7', merged: 'Dec 19', feature: 'expiry' },
  252: { orig: 'revert: batch approval emails into a daily digest (#252)', title: 'Withdraw daily digest batching', author: 'Mira', task: 'NC-41', sha: '2d7c9e8', merged: 'Dec 16', feature: 'digest', reverts: 244 },
  253: { orig: 'feat(metrics): track completed reviews (#253)', title: 'Track completed reviews', author: 'Mira', task: 'NC-45', sha: '', merged: '', feature: 'approval', open: true },
  254: { orig: 'feat(smtp): retry transient send failures (#254)', title: 'Retry transient send failures', author: 'Sam', task: '', sha: 'a0b3f61', merged: 'Dec 18', feature: 'platform' },
}
const COMMIT = {
  a91c3e2: { orig: 'Update button copy', title: 'Approve button label shortened', author: 'Unattributed', sha: 'a91c3e2', merged: 'Dec 17', feature: 'label', unmatched: true },
}
const entry = k => (typeof k === 'number' ? { key: k, pr: k, ...PR[k] } : { key: k, ...COMMIT[k] })

const ORDER = ['v1.6.0', 'v1.7.0', 'v1.8.0', 'main']
const REL = {
  'v1.6.0': { date: 'Dec 4', title: 'Approval emails from workflow events', summary: 'Reviewers receive one email per approval event. The link opens the workspace.', entries: [241], thumb: 'old' },
  'v1.7.0': { date: 'Dec 11', title: 'Respect opt-outs and batch digests', summary: 'Opted-out reviewers receive no email. Approval emails are batched into a daily digest.', entries: [244, 245], thumb: 'prefs',
    notes: [
      { title: 'Opted-out reviewers no longer receive email', text: 'Preferences are checked before sending. Web alerts stay unchanged.', refs: [245] },
      { title: 'Approval emails arrive as a daily digest', text: 'Reviewers receive one summary each morning instead of an email per event.', refs: [244], revertedBy: 252 },
    ],
    published: 'Dec 11 · Mira',
    amendment: { at: 'Dec 18 · Mira', text: 'Digest batching was withdrawn in v1.8.0 (#252). Reviewers missed time-sensitive approvals while waiting for the digest. The original note above is preserved as released.' } },
  'v1.8.0': { date: 'Dec 18', title: 'Open the request directly from email', summary: 'Reviewers skip the workspace search. Saving preferences shows a confirmation. Digest batching is withdrawn.', entries: [248, 249, 246, 247, 252, 'a91c3e2'], thumb: 'review' },
  'v1.8.1-rc.1': { date: 'Dec 19', title: 'Expired-link logging and send retries', summary: 'Staging candidate. The deployment failed during migration and staging rolled back to v1.8.0.', entries: [251, 254], thumb: '', rc: true, delivery: true },
}

const DEPLOYS = [
  { rel: 'v1.6.0', env: 'staging', at: 'Dec 3 · 16:02', result: 'ok', sha: '1b77e0d' },
  { rel: 'v1.6.0', env: 'production', at: 'Dec 4 · 10:15', result: 'ok', sha: '1b77e0d' },
  { rel: 'v1.7.0', env: 'staging', at: 'Dec 10 · 15:40', result: 'ok', sha: '5d0c4aa' },
  { rel: 'v1.7.0', env: 'production', at: 'Dec 11 · 11:05', result: 'ok', sha: '5d0c4aa' },
  { rel: 'v1.8.0', env: 'staging', at: 'Dec 17 · 15:10', result: 'ok', sha: '8c1d2e0' },
  { rel: 'v1.8.0', env: 'production', at: 'Dec 18 · 14:20', result: 'ok', sha: '8c1d2e0', delivery: true },
  { rel: 'v1.8.0', env: 'production', at: 'Dec 18 · 19:40', result: 'ok', sha: 'b19e44c', delivery: true, hotfix: 250, note: 'Environment-only hotfix #250 · not on staging or main release tag' },
  { rel: 'v1.8.1-rc.1', env: 'staging', at: 'Dec 19 · 10:05', result: 'fail', sha: 'c4e91f7', delivery: true, afterSync: true, note: 'Migration step timed out after 600 s. Staging rolled back to v1.8.0 at 10:21.' },
]

// Illustrated product changes proposed by the agent for v1.8.0
const CHANGES = [
  { id: 'direct', title: 'Open the request directly from email', kind: 'product', feature: 'approval', task: 'NC-42', decision: 'D04',
    why: 'Reviewers used to land in the workspace and search for the request. After an access check, the email now opens the matching request.',
    before: ['old', 'home', 'inbox', 'review'], after: ['mail', 'review'], refs: [248, 249] },
  { id: 'prefs', title: 'Confirm saved email preferences', kind: 'product', feature: 'preferences', task: 'NC-43',
    why: 'People could not tell whether a preference change applied. A saved state now follows the form. Web alerts are unchanged.',
    before: ['settings', 'prefs'], after: ['prefs', 'saved'], refs: [246] },
  { id: 'digest', title: 'Withdraw daily digest batching', kind: 'product', feature: 'digest', task: 'NC-41',
    why: 'Reviewers missed time-sensitive approvals when they arrived in the morning digest. Each event sends one email again.',
    diagram: ['Workflow event', 'Send one email', 'Reviewer'], refs: [252] },
  { id: 'deps', title: 'Template renderer update', kind: 'technical', feature: 'platform',
    why: 'Upgrades the email template renderer to 4.15.3. No visible change is expected.',
    api: 'renderTemplate("approval", { request })  // unchanged signature\n→ html: 18.2 kB (was 18.4 kB)', refs: [247] },
]
const FLAGS = [
  { tone: 'warn', text: 'Unexplained visual change: “Approve request” became “Approve”. Commit a91c3e2 has no PR or task.', key: 'a91c3e2' },
  { tone: 'warn', text: 'Stale evidence: the preferences E2E ran on rc.2 (Dec 16), not the deployed revision 8c1d2e0.' },
  { tone: 'muted', text: 'Missing evidence: access-boundary suite (NC-46) has no recorded run.' },
]

// Capabilities used for net comparison, feature tracing and verification differences
const CAPS = [
  { id: 'events', label: 'Approval emails from workflow events', feature: 'approval', kind: 'product', on: s => s.has(241), refs: [241] },
  { id: 'optout', label: 'Opted-out reviewers receive no email', feature: 'preferences', kind: 'product', on: s => s.has(245), refs: [245] },
  { id: 'digest', label: 'Daily digest batching', feature: 'digest', kind: 'product', on: s => s.has(244) && !s.has(252), refs: [244, 252] },
  { id: 'direct', label: 'Email opens the request after an access check', feature: 'approval', kind: 'product', on: s => s.has(248) && s.has(249), refs: [248, 249], verify: 'E2E approval passed on staging Dec 17' },
  { id: 'saved', label: 'Saved state after changing preferences', feature: 'preferences', kind: 'product', on: s => s.has(246), refs: [246], verify: 'E2E preferences · stale (rc.2 build)' },
  { id: 'label', label: 'Button reads “Approve”', feature: 'label', kind: 'visual', on: s => s.has('a91c3e2'), refs: ['a91c3e2'], verify: 'Visual diff flagged · unexplained' },
  { id: 'mjml', label: 'Template renderer 4.15.3', feature: 'platform', kind: 'technical', on: s => s.has(247), refs: [247] },
  { id: 'smtp', label: 'SMTP retry timeout 30 s', feature: 'platform', kind: 'technical', on: s => s.has(250), refs: [250] },
  { id: 'expired', label: 'Expired-link failures recorded', feature: 'expiry', kind: 'technical', on: s => s.has(251), refs: [251] },
  { id: 'retry', label: 'Transient send failures retried', feature: 'platform', kind: 'technical', on: s => s.has(254), refs: [254] },
]
const FEATURES = [
  { id: 'approval', name: 'Approval journey', link: 'approval' },
  { id: 'preferences', name: 'Email preferences', link: 'preferences' },
  { id: 'label', name: 'Approve button label', link: 'label' },
  { id: 'digest', name: 'Daily digest (removed)', link: '' },
  { id: 'expiry', name: 'Expired links', link: '' },
  { id: 'platform', name: 'Platform and delivery', link: '' },
]

const STEPS = [
  { id: 'open', title: 'Open the request from email', feature: 'approval', kind: 'product', ref: 248,
    pre: 'Reviewer account with access to “Travel budget”. An approval email sent after the deployment.',
    nav: ['Open the latest approval email', 'Select “Review request”'],
    expect: 'The Travel budget request opens directly. No workspace or inbox search appears.',
    shots: ['mail', 'review'], auto: { tone: 'ok', text: 'E2E approval · passed · Dec 17 on staging revision 8c1d2e0' } },
  { id: 'denied', title: 'A reviewer without access sees no details', feature: 'approval', kind: 'product', ref: 249,
    pre: 'Account without access to the request. Any approval email link.',
    nav: ['Sign in as a reviewer without access', 'Open the forwarded email link'],
    expect: 'An access notice appears. No amount, requester or office is shown.',
    shots: ['mail', 'denied'], auto: { tone: 'unknown', text: 'Access-boundary suite · no recorded run (risk accepted, NC-46)' } },
  { id: 'saved', title: 'Preference changes show a saved state', feature: 'preferences', kind: 'product', ref: 246,
    pre: 'Any signed-in user.',
    nav: ['Open Settings → Notifications', 'Turn approval emails off', 'Save'],
    expect: 'A confirmation states the change applied. Web alerts stay enabled.',
    shots: ['settings', 'prefs', 'saved'], auto: { tone: 'stale', text: 'E2E preferences · passed Dec 16 on rc.2 · stale for 8c1d2e0' } },
  { id: 'label', title: 'Approve button label', feature: 'label', kind: 'visual', ref: 'a91c3e2',
    pre: 'Reviewer account with access.',
    nav: ['Open any pending request', 'Look at the primary action'],
    expect: 'The button reads “Approve”. Confirm the change is intended.',
    shots: ['review', 'regression'], auto: { tone: 'warn', text: 'Visual diff · changed pixels · no linked PR' } },
  { id: 'digest', title: 'Each event sends one email again', feature: 'digest', kind: 'technical', ref: 252,
    pre: 'Two approval events for the same reviewer within one hour.',
    nav: ['Trigger two approval events', 'Check the mail log for the reviewer'],
    expect: 'Two separate emails are logged. No digest job is scheduled.',
    shots: [], auto: { tone: 'ok', text: 'Unit · digest scheduler removed · passed Dec 16' },
    api: 'GET /admin/mail-log?reviewer=sam\n→ 2 entries · type: approval · digest: none' },
]

// ── Separate sample: SSL request announcement (supplied pre-deployment announcement) ──
const SSL_PR = {
  3188: 'Paginate plot export endpoint', 3189: 'Fix supplier invite resend', 3190: 'Tidy map legend spacing',
  3191: 'Show geolocation upload progress', 3192: 'Validate supplier tax ID format', 3193: 'Read risk scores from mitigation-compiler v2',
  3194: 'Queue mitigation plans for the compiler', 3195: 'Update due diligence statement copy', 3196: 'Persist table filters',
  3197: 'Upgrade shared HTTP client', 3198: 'Add supplier contact role', 3199: 'Enforce TLS for supplier file uploads',
  3200: 'Lazy-load plot thumbnails', 3201: 'Add index on plots.updated_at', 3202: 'Download compliance report as CSV',
  3203: 'Fix date picker timezone', 3204: 'Keep keyboard focus inside dialogs', 3205: 'Send notifications through the v2 flag',
  3206: 'Expose certificate status field', 3207: 'Supplier onboarding checklist', 3208: 'Reduce upload chunk size',
}
const SSL_AUTH = ['Dina', 'Ken', 'Lia', 'Aris', 'Wen', 'Tomi', 'Putri']
const SSL_SERVICES = [
  { id: 'eudr-api', cur: 'v0.857.0', target: 'v0.869.3', owner: 'Dina', prs: [3188, 3193, 3194, 3197, 3201, 3206] },
  { id: 'eudr-fe', cur: 'v0.859.1', target: 'v0.869.3', owner: 'Ken', prs: [3190, 3191, 3195, 3196, 3197, 3199, 3200, 3202, 3203, 3204, 3205, 3206] },
  { id: 'supplier-portal', cur: 'v0.857.0', target: 'v0.869.3', owner: 'Lia', prs: [3189, 3192, 3197, 3198, 3199, 3207, 3208] },
]
const SSL_SIGNAL = {
  3199: { tone: 'goal', label: 'Goal', text: 'The reason for this release.' },
  3194: { tone: 'req', label: 'Requires', text: 'Requires eudr-api and mitigation-compiler.' },
  3193: { tone: 'req', label: 'Requires', text: 'Requires mitigation-compiler.' },
  3205: { tone: 'defer', label: 'Safe to defer', text: 'The v2 flag has no row yet, so v1 keeps sending. Recheck if the flag changes.' },
  3202: { tone: 'co', label: 'Co-changed', text: 'Also touched report-worker. That service is not assumed to deploy.' },
  3201: { tone: 'mig', label: 'Migration', text: 'Announcement says production migration was applied earlier. Not proof of application deployment.' },
}

const TABS = [['', 'Releases'], ['features', 'Features'], ['prs', 'PRs'], ['compare', 'Compare'], ['verify', 'Verify'], ['candidate', 'Candidate sample']]

export function mount(root, ctx) {
  const S = ctx.state || {}
  const signal = ctx.signal
  const L = ctx.local || {}
  L.env ??= 'all'
  L.snap ??= {}
  L.notes ??= { status: 'none', items: {}, published: '' }
  L.recon ??= {}
  L.verify ??= { idx: 0, results: {}, filter: { feature: 'all', env: 'staging', kind: 'all' }, issues: [] }
  L.cmp ??= { from: S.baseline || 'v1.7.0', to: S.release || 'v1.8.0', mode: 'net', explain: '' }
  L.prq ??= ''
  L.ssl ??= { view: 'service', req: '', defer: {}, owners: {}, risk: false }
  L.pending ??= {}
  L.jobs ??= {}
  L.nextTask ??= 47
  const newTask = () => 'NC-' + L.nextTask++

  const E = s => (ctx.esc ? ctx.esc(String(s ?? '')) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]))
  const I = n => (ctx.icon ? ctx.icon(n) : '')
  const cap = n => (ctx.capture ? ctx.capture(n) : '../captures/' + n + '.png')
  const toast = t => ctx.toast && ctx.toast(t)
  const scn = () => S.scenario || 'delivery'
  const empty = () => scn() === 'empty'
  const delivered = () => scn() === 'delivery'

  // ── route ──
  const id = ctx.id || ''
  let view = 'releases', sel = ''
  if (!id || id === 'releases') view = 'releases'
  else if (/^PR-?\d+$/i.test(id)) { view = 'pr'; sel = +id.replace(/\D/g, '') }
  else if (REL[id] || id === 'main' || id === 'unreleased') { view = 'release'; sel = id === 'unreleased' ? 'main' : id }
  else if (['features', 'prs', 'compare', 'verify', 'candidate'].includes(id)) view = id
  else if (id === 'ssl') view = 'candidate'
  else view = 'missing'
  const tab = view === 'pr' || view === 'release' || view === 'missing' ? '' : view === 'releases' ? '' : view

  // ── small renderers ──
  const tag = (tone, text, icon) => `<span class="ev-tag ev-${tone}">${icon ? I(icon) : ''}${E(text)}</span>`
  const status = r => r === 'ok' ? tag('ok', 'Deployed', 'check') : r === 'fail' ? tag('fail', 'Deployment failed', 'close') : r === 'stale' ? tag('stale', 'Stale evidence') : r === 'pending' ? tag('info', 'Pending promotion') : tag('unknown', 'Unknown')
  const go = (page, id, label, cls = 'ev-link') => `<button type="button" class="${cls}" data-act="go" data-arg="${E(page + '/' + id)}">${label}</button>`
  const pv = (page, id, label) => `<button type="button" class="ev-ref" data-act="preview" data-arg="${E(page + '/' + id)}" title="Preview ${E(label)}">${I('expand')}<span class="ev-sr">Preview ${E(label)}</span></button>`
  const ref = (page, id, label, title) => `<span class="ev-refpair" title="${E(title || label)}">${go(page, id, E(label))}${pv(page, id, label)}</span>`
  const prRef = k => typeof k === 'number' ? go('evolution', 'PR-' + k, '#' + k, 'ev-chip') : `<span class="ev-chip ev-chip-warn" title="Commit without PR">${E(k)}</span>`
  const img = (n, alt) => `<img src="${cap(n)}" alt="${E(alt || n + ' capture')}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ev-noshot',textContent:'Capture unavailable'}))">`
  const releasesVisible = () => Object.keys(REL).filter(v => delivered() || !REL[v].delivery)
  const deploysFor = v => DEPLOYS.filter(d => d.rel === v && (delivered() || !d.delivery))
  const outage = () => !!L.outage
  const depStatus = d => (outage() && d.afterSync ? 'unknown' : d.result)

  // ── shell of the view (rendered once) ──
  const heads = {
    releases: ['Release history', 'What shipped, where it runs and how to check it. Built from the GitHub Releases delta the team already produces.'],
    features: ['Features across releases', 'Trace one feature through every release, including reversals.'],
    prs: ['Pull requests', 'Locate a specific implementation change and where it is deployed.'],
    compare: ['Compare releases', 'Net change between two endpoints, or the progression through each release.'],
    verify: ['Guided verification', 'Walk through v1.8.0 one change at a time. Manual results stay separate from automated evidence.'],
    candidate: ['Ship #3199 · TLS for supplier uploads', 'Separate sample from the supplied pre-deployment announcement. Candidate only, not live.'],
    missing: ['Not found', ''],
  }
  const headFor = () => {
    if (view === 'pr') { const p = PR[sel]; return p ? ['PR #' + sel + ' · ' + p.title, p.orig] : ['PR #' + sel, ''] }
    if (view === 'release') return sel === 'main' ? ['Unreleased on main', 'Merged changes not yet in a release.'] : [sel + ' · ' + REL[sel].title, REL[sel].summary]
    return heads[view]
  }
  const [h1, lede] = headFor()
  root.innerHTML = `<div class="ux-ev">
    <header class="ev-head">
      <div class="ev-head-text">
        <div class="eyebrow">${view === 'candidate' ? 'Evolution · Separate sample · acme/eudr' : 'Evolution · Notification Centre · ' + REPO}</div>
        <h1>${E(h1)}</h1>
        ${lede ? `<p class="ev-lede ${view === 'pr' ? 'ev-mono' : ''}">${E(lede)}</p>` : ''}
      </div>
      <div class="ev-head-actions">
        ${view === 'candidate' ? '' : `<label class="ev-switch" title="Simulate GitHub being unreachable"><input type="checkbox" data-on="outage" ${outage() ? 'checked' : ''}><span>Simulate GitHub outage</span></label>`}
      </div>
    </header>
    <nav class="ev-tabs" aria-label="Evolution perspectives">${TABS.map(([k, n]) => `<button type="button" class="ev-tab ${k === tab ? 'on' : ''} ${k === 'candidate' ? 'ev-tab-sample' : ''}" data-act="go" data-arg="evolution/${k}" ${k === tab ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</nav>
    <div data-region="banner"></div>
    <div class="ev-main" data-region="main"></div>
  </div>`
  const $ = s => root.querySelector(s)
  const region = n => root.querySelector(`[data-region="${n}"]`)

  function renderBanner() {
    const b = region('banner')
    if (!b) return
    let h = ''
    if (outage() && view !== 'candidate') h += `<div class="ev-notice ev-notice-warn" role="status"><b>GitHub unavailable.</b> Showing evidence synchronized at ${LAST_SYNC}. Anything after that is marked Unknown, not failed. Links to GitHub are paused. <button type="button" class="btn quiet" data-act="retrySync">Retry sync</button></div>`
    if (!S.connected && !empty() && view !== 'candidate') h += `<div class="ev-notice"><span>${I('agent')} No agent connected. Original delta, deployments and evidence stay readable. Grouping, explanations and investigation need an agent.</span><button type="button" class="btn" data-act="connect">Connect agent</button></div>`
    b.innerHTML = h
  }

  // ── Releases timeline ──
  function viewReleases() {
    if (empty()) return emptyState()
    const env = L.env
    const envChips = ['all', 'production', 'staging'].map(e => `<button type="button" class="ev-seg ${env === e ? 'on' : ''}" data-act="env" data-arg="${e}">${e === 'all' ? 'All environments' : e[0].toUpperCase() + e.slice(1)}</button>`).join('')
    const rels = ['v1.8.1-rc.1', 'v1.8.0', 'v1.7.0', 'v1.6.0'].filter(v => releasesVisible().includes(v))
    const cards = rels.map(v => releaseCard(v, env)).filter(Boolean).join('')
    return `
      ${envSummary()}
      <div class="ev-toolbar"><div class="ev-segs" role="group" aria-label="Environment filter">${envChips}</div>
        <div class="ev-legend">${tag('ok', 'Deployed', 'check')}${tag('fail', 'Failed', 'close')}${tag('stale', 'Stale evidence')}${tag('unknown', 'Unknown')}</div></div>
      ${unreleasedCard()}
      <ol class="ev-timeline">${cards || '<li class="ev-empty-inline">No releases in this environment.</li>'}</ol>`
  }
  function envSummary() {
    const prodRel = delivered() ? 'v1.8.0' : 'v1.7.0'
    const stg = DEPLOYS.find(d => d.rel === 'v1.8.1-rc.1')
    const stgUnknown = outage() && delivered()
    return `<section class="ev-envs" aria-label="Current environment contents">
      <article class="ev-env">
        <div class="eyebrow">Production</div>
        <h3>${go('evolution', prodRel, prodRel, 'ev-link ev-strong')}</h3>
        <p>${delivered() ? 'Deployed Dec 18 · 14:20. Also carries <b>hotfix #250</b>, which exists only in production.' : 'Deployed Dec 11 · 11:05. v1.8.0 awaits promotion.'}</p>
        ${delivered() ? tag('warn', 'Environment-only hotfix') + ' ' + tag('stale', '1 stale check') : tag('info', 'v1.8.0 pending promotion')}
      </article>
      <article class="ev-env">
        <div class="eyebrow">Staging</div>
        <h3>${go('evolution', 'v1.8.0', 'v1.8.0', 'ev-link ev-strong')}</h3>
        <p>${!delivered() ? 'Deployed Dec 17 · 15:10. Ready for promotion review.' : stgUnknown ? `Last synchronized state at ${LAST_SYNC}. Later deployments are unknown.` : `${go('evolution', 'v1.8.1-rc.1', 'v1.8.1-rc.1')} failed ${stg.at}. Staging rolled back to v1.8.0.`}</p>
        ${delivered() ? (stgUnknown ? tag('unknown', 'Unknown since 09:12') : tag('fail', 'Last deployment failed', 'close')) : tag('ok', 'Deployed', 'check')}
      </article>
      <article class="ev-env ev-env-pending">
        <div class="eyebrow">Merged, not deployed</div>
        <h3>${go('evolution', 'main', delivered() ? '2 changes on main' : 'Nothing pending', 'ev-link ev-strong')}</h3>
        <p>${delivered() ? '#251 and #254 await a successful staging deployment.' : 'Main matches the staging candidate.'}</p>
        ${go('evolution', 'compare', 'Compare environments →')}
      </article>
    </section>`
  }
  function unreleasedCard() {
    if (!delivered()) return ''
    if (L.env === 'production') return ''
    return `<section class="ev-unreleased">
      <div class="ev-unrel-head"><div><div class="eyebrow">Unreleased · main</div><h3>Merged since v1.8.0</h3></div>${go('evolution', 'main', 'Open →', 'btn')}</div>
      <ul class="ev-delta-mini">
        ${[251, 254].map(k => `<li>${prRef(k)}<span>${E(PR[k].title)}</span>${status('pending')}</li>`).join('')}
        <li>${prRef(253)}<span>${E(PR[253].title)}</span>${tag('muted', 'Open, not merged')}</li>
      </ul>
      <p class="ev-small">${S.agreed ? `NC-44 expired-link destination agreed${S.expiry ? ': ' + E(S.expiry) : ''}. #251 covers logging only.` : 'NC-44 still needs an agreed expired-link destination. #251 covers logging only.'} ${ref('tasks', 'NC-44', 'NC-44', 'Task · Handle expired links')}</p>
    </section>`
  }
  function releaseCard(v, env) {
    const r = REL[v]
    const deps = deploysFor(v).filter(d => env === 'all' || d.env === env)
    if (env !== 'all' && !deps.length) return ''
    const pendingProd = !delivered() && v === 'v1.8.0'
    const flags = []
    if (v === 'v1.8.0') {
      flags.push(tag(S.labelReviewed ? 'ok' : 'warn', S.labelReviewed ? 'Label change reviewed' : '1 unmatched entry'))
      flags.push(tag('info', 'Accepted risk'))
      if (L.notes.status === 'published') flags.push(tag('ok', 'Notes published'))
      else flags.push(tag('muted', 'Original delta only'))
    }
    if (v === 'v1.7.0') flags.push(tag('muted', 'Amended Dec 18'))
    return `<li class="ev-rel ${r.rc ? 'ev-rel-rc' : ''}">
      <span class="ev-dot ${deps.some(d => depStatus(d) === 'fail') ? 'fail' : deps.some(d => depStatus(d) === 'unknown') ? 'unknown' : ''}" aria-hidden="true"></span>
      <article class="ev-rel-card">
        <div class="ev-rel-body">
          <div class="ev-rel-top"><span class="ev-ver">${E(v)}</span><span class="muted">${E(r.date)}</span>${r.rc ? tag('muted', 'Staging candidate') : ''}</div>
          <h3>${go('evolution', v, E(r.title), 'ev-link ev-title')}</h3>
          <p>${E(r.summary)}</p>
          <ul class="ev-deps">${deps.map(d => `<li><span class="ev-envname">${d.env}</span>${status(depStatus(d))}<span class="muted">${E(d.at)}</span>${d.note ? `<span class="ev-small">${E(outage() && d.afterSync ? 'Not in last synchronized data.' : d.note)}</span>` : ''}</li>`).join('')}
            ${pendingProd ? `<li><span class="ev-envname">production</span>${status('pending')}</li>` : ''}</ul>
          <div class="ev-flags">${flags.join('')}<span class="ev-small muted">${r.entries.length} delta entries</span></div>
          <div class="ev-actions">${go('evolution', v, 'Open release', 'btn primary')}<button type="button" class="btn quiet" data-act="github" data-arg="${E(v)}">GitHub release ${I('link')}</button></div>
        </div>
        ${r.thumb ? `<div class="ev-rel-shot">${img(r.thumb, v + ' illustrated capture')}</div>` : ''}
      </article></li>`
  }
  function emptyState() {
    return `<section class="ev-emptystate">
      <h2>No releases synchronized yet</h2>
      <p>Evolution reads the repository’s GitHub Releases for staging and production. Once the first release exists, its original delta appears here before any agent work.</p>
      <div class="ev-actions">${S.connected ? '' : '<button type="button" class="btn primary" data-act="connect">Connect agent</button>'}${go('story', '', 'Return to Story', 'btn')}${go('evolution', 'candidate', 'Explore the release candidate sample', 'btn')}</div>
      <p class="ev-small muted">Nothing is lost while empty. Story, Workshop and Brief remain available.</p>
    </section>`
  }

  // ── Release detail ──
  function viewRelease() {
    if (empty()) return emptyState()
    if (sel === 'main') return viewMain()
    if (!releasesVisible().includes(sel)) return missing()
    const r = REL[sel]
    const snap = L.snap[sel] || 'released'
    const deps = deploysFor(sel)
    return `
      <div class="ev-crumbs">${go('evolution', '', I('back') + ' All releases')}<span class="ev-sep">/</span><span>${E(sel)}</span></div>
      <div class="ev-toolbar">
        <div class="ev-segs" role="group" aria-label="Snapshot">
          <button type="button" class="ev-seg ${snap === 'released' ? 'on' : ''}" data-act="snap" data-arg="released">As released</button>
          <button type="button" class="ev-seg ${snap === 'current' ? 'on' : ''}" data-act="snap" data-arg="current">Current state</button>
        </div>
        <div class="ev-actions"><button type="button" class="btn quiet" data-act="github" data-arg="${E(sel)}">GitHub release ${I('link')}</button>${go('evolution', 'compare', 'Compare with ' + E(S.baseline || 'v1.7.0'), 'btn')}${sel === 'v1.8.0' ? go('evolution', 'verify', 'Start verification', 'btn primary') : ''}</div>
      </div>
      <div class="ev-grid">
        <div class="ev-col-main">
          ${sel === 'v1.8.0' ? notesSection(snap) : sel === 'v1.7.0' ? publishedNotes(r, snap) : r.rc ? rcSection() : `<section class="ev-sec"><h2>Notes</h2><p>${E(r.summary)}</p></section>`}
          ${deltaSection(r)}
          ${sel === 'v1.8.0' && delivered() ? reconSection() : ''}
          ${snap === 'current' ? currentSection() : ''}
        </div>
        <aside class="ev-col-side">
          <section class="ev-sec"><h2>Deployments</h2>
            <ul class="ev-deplist">${deps.map(d => `<li><div><b>${d.env}</b> ${status(depStatus(d))}</div><div class="ev-small muted">${E(d.at)} · ${d.sha ? '<span class="ev-mono">' + E(d.sha) + '</span>' : 'revision unknown'}</div>${d.note ? `<div class="ev-small">${E(outage() && d.afterSync ? 'Not in last synchronized data.' : d.note)}</div>` : ''}</li>`).join('')}
            ${!delivered() && sel === 'v1.8.0' ? `<li><div><b>production</b> ${status('pending')}</div><div class="ev-small muted">Promotion is performed by existing CI/CD. Evolution records the result.</div></li>` : ''}</ul>
            <p class="ev-small muted">Deployment history is recorded independently of editorial review.</p>
          </section>
          ${sel === 'v1.8.0' ? readinessSection() : ''}
          ${sel === 'v1.8.0' ? evidenceKey() : ''}
        </aside>
      </div>`
  }
  function evidenceKey() {
    return `<section class="ev-sec ev-key"><h2>Failed is not stale</h2>
      <dl><dt>${tag('fail', 'Deployment failed', 'close')}</dt><dd>The pipeline reported failure. Example: ${go('evolution', 'v1.8.1-rc.1', 'v1.8.1-rc.1 on staging')}.</dd>
      <dt>${tag('stale', 'Stale evidence')}</dt><dd>The deployment succeeded, but the check ran on an older build. Rerun it against 8c1d2e0.</dd>
      <dt>${tag('unknown', 'Unknown')}</dt><dd>No evidence available, for example after the last GitHub sync.</dd></dl></section>`
  }
  function deltaSection(r) {
    const grouped = L.notes.status !== 'none'
    return `<section class="ev-sec"><div class="ev-sec-head"><h2>Original delta</h2><span class="ev-small muted">From GitHub Releases · ${r.entries.length} entries · ${outage() ? 'synced ' + LAST_SYNC : 'live'}</span></div>
      <ul class="ev-delta">${r.entries.map(k => {
        const e = entry(k)
        const ch = grouped && sel === 'v1.8.0' ? CHANGES.find(c => c.refs.includes(k)) : null
        const unmatched = e.unmatched
        return `<li class="${unmatched ? 'ev-unmatched' : ''}" data-entry="${E(k)}">
          <code class="ev-orig">${E(e.orig)}</code>
          <div class="ev-delta-meta">${prRef(k)}<span class="muted">${E(e.author)} · ${E(e.sha)}</span>${e.task ? ref('tasks', e.task, e.task, 'Task ' + e.task) : ''}
          ${ch ? tag('agent', '→ ' + ch.title) : ''}
          ${unmatched ? (S.labelReviewed ? tag('ok', 'Reviewed in Feature map · no PR') : tag('warn', 'Unmatched · no PR or task')) : ''}
          ${unmatched && !S.labelReviewed ? go('features', 'label', 'Review in Feature map →') : ''}</div></li>`
      }).join('')}</ul>
      <p class="ev-small muted">A title alone cannot prove a unique match, deployment or a visible change. Repository, PR and commit identifiers are shown where available.</p></section>`
  }
  function notesSection(snap) {
    const n = L.notes
    const job = L.jobs.group
    let body = ''
    if (n.status === 'none') {
      body = `<div class="ev-placeholder">
        <p><b>No illustrated notes yet.</b> The original delta below is complete and readable. An agent can group entries into product changes, separate technical work and flag missing evidence. People review each entry before publishing.</p>
        ${job === 'running' ? `<div class="ev-progress" role="status">${I('agent')} Grouping 6 entries… <span class="ev-bar"><i></i></span></div>`
          : L.pending.group ? `<p class="ev-small">${tag('agent', 'Request kept')} Waiting for an agent connection. ${S.connected ? '<button type="button" class="btn primary" data-act="group">Send kept request</button>' : '<button type="button" class="btn" data-act="connect">Connect agent</button>'}</p>`
          : `<button type="button" class="btn primary" data-act="group">${I('agent')} Ask agent to group the delta</button>`}
      </div>`
    } else {
      const items = CHANGES.map(c => changeCard(c, n.items[c.id] || { state: 'proposed' })).join('')
      const approved = CHANGES.filter(c => (n.items[c.id] || {}).state === 'approved').length
      body = `${n.status === 'published' ? `<p class="ev-pubnote">${tag('ok', 'Published', 'check')} ${E(n.published)} · ${approved} of ${CHANGES.length} entries</p>` : ''}
        <div class="ev-flaglist"><div class="eyebrow">Agent flags</div>${FLAGS.map(f => `<p>${tag(f.tone === 'muted' ? 'unknown' : f.tone, f.tone === 'warn' ? 'Attention' : 'Missing')}${E(f.text)}${f.key && S.labelReviewed ? ' ' + tag('ok', 'Reviewed') : ''}</p>`).join('')}</div>
        <div class="ev-changes">${items}</div>
        ${n.status !== 'published' ? (n.confirming ? `<div class="ev-publish ev-confirm" role="alert"><span><b>Publish ${approved} ${approved === 1 ? 'entry' : 'entries'}?</b> Unapproved proposals are left out. Later corrections become amendments; the published snapshot is never rewritten.</span><span class="ev-change-actions"><button type="button" class="btn quiet" data-act="publishCancel">Cancel</button><button type="button" class="btn primary" data-act="publish">Confirm publication</button></span></div>`
            : `<div class="ev-publish"><span>${approved} approved · ${CHANGES.length - approved} awaiting review</span><button type="button" class="btn primary" data-act="publishAsk" ${approved ? '' : 'disabled'}>Publish ${approved || ''} approved ${approved === 1 ? 'entry' : 'entries'}</button></div>`)
          : snap === 'current' ? `<p class="ev-small muted">Later corrections will be recorded as amendments. The published snapshot stays intact.</p>` : ''}`
    }
    return `<section class="ev-sec"><div class="ev-sec-head"><h2>Illustrated notes</h2>${n.status === 'proposed' ? tag('agent', 'Agent proposal · review each entry') : n.status === 'published' ? tag('ok', 'Published') : tag('muted', 'Not generated')}</div>${body}</section>`
  }
  function changeCard(c, it) {
    const pub = L.notes.status === 'published'
    const editing = it.editing
    const text = it.text ?? c.why
    const shot = c.after ? `<div class="ev-shots">${c.before ? `<figure><figcaption>Before · ${c.before.length} steps</figcaption>${img(c.before[0], 'Before')}</figure>` : ''}<figure><figcaption>After · ${c.after.length} steps</figcaption>${img(c.after[c.after.length - 1], 'After')}</figure></div>`
      : c.diagram ? `<div class="ev-diagram">${c.diagram.map(s => `<span>${E(s)}</span>`).join(I('arrow'))}</div>`
        : c.api ? `<pre class="ev-api">${E(c.api)}</pre>` : ''
    return `<article class="ev-change ${pub || it.state === 'approved' ? 'ev-approved' : 'ev-proposed'}" data-change="${c.id}">
      <div class="ev-change-head"><span class="eyebrow">${c.kind === 'technical' ? 'Technical work' : 'Product change'}</span>${L.jobs['regen-' + c.id] === 'running' ? tag('agent', 'Regenerating…') : it.state === 'approved' ? tag('ok', 'Approved', 'check') : tag('agent', it.regen ? 'Regenerated proposal' : 'Proposed')}</div>
      <h3>${E(c.title)}</h3>
      ${editing ? `<textarea class="ev-input" rows="3" data-on="draft" data-arg="${c.id}" aria-label="Explanation for ${E(c.title)}">${E(it.draft ?? text)}</textarea>` : `<p>${E(text)}</p>`}
      ${shot}
      <div class="ev-origs"><span class="ev-small muted">Groups ${c.refs.length} original ${c.refs.length > 1 ? 'entries' : 'entry'}:</span>${c.refs.map(k => `<code class="ev-orig">${E(entry(k).orig)}</code>`).join('')}</div>
      <div class="ev-links">${c.refs.filter(k => typeof k === 'number').map(k => go('evolution', 'PR-' + k, 'PR #' + k)).join('')}${c.task ? ref('tasks', c.task, c.task, 'Task') : ''}${c.decision ? ref('plan', c.decision, 'Decision ' + c.decision.slice(1), 'Plan decision') : ''}${['approval', 'preferences'].includes(c.feature) ? go('features', c.feature, 'Feature comparison →') : ''}</div>
      ${pub ? '' : `<div class="ev-change-actions">${editing ? `<button type="button" class="btn primary" data-act="saveEdit" data-arg="${c.id}">Save</button><button type="button" class="btn quiet" data-act="cancelEdit" data-arg="${c.id}">Cancel</button>`
        : `${it.state === 'approved' ? `<button type="button" class="btn" data-act="unapprove" data-arg="${c.id}">Undo approval</button>` : `<button type="button" class="btn primary" data-act="approve" data-arg="${c.id}">${I('check')} Approve</button>`}<button type="button" class="btn" data-act="edit" data-arg="${c.id}">Edit</button><button type="button" class="btn quiet" data-act="regen" data-arg="${c.id}">Regenerate</button>`}</div>`}
    </article>`
  }
  function publishedNotes(r, snap) {
    return `<section class="ev-sec"><div class="ev-sec-head"><h2>Illustrated notes</h2>${tag('ok', 'Published ' + r.published)}</div>
      ${r.notes.map(n => `<article class="ev-change ev-approved"><h3>${E(n.title)}</h3><p>${E(n.text)}</p>
        ${snap === 'current' && n.revertedBy ? `<p>${tag('fail', 'Reverted later')} Withdrawn in v1.8.0 by ${prRef(n.revertedBy)}. ${go('evolution', 'v1.8.0', 'Open v1.8.0 →')}</p>` : ''}
        <div class="ev-links">${n.refs.map(prRef).join('')}</div></article>`).join('')}
      ${snap === 'current' ? `<div class="ev-amend"><div class="eyebrow">Amendment · ${E(r.amendment.at)}</div><p>${E(r.amendment.text)}</p></div>` : `<p class="ev-small muted">Showing the snapshot as released on ${E(r.date)}. Switch to Current state to see later amendments.</p>`}
    </section>`
  }
  function rcSection() {
    const d = DEPLOYS.find(x => x.rel === 'v1.8.1-rc.1')
    const unk = outage()
    return `<section class="ev-sec"><h2>${unk ? 'Deployment result unknown' : 'Deployment failed on staging'}</h2>
      ${unk ? `<p>The last GitHub sync (${LAST_SYNC}) predates this deployment. Its result is unknown, which is different from a failure.</p>`
        : `<div class="ev-notice ev-notice-fail">${I('close')}<span><b>${E(d.at)}.</b> ${E(d.note)}</span></div>
      <p>This is a failed deployment, not stale evidence. No production deployment exists for this candidate. Changes #251 and #254 remain merged on main.</p>`}
      <div class="ev-actions"><button type="button" class="btn" data-act="investigate" data-arg="rc">${I('agent')} Ask agent to investigate</button>${go('evolution', 'main', 'View unreleased changes')}</div>
      ${L.jobs.rc === 'done' ? `<div class="ev-agentnote"><div class="eyebrow">Agent finding · for review</div><p>The migration adds an index on <code>link_failures.created_at</code> while staging holds 4.1 M rows. A concurrent index build would avoid the timeout. Proposed follow-up: split the migration.</p></div>` : L.jobs.rc === 'running' ? `<p class="ev-progress">${I('agent')} Investigating… <span class="ev-bar"><i></i></span></p>` : L.pending.rc ? `<p class="ev-small">${tag('agent', 'Request kept')} Connect an agent to send it.</p>` : ''}
    </section>`
  }
  function readinessSection() {
    return `<section class="ev-sec"><h2>Readiness at release</h2>
      <ul class="ev-checks">
        <li><span class="ev-level">Required</span><div><b>E2E approval journey</b><br>${tag('ok', 'Passed', 'check')} <span class="ev-small muted">automated · staging Dec 17</span></div></li>
        <li><span class="ev-level">Required</span><div><b>Migrations dry run</b><br>${tag('ok', 'Passed', 'check')} <span class="ev-small muted">automated · none needed</span></div></li>
        <li><span class="ev-level">Waivable</span><div><b>Access-boundary suite</b><br>${tag('info', 'Risk accepted')}<p class="ev-small">Rafi (accountable): “Manual access checks passed on staging. Automated suite follows.” Follow-up ${ref('tasks', 'NC-46', 'NC-46', 'Task · Test access boundaries')}</p></div></li>
        <li><span class="ev-level">Advisory</span><div><b>Visual differences</b><br>${S.labelReviewed ? tag('ok', 'Label change reviewed') : tag('warn', '1 unexplained change')}</div></li>
        <li><span class="ev-level">Info</span><div><b>Review completion rate</b><br>${tag('unknown', 'Not measured')} <span class="ev-small muted">NC-45 · #253 open</span></div></li>
      </ul></section>`
  }
  function reconSection() {
    const planned = [246, 247, 248, 249, 252, 254]
    const observed = [246, 247, 248, 249, 252, 'a91c3e2']
    const items = [
      { id: 'missing', tone: 'fail', label: 'Missing', title: '#254 planned but not deployed', text: 'Merged Dec 18 after the v1.8.0 tag. Now on main and in the failed rc.1.', refs: [254] },
      { id: 'unexpected', tone: 'warn', label: 'Unexpected', title: 'a91c3e2 deployed without being planned', text: '“Update button copy” changed the Approve label. No PR or task.', refs: ['a91c3e2'] },
      { id: 'hotfix', tone: 'info', label: 'Environment-only', title: 'Hotfix #250 only in production', text: 'Deployed Dec 18 · 19:40 directly to production. Not in staging or the release tag.', refs: [250] },
    ]
    const st = L.recon
    return `<section class="ev-sec"><div class="ev-sec-head"><h2>Reconciliation</h2><span class="ev-small muted">Candidate preserved · observed revision 8c1d2e0 + b19e44c</span></div>
      <div class="ev-recon">
        <div><div class="eyebrow">Candidate (as planned Dec 17)</div><ul>${planned.map(k => `<li class="${observed.includes(k) ? '' : 'ev-miss'}">${prRef(k)} ${E(entry(k).title)}</li>`).join('')}</ul></div>
        <div><div class="eyebrow">Observed in production</div><ul>${observed.map(k => `<li class="${planned.includes(k) ? '' : 'ev-extra'}">${prRef(k)} ${E(entry(k).title)}</li>`).join('')}<li class="ev-extra">${prRef(250)} ${E(PR[250].title)}</li></ul></div>
      </div>
      <ul class="ev-discrep">${items.map(i => {
        const s = st[i.id] || {}
        return `<li><div>${tag(i.tone, i.label)} <b>${E(i.title)}</b><p class="ev-small">${E(i.text)}</p>
          ${s.ack ? `<p class="ev-small">${tag('ok', 'Acknowledged', 'check')} by you${s.follow ? ' · follow-up ' + E(s.follow) + ' drafted' : ''}</p>` : ''}
          ${i.id === 'unexpected' && S.labelReviewed ? `<p class="ev-small">${tag('ok', 'Feature map: label accepted as intended')}</p>` : ''}
          ${s.agent ? `<p class="ev-agentnote ev-small">Agent finding, for review: ${E(s.agent)}</p>` : L.jobs['recon-' + i.id] === 'running' ? `<p class="ev-small">${tag('agent', 'Investigating…')}</p>` : L.pending['recon-' + i.id] ? `<p class="ev-small">${tag('agent', 'Request kept')} Connect an agent to send it.</p>` : ''}</div>
          <div class="ev-change-actions">${s.ack ? '' : `<button type="button" class="btn" data-act="ack" data-arg="${i.id}">Acknowledge</button>`}${s.follow ? '' : `<button type="button" class="btn quiet" data-act="follow" data-arg="${i.id}">Create follow-up</button>`}${s.agent ? '' : `<button type="button" class="btn quiet" data-act="investigate" data-arg="${i.id}">${I('agent')} Investigate</button>`}</div></li>`
      }).join('')}</ul>
      <p class="ev-small muted">Reconciliation never rewrites the candidate. Proposed corrections to the notes appear as amendments once published.</p></section>`
  }
  function currentSection() {
    if (sel === 'v1.8.0') return `<section class="ev-sec ev-current"><h2>Since release · current state</h2>
      <ul class="ev-trace">
        <li>${tag(S.labelReviewed ? 'ok' : 'warn', S.labelReviewed ? 'Reviewed' : 'Open')} Label change ${S.labelReviewed ? 'accepted in Feature map as intended.' : 'still awaits review.'} ${go('features', 'label', 'Feature map →')}</li>
        <li>${tag(S.agreed ? 'ok' : 'warn', S.agreed ? 'Agreed' : 'Open')} Expired-link destination ${S.agreed ? (S.expiry ? '“' + E(S.expiry) + '”' : '') + ' agreed in Plan map.' : 'not yet agreed.'} ${ref('plan', 'expiry', 'Plan decision', 'Expired-link destination')} Later work: ${prRef(251)}</li>
        <li>${tag('info', 'Forward')} #254 retries will ship in a later release. ${go('evolution', 'main', 'Unreleased →')}</li>
        <li>${tag('muted', 'Backward')} Requirement: ${ref('workshop', 'prd', 'PRD source', 'Approval notifications · PRD')} · ${ref('brief', 'v1', 'Brief v1', 'Brief')}</li>
      </ul></section>`
    return ''
  }
  function viewMain() {
    if (!delivered()) return `<div class="ev-crumbs">${go('evolution', '', I('back') + ' All releases')}</div><section class="ev-sec"><p>Main matches the v1.8.0 candidate. Nothing is unreleased.</p></section>`
    return `<div class="ev-crumbs">${go('evolution', '', I('back') + ' All releases')}<span class="ev-sep">/</span><span>Unreleased</span></div>
      <section class="ev-sec"><h2>Merged on main</h2><ul class="ev-delta">${[251, 254, 253].map(k => `<li><code class="ev-orig">${E(PR[k].orig)}</code><div class="ev-delta-meta">${prRef(k)}${PR[k].open ? tag('muted', 'Open, not merged') : tag('info', 'Merged ' + PR[k].merged)}${PR[k].task ? ref('tasks', PR[k].task, PR[k].task, 'Task') : ''}${k === 251 ? tag('fail', 'rc.1 failed on staging') : ''}</div></li>`).join('')}</ul>
      <p class="ev-small muted">Not deployed to any environment. Final state cannot be established yet.</p></section>`
  }

  // ── PR detail ──
  function viewPR() {
    const p = PR[sel]
    if (!p || empty()) return missing()
    const rel = Object.keys(REL).find(v => REL[v].entries.includes(sel)) || (p.hotfix ? 'v1.8.0' : 'main')
    const relVisible = releasesVisible().includes(rel)
    const deps = p.hotfix ? DEPLOYS.filter(d => d.hotfix === sel && delivered()) : relVisible ? deploysFor(rel) : []
    const change = CHANGES.find(c => c.refs.includes(sel))
    const step = STEPS.find(s => s.ref === sel)
    return `<div class="ev-crumbs">${go('evolution', '', I('back') + ' All releases')}<span class="ev-sep">/</span>${relVisible ? go('evolution', rel, E(rel)) : '<span>main</span>'}<span class="ev-sep">/</span><span>#${sel}</span></div>
      <div class="ev-grid">
        <div class="ev-col-main">
          <section class="ev-sec"><h2>What changed and why</h2>
            <p class="ev-big">${E(change ? change.why : p.title + '.')}</p>
            <dl class="ev-meta"><dt>Original title</dt><dd><code class="ev-orig">${E(p.orig)}</code></dd><dt>Repository</dt><dd class="ev-mono">${REPO}</dd><dt>Commit</dt><dd class="ev-mono">${E(p.sha || 'not merged')}</dd><dt>Author</dt><dd>${E(p.author)}</dd><dt>Merged</dt><dd>${E(p.merged || '—')}</dd>
            ${change && change.refs.length > 1 ? `<dt>Grouped with</dt><dd>${change.refs.filter(k => k !== sel).map(prRef).join(' ')} as “${E(change.title)}”</dd>` : ''}
            ${p.reverts ? `<dt>Reverts</dt><dd>${prRef(p.reverts)} from v1.7.0</dd>` : ''}</dl>
          </section>
          ${change && change.before ? compareSection(change) : change && (change.diagram || change.api) ? `<section class="ev-sec"><h2>No screen change</h2>${change.diagram ? `<div class="ev-diagram">${change.diagram.map(s => `<span>${E(s)}</span>`).join(I('arrow'))}</div>` : `<pre class="ev-api">${E(change.api)}</pre>`}</section>` : ''}
          ${step ? `<section class="ev-sec"><h2>How to check it</h2><p>${E(step.expect)}</p>${go('evolution', 'verify', 'Verify this change →', 'btn')}</section>` : ''}
        </div>
        <aside class="ev-col-side">
          <section class="ev-sec"><h2>Environments</h2>
            ${deps.length ? `<ul class="ev-deplist">${deps.map(d => `<li><div><b>${d.env}</b> ${status(depStatus(d))}</div><div class="ev-small muted">${E(d.rel)} · ${E(d.at)}</div></li>`).join('')}</ul>` : `<p>${status(p.open ? 'unknown' : 'pending')} ${p.open ? 'Not merged.' : 'Not deployed to any environment.'}</p>`}
            ${!delivered() && rel === 'v1.8.0' ? `<p>${status('pending')} production</p>` : ''}
          </section>
          <section class="ev-sec"><h2>Trace</h2><ul class="ev-tracelist">
            ${p.task ? `<li><span class="eyebrow">Task</span>${ref('tasks', p.task, p.task + ' · ' + ((S.tasks || []).find(t => t.id === p.task)?.title || ''), 'Task')}</li>` : '<li><span class="eyebrow">Task</span><span class="muted">None linked</span></li>'}
            ${change && change.decision ? `<li><span class="eyebrow">Decision</span>${ref('plan', change.decision, 'Decision 04 · Link straight to the request', 'Plan decision')}</li>` : ''}
            ${p.feature === 'approval' || p.feature === 'preferences' ? `<li><span class="eyebrow">Changed step</span>${ref('features', p.feature, p.feature === 'approval' ? 'Approval journey comparison' : 'Preferences journey comparison', 'Feature map')}</li>` : ''}
            ${p.task ? `<li><span class="eyebrow">Source</span>${ref('workshop', 'prd', 'Approval notifications · PRD', 'Workshop source')}</li>` : ''}
            ${relVisible ? `<li><span class="eyebrow">Release</span>${go('evolution', rel, E(rel))}</li>` : ''}
          </ul></section>
        </aside>
      </div>`
  }
  function compareSection(c) {
    return `<section class="ev-sec"><div class="ev-sec-head"><h2>Before and after</h2>${go('features', c.feature, 'Open Feature map comparison →')}</div>
      <div class="ev-swipe" style="--pos:50%"><div class="ev-swipe-a">${img(c.before[0], 'Before: ' + c.before[0])}<span class="ev-swipe-label">v1.7.0</span></div><div class="ev-swipe-b">${img(c.after[0], 'After: ' + c.after[0])}<span class="ev-swipe-label ev-r">v1.8.0</span></div>
        <input type="range" min="0" max="100" value="50" data-on="swipe" aria-label="Reveal before or after"></div>
      <div class="ev-journeys">
        ${['before', 'after'].map(k => `<div class="ev-journey"><div class="eyebrow">${k === 'before' ? 'v1.7.0 · ' : 'v1.8.0 · '}${c[k].length} steps</div><ol data-replay="${c.id}-${k}">${c[k].map((s, i) => `<li><span class="ev-n">${i + 1}</span>${img(s)}</li>`).join('')}</ol></div>`).join('')}
      </div>
      <div class="ev-actions"><button type="button" class="btn" data-act="replay" data-arg="${c.id}-after">${I('arrow')} Replay new journey</button><button type="button" class="btn quiet" data-act="replay" data-arg="${c.id}-before">Replay previous</button></div>
    </section>`
  }

  // ── Features perspective ──
  function viewFeatures() {
    if (empty()) return emptyState()
    const cols = delivered() ? ORDER : ORDER.slice(0, 3)
    const sets = cumSets(cols)
    return `<section class="ev-sec"><p class="muted">Each row follows one feature. Cells show the PRs that changed it in that release. Reversals stay visible.</p>
      <div class="ev-matrix" style="--cols:${cols.length}" role="table">
        <div class="ev-mrow ev-mhead" role="row"><span role="columnheader">Feature</span>${cols.map(c => `<span role="columnheader">${c === 'main' ? 'Unreleased' : go('evolution', c, c)}</span>`).join('')}</div>
        ${FEATURES.map(f => `<div class="ev-mrow" role="row"><span role="rowheader"><b>${f.link ? go('features', f.link, E(f.name)) : E(f.name)}</b></span>${cols.map((c, ci) => {
          const items = (c === 'main' ? [251, 254] : REL[c].entries).filter(k => entry(k).feature === f.id)
          const extra = c === 'v1.8.0' && f.id === 'platform' && delivered() ? [250] : []
          const caps = CAPS.filter(x => x.feature === f.id)
          const gone = caps.some(x => ci > 0 && x.on(sets[ci - 1]) && !x.on(sets[ci]))
          return `<span role="cell" class="${items.length + extra.length ? 'ev-has' : ''}">${items.map(prRef).join('')}${extra.map(k => `<span title="Production only">${prRef(k)}</span>`).join('')}${gone ? tag('fail', 'Reverted') : ''}${c === 'main' && items.length ? tag('info', 'Undeployed') : ''}</span>`
        }).join('')}</div>`).join('')}
      </div></section>`
  }
  function cumSets(cols) {
    const out = []; const s = new Set()
    cols.forEach(c => { (c === 'main' ? REL['v1.8.1-rc.1'].entries : REL[c].entries).forEach(k => s.add(k)); out.push(new Set(s)) })
    return out
  }

  // ── PRs perspective ──
  function viewPRs() {
    if (empty()) return emptyState()
    return `<div class="ev-toolbar"><label class="ev-search">${I('search')}<input type="search" placeholder="Find by number, title, author or task" value="${E(L.prq)}" data-on="prq" aria-label="Find pull request"></label>
      <div class="ev-segs" role="group" aria-label="Environment filter">${['all', 'production', 'staging'].map(e => `<button type="button" class="ev-seg ${L.env === e ? 'on' : ''}" data-act="env" data-arg="${e}">${e === 'all' ? 'All' : e[0].toUpperCase() + e.slice(1)}</button>`).join('')}</div></div>
      <div class="ev-prtable" data-region="prlist">${prRows()}</div>`
  }
  function prEnv(k) {
    const p = PR[k]
    if (p.open) return { production: 'none', staging: 'none', rel: '—' }
    if (p.hotfix) return { production: delivered() ? 'ok' : 'none', staging: 'none', rel: 'hotfix' }
    const rel = Object.keys(REL).find(v => !REL[v].rc && REL[v].entries.includes(k))
    if (!rel) return { production: 'none', staging: delivered() ? (outage() ? 'unknown' : 'fail') : 'none', rel: 'main' }
    const d = deploysFor(rel)
    return { production: d.some(x => x.env === 'production') ? 'ok' : 'pending', staging: 'ok', rel }
  }
  function prRows() {
    const q = L.prq.trim().toLowerCase()
    const keys = Object.keys(PR).map(Number).filter(k => delivered() || ![250, 251, 254, 253].includes(k)).sort((a, b) => b - a)
    const rows = keys.filter(k => {
      const p = PR[k]; const e = prEnv(k)
      if (L.env !== 'all' && !['ok', 'fail', 'unknown'].includes(e[L.env])) return false
      return !q || (k + ' ' + p.orig + ' ' + p.title + ' ' + p.author + ' ' + p.task).toLowerCase().includes(q)
    })
    const cell = s => s === 'none' ? '<span class="muted">—</span>' : status(s)
    return rows.length ? `<div class="ev-prrow ev-prhead"><span>PR</span><span>Original title</span><span>Release</span><span>Staging</span><span>Production</span></div>` + rows.map(k => {
      const p = PR[k], e = prEnv(k)
      return `<div class="ev-prrow">${go('evolution', 'PR-' + k, '#' + k, 'ev-chip')}<span><code class="ev-orig">${E(p.orig)}</code><span class="ev-small muted"> ${E(p.author)}${p.task ? ' · ' + E(p.task) : ''}</span></span><span>${e.rel === 'hotfix' ? tag('warn', 'Hotfix') : e.rel === 'main' ? tag('muted', 'Unreleased') : e.rel === '—' ? tag('muted', 'Open') : go('evolution', e.rel, e.rel)}</span><span data-label="Staging">${cell(e.staging)}</span><span data-label="Production">${cell(e.production)}</span></div>`
    }).join('') : '<p class="ev-empty-inline">No pull requests match. Clear the search or switch environment.</p>'
  }

  // ── Compare ──
  const ENDPOINTS = () => delivered() ? ['v1.6.0', 'v1.7.0', 'v1.8.0', 'staging', 'production', 'main'] : ['v1.6.0', 'v1.7.0', 'v1.8.0', 'staging', 'production']
  function endpoint(e) {
    if (e === 'production') return delivered() ? { idx: 2, extras: [250] } : { idx: 1, extras: [] }
    if (e === 'staging') return { idx: 2, extras: [] }
    if (e === 'main') return { idx: 3, extras: [] }
    return { idx: ORDER.indexOf(e), extras: [] }
  }
  function setAt(idx, extras) {
    const s = new Set(extras)
    ORDER.slice(0, idx + 1).forEach(v => (v === 'main' ? [251, 254] : REL[v].entries).forEach(k => s.add(k)))
    return s
  }
  function viewCompare() {
    if (empty()) return emptyState()
    const c = L.cmp
    if (!ENDPOINTS().includes(c.from)) c.from = 'v1.7.0'
    if (!ENDPOINTS().includes(c.to)) c.to = 'v1.8.0'
    const opt = cur => ENDPOINTS().map(e => `<option value="${e}" ${e === cur ? 'selected' : ''}>${e === 'staging' || e === 'production' ? e[0].toUpperCase() + e.slice(1) + ' (now)' : e === 'main' ? 'main (unreleased)' : e}</option>`).join('')
    return `<div class="ev-toolbar ev-cmpbar">
        <label class="ev-field"><span class="eyebrow">From</span><select data-on="cmpFrom">${opt(c.from)}</select></label>
        <button type="button" class="btn quiet" data-act="swap" aria-label="Swap endpoints">${I('left')}${I('right')}</button>
        <label class="ev-field"><span class="eyebrow">To</span><select data-on="cmpTo">${opt(c.to)}</select></label>
        <div class="ev-segs" role="group" aria-label="Comparison mode"><button type="button" class="ev-seg ${c.mode === 'net' ? 'on' : ''}" data-act="mode" data-arg="net">Net change</button><button type="button" class="ev-seg ${c.mode === 'prog' ? 'on' : ''}" data-act="mode" data-arg="prog">Progression</button></div>
      </div>
      <div data-region="cmp">${cmpBody()}</div>`
  }
  function cmpBody() {
    const c = L.cmp
    const A = endpoint(c.from), B = endpoint(c.to)
    const lo = Math.min(A.idx, B.idx), hi = Math.max(A.idx, B.idx)
    const sA = setAt(A.idx, A.extras), sB = setAt(B.idx, B.extras)
    const notes = []
    if (c.to === 'main' || c.from === 'main') notes.push('main is not deployed anywhere. The final state cannot be established from this evidence.')
    if (outage() && [c.from, c.to].includes('staging')) notes.push(`Staging is shown as of ${LAST_SYNC}. Later deployments are unknown.`)
    if (A.idx > B.idx) notes.push('The endpoints run backwards in time. Additions appear as removals.')
    let body
    if (c.mode === 'net') {
      const changed = CAPS.filter(x => x.on(sA) !== x.on(sB))
      const common = A.extras.filter(k => B.extras.includes(k))
      const netted = CAPS.filter(x => x.on(sA) === x.on(sB) && ORDER.slice(lo, hi + 1).some((_, i) => x.on(setAt(lo + i, common)) !== x.on(sA)))
      const groups = ['product', 'visual', 'technical'].map(k => [k, changed.filter(x => x.kind === k)]).filter(g => g[1].length)
      body = `${groups.length ? groups.map(([k, list]) => `<section class="ev-sec"><h2>${k === 'product' ? 'Product' : k === 'visual' ? 'Visual' : 'Technical'} · ${list.length}</h2><ul class="ev-netlist">${list.map(x => `<li>${x.on(sB) ? tag('ok', 'Added') : tag('fail', 'Removed')}<span>${E(x.label)}</span><span class="ev-netrefs">${x.refs.map(prRef).join('')}${x.feature === 'approval' || x.feature === 'preferences' || x.feature === 'label' ? go('features', x.feature, 'Step →') : ''}</span>${x.verify && x.on(sB) ? `<span class="ev-small muted ev-netver">Verification: ${E(x.verify)}</span>` : ''}</li>`).join('')}</ul></section>`).join('')
        : '<section class="ev-sec"><p>No net differences between these endpoints.</p></section>'}
        ${netted.length ? `<section class="ev-sec ev-netted"><h2>Netted out · no change at endpoints</h2><ul class="ev-netlist">${netted.map(x => `<li>${tag('muted', 'Reversed')}<span>${E(x.label)}</span><span class="ev-netrefs">${x.refs.map(prRef).join('')}</span><span class="ev-small muted ev-netver">Introduced and withdrawn between endpoints. See Progression for the rollback rationale.</span></li>`).join('')}</ul></section>` : ''}`
    } else {
      const steps = []
      for (let i = lo + 1; i <= hi; i++) {
        const prev = setAt(i - 1, []), cur = setAt(i, [])
        steps.push([ORDER[i], CAPS.filter(x => x.on(prev) !== x.on(cur)).map(x => [x, x.on(cur)])])
      }
      if (!A.extras.length !== !B.extras.length) steps.push(['production only', [[CAPS.find(x => x.id === 'smtp'), B.extras.length > 0]]])
      body = steps.length ? `<ol class="ev-prog">${steps.map(([v, list]) => `<li><div class="ev-prog-head">${v === 'main' ? '<b>Unreleased · main</b>' : v === 'production only' ? '<b>Environment-only hotfix</b>' : go('evolution', v, '<b>' + v + '</b>')}<span class="muted">${v === 'main' || v === 'production only' ? '' : E(REL[v].date)}</span></div>
        <ul class="ev-netlist">${list.map(([x, on]) => `<li>${on ? tag('ok', 'Added') : tag('fail', 'Removed')}<span>${E(x.label)}</span><span class="ev-netrefs">${x.refs.map(prRef).join('')}</span>${x.id === 'digest' && !on ? '<span class="ev-small muted ev-netver">Rollback rationale: reviewers missed time-sensitive approvals in the digest.</span>' : ''}</li>`).join('')}</ul></li>`).join('')}</ol>` : '<section class="ev-sec"><p>Same release. Nothing in between.</p></section>'
    }
    const job = L.jobs.explain
    return `${notes.map(n => `<div class="ev-notice ev-notice-warn">${E(n)}</div>`).join('')}${body}
      <section class="ev-sec ev-explain"><div class="ev-sec-head"><h2>Explanation</h2><span class="ev-small muted">Optional · agent</span></div>
      ${c.explain && c.explainKey === c.from + c.to ? `<div class="ev-agentnote"><div class="eyebrow">Agent explanation · not reviewed</div><p>${E(c.explain)}</p></div>`
        : job === 'running' ? `<p class="ev-progress">${I('agent')} Explaining… <span class="ev-bar"><i></i></span></p>`
          : L.pending.explain ? `<p class="ev-small">${tag('agent', 'Request kept')} ${S.connected ? '<button type="button" class="btn primary" data-act="explain">Send kept request</button>' : 'Connect an agent to send it. <button type="button" class="btn" data-act="connect">Connect agent</button>'}</p>`
            : `<button type="button" class="btn" data-act="explain">${I('agent')} Explain this difference</button>`}</section>`
  }

  // ── Guided verification ──
  function viewVerify() {
    if (empty()) return emptyState()
    const v = L.verify
    const f = v.filter
    const list = stepsFiltered()
    const done = STEPS.filter(s => v.results[s.id + '@' + f.env]).length
    const sel = (key, opts) => `<label class="ev-field"><span class="eyebrow">${key === 'kind' ? 'Category' : key[0].toUpperCase() + key.slice(1)}</span><select data-on="vf" data-arg="${key}">${opts.map(([val, n]) => `<option value="${val}" ${f[key] === val ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`
    return `<div class="ev-toolbar">
        ${sel('feature', [['all', 'All features'], ['approval', 'Approval journey'], ['preferences', 'Email preferences'], ['label', 'Button label'], ['digest', 'Digest']])}
        ${sel('env', [['staging', 'Staging'], ['production', delivered() ? 'Production' : 'Production (pending)']])}
        ${sel('kind', [['all', 'All'], ['product', 'Product'], ['visual', 'Visual'], ['technical', 'Technical']])}
        <div class="ev-vprog" aria-label="Manual progress"><span>${done} of ${STEPS.length} checked on ${f.env}</span><span class="ev-meter"><i style="width:${(done / STEPS.length) * 100}%"></i></span></div>
      </div>
      <div class="ev-verify">
        <ol class="ev-steplist">${list.map((s, i) => {
          const r = v.results[s.id + '@' + f.env]
          return `<li><button type="button" class="ev-stepbtn ${i === clampIdx(list) ? 'on' : ''}" data-act="vgo" data-arg="${i}"><span class="ev-n">${i + 1}</span><span>${E(s.title)}</span>${r ? tag(r.status === 'verified' ? 'ok' : r.status === 'issue' ? 'fail' : 'muted', r.status === 'verified' ? 'Verified' : r.status === 'issue' ? 'Issue' : 'Skipped') : ''}</button></li>`
        }).join('') || '<li class="ev-empty-inline">No steps match these filters.</li>'}</ol>
        <div data-region="vstep">${list.length ? stepCard(list) : ''}</div>
      </div>
      ${v.issues.length ? `<section class="ev-sec"><h2>Reported issues</h2><ul class="ev-issues">${v.issues.map(i => `<li>${tag('fail', i.id)}<div><b>${E(i.title)}</b><p class="ev-small">${E(i.note || 'No comment')}${i.shot ? ' · screenshot attached' : ''}</p><p class="ev-small muted">Linked to v1.8.0 · ${E(i.feature)} · ${typeof i.ref === 'number' ? 'PR #' + i.ref : 'commit ' + E(i.ref)} · ${E(i.env)}</p></div></li>`).join('')}</ul></section>` : ''}`
  }
  function stepsFiltered() {
    const f = L.verify.filter
    return STEPS.filter(s => (f.feature === 'all' || s.feature === f.feature) && (f.kind === 'all' || s.kind === f.kind))
  }
  function clampIdx(list) { const v = L.verify; v.idx = Math.max(0, Math.min(v.idx, list.length - 1)); return v.idx }
  function stepCard(list) {
    const v = L.verify
    const i = clampIdx(list), s = list[i]
    const env = v.filter.env
    const key = s.id + '@' + env
    const r = v.results[key]
    const prodBlocked = env === 'production' && !delivered()
    const firstOpen = STEPS.findIndex(x => !v.results[x.id + '@' + env])
    const autoTone = s.auto.tone === 'ok' ? tag('ok', 'Automated', 'check') : s.auto.tone === 'stale' ? tag('stale', 'Automated · stale') : s.auto.tone === 'warn' ? tag('warn', 'Automated · flagged') : tag('unknown', 'Automated · unknown')
    return `<article class="ev-step">
      <div class="ev-step-head"><span class="eyebrow">Step ${i + 1} of ${list.length} · ${s.kind}</span>${r ? tag(r.status === 'verified' ? 'ok' : r.status === 'issue' ? 'fail' : 'muted', 'Manual · ' + r.status) : tag('muted', 'Manual · not checked')}</div>
      <h2>${E(s.title)}</h2>
      ${prodBlocked ? `<div class="ev-notice ev-notice-warn">v1.8.0 is not in production yet. Verify on staging, or wait for promotion.</div>` : ''}
      <div class="ev-stepgrid">
        <div>
          <h4>Before you start</h4><p>${E(s.pre)}</p>
          <h4>Go to</h4><ol class="ev-navsteps">${s.nav.map(n => `<li>${E(n)}</li>`).join('')}</ol>
          <div class="ev-envlink"><button type="button" class="btn" data-act="envlink" data-arg="${env}">${I('link')} Open ${env}</button></div>
          <h4>Expected</h4><p class="ev-expect">${E(s.expect)}</p>
          <div class="ev-auto">${autoTone}<span class="ev-small">${E(s.auto.text)}</span></div>
          ${s.id === 'label' && S.labelReviewed ? `<p class="ev-small">${tag('ok', 'Feature map')} The label change was accepted as intended.</p>` : ''}
        </div>
        <div class="ev-stepshots">${s.shots.length ? `<ol class="ev-replay" data-replay="step-${s.id}">${s.shots.map((n, j) => `<li><span class="ev-n">${j + 1}</span>${img(n)}</li>`).join('')}</ol><button type="button" class="btn quiet" data-act="replay" data-arg="step-${s.id}">${I('arrow')} Replay journey</button>` : `<pre class="ev-api">${E(s.api)}</pre>`}</div>
      </div>
      ${v.issueOpen === key ? `<div class="ev-issueform">
          <label><span class="eyebrow">What went wrong</span><textarea class="ev-input" rows="3" data-on="issueNote" placeholder="Describe what you saw instead">${E(v.issueDraft || '')}</textarea></label>
          <label class="ev-check"><input type="checkbox" data-on="issueShot" ${v.issueShot ? 'checked' : ''}> Attach current screenshot</label>
          <p class="ev-small muted">Creates a corrective task linked to v1.8.0, ${E(s.feature)} and ${typeof s.ref === 'number' ? 'PR #' + s.ref : 'commit ' + E(s.ref)}.</p>
          <div class="ev-change-actions"><button type="button" class="btn primary" data-act="vissue">Report issue</button><button type="button" class="btn quiet" data-act="vissueCancel">Cancel</button></div></div>` : ''}
      <div class="ev-stepactions">
        <button type="button" class="btn quiet" data-act="vprev" ${i ? '' : 'disabled'}>${I('left')} Previous</button>
        <span class="ev-grow"></span>
        ${firstOpen >= 0 && STEPS[firstOpen].id !== s.id ? `<button type="button" class="btn quiet" data-act="vresume">Resume at first unchecked</button>` : ''}
        <button type="button" class="btn quiet" data-act="vmark" data-arg="skipped" ${prodBlocked ? 'disabled' : ''}>Skip</button>
        <button type="button" class="btn" data-act="vopen" ${prodBlocked ? 'disabled' : ''}>Report issue</button>
        <button type="button" class="btn primary" data-act="vmark" data-arg="verified" ${prodBlocked ? 'disabled' : ''}>${I('check')} Verified</button>
      </div>
    </article>`
  }

  // ── Candidate sample (SSL announcement) ──
  function viewCandidate() {
    const st = L.ssl
    const active = SSL_SERVICES.filter(s => !st.defer[s.id])
    const entries = active.reduce((n, s) => n + s.prs.length, 0)
    const distinct = new Set(active.flatMap(s => s.prs)).size
    const allOwners = SSL_SERVICES.every(s => st.defer[s.id] || st.owners[s.id])
    const reqOk = !!st.req
    const ready = reqOk && allOwners && st.risk
    const goalShipped = SSL_SERVICES.filter(s => s.prs.includes(3199)).every(s => !st.defer[s.id])
    return `<div class="ev-notice"><span><b>Separate sample.</b> From a supplied pre-deployment announcement. Generating or sending deployment announcements stays outside Evolution.</span></div>
      <div class="ev-cand-summary">
        <div class="ev-stat"><b>${active.length}</b><span>services</span></div>
        <div class="ev-stat"><b>${entries}</b><span>service entries</span></div>
        <div class="ev-stat"><b>${distinct}</b><span>distinct PRs</span></div>
        <div class="ev-stat ev-stat-status">${ready ? tag('ok', 'Ready · not live', 'check') : tag('warn', 'Not ready')}<span class="ev-small">${ready ? 'CI/CD performs the deployment. Evolution observes the result and reconciles.' : 'Resolve required items below.'}</span></div>
      </div>
      <p class="ev-small muted">Selected services ship everything already on main. Individual PRs cannot be excluded from the build. Repository identity, commit SHAs and deployment results still need separate evidence.</p>
      ${goalShipped ? '' : `<div class="ev-notice ev-notice-warn">Deferring a service that carries #3199 leaves the goal unshipped there.</div>`}
      <section class="ev-sec"><h2>Services</h2><div class="ev-svc">
        ${SSL_SERVICES.map(s => `<div class="ev-svcrow ${st.defer[s.id] ? 'ev-deferred' : ''}"><b class="ev-mono">${s.id}</b><span class="ev-mono">${s.cur} → ${s.target}</span><span>${s.prs.length} PR entries</span><span>Owner ${s.owner}: ${st.owners[s.id] ? tag('ok', 'Responded', 'check') : tag('muted', 'Awaiting response')}</span>
          <span class="ev-svcact">${st.owners[s.id] ? '' : `<button type="button" class="btn quiet" data-act="owner" data-arg="${s.id}">Record response</button>`}<button type="button" class="btn quiet" data-act="defer" data-arg="${s.id}">${st.defer[s.id] ? 'Include service' : 'Defer service'}</button></span></div>`).join('')}
      </div><p class="ev-small muted">Silence is not approval. A service ships only after its owner explicitly responds.</p></section>
      <section class="ev-sec"><div class="ev-sec-head"><h2>Scope</h2><div class="ev-segs" role="group" aria-label="Scope view"><button type="button" class="ev-seg ${st.view === 'service' ? 'on' : ''}" data-act="sslview" data-arg="service">By service</button><button type="button" class="ev-seg ${st.view === 'change' ? 'on' : ''}" data-act="sslview" data-arg="change">By change</button></div></div>
        ${st.view === 'service' ? SSL_SERVICES.map(s => `<details class="ev-svcdetail" ${s.id === 'eudr-api' ? 'open' : ''}><summary><b class="ev-mono">${s.id}</b> · ${s.prs.length} entries ${st.defer[s.id] ? tag('muted', 'Deferred') : ''}</summary><ul class="ev-ssllist">${s.prs.map(k => sslRow(k, s.id)).join('')}</ul></details>`).join('')
          : `<ul class="ev-ssllist">${[...new Set(SSL_SERVICES.flatMap(s => s.prs))].sort((a, b) => a - b).map(k => sslRow(k)).join('')}</ul>`}
      </section>
      <section class="ev-sec"><h2>Readiness</h2><ul class="ev-checks">
        <li><span class="ev-level">Required</span><div><b>mitigation-compiler for #3194 and #3193</b><br>${st.req ? tag('ok', st.req === 'include' ? 'Included in scope' : 'Owner confirmed compatibility', 'check') : tag('warn', 'Question open')}
          <p class="ev-small">#3194 names eudr-api and mitigation-compiler. #3193 also requires mitigation-compiler, which is not in the proposed scope.</p>
          ${st.req ? `<button type="button" class="btn quiet" data-act="sslreq" data-arg="">Reopen</button>` : `<div class="ev-change-actions"><button type="button" class="btn" data-act="sslreq" data-arg="include">Include mitigation-compiler</button><button type="button" class="btn" data-act="sslreq" data-arg="compatible">Owner confirms compatibility</button></div>`}</div></li>
        <li><span class="ev-level">Waivable</span><div><b>#3205 deferred behaviour</b><br>${st.risk ? tag('info', 'Risk accepted') : tag('warn', 'Needs acceptance')}
          <p class="ev-small">Stated reason preserved: the v2 flag has no row yet, so v1 keeps sending. Recheck if the flag changes.</p>
          ${st.risk ? '<p class="ev-small">Accepted by Ken (eudr-fe owner). Follow-up: recheck when the v2 flag row is created.</p>' : '<button type="button" class="btn" data-act="sslrisk">Accept with rationale</button>'}</div></li>
        <li><span class="ev-level">Info</span><div><b>Migrations</b><br>${tag('unknown', 'Reported, not proven')}<p class="ev-small">The announcement says production migrations were applied earlier. This is separate from proof that the application deployed.</p></div></li>
      </ul></section>
      <section class="ev-sec"><h2>Coordination</h2><dl class="ev-meta">
        <dt>Release reason</dt><dd>Ship #3199 so supplier uploads require TLS.</dd>
        <dt>On-call audience</dt><dd>#eudr-oncall</dd>
        <dt>Proposed time</dt><dd>${tag('unknown', 'Unset')} WIB · ${tag('unknown', 'Unset')} SGT <span class="ev-small muted">Placeholder times stay unset until confirmed.</span></dd>
        <dt>Owner responses</dt><dd>${SSL_SERVICES.map(s => `${s.owner} (${s.id}) ${st.owners[s.id] ? tag('ok', 'responded') : tag('muted', 'pending')}`).join(' · ')}</dd></dl></section>`
  }
  function sslRow(k, svc) {
    const sig = SSL_SIGNAL[k]
    const in_ = SSL_SERVICES.filter(s => s.prs.includes(k))
    return `<li class="${sig && sig.tone === 'goal' ? 'ev-goal' : ''}"><span class="ev-chip">#${k}</span><span class="ev-ssltitle">${E(SSL_PR[k])} <span class="ev-small muted">${SSL_AUTH[k % SSL_AUTH.length]}</span></span>
      <span class="ev-sslsvc">${in_.length > 1 ? in_.map(s => `<span class="ev-svctag ${s.id === svc ? 'on' : ''}" title="${E(s.id)} · not deployed">${E(s.id)} · ${L.ssl.defer[s.id] ? 'deferred' : 'not deployed'}</span>`).join('') : svc ? '' : `<span class="ev-svctag">${E(in_[0].id)} · not deployed</span>`}</span>
      ${sig ? `<span class="ev-sig ev-sig-${sig.tone}"><b>${sig.label}</b> ${E(sig.text)}</span>` : ''}</li>`
  }

  function missing() {
    return `<section class="ev-emptystate"><h2>Nothing called “${E(id)}” in the synchronized evidence</h2><p>${outage() ? 'GitHub is unavailable, so newer releases may exist. ' : ''}Try a release such as v1.8.0 or a PR such as #248.</p><div class="ev-actions">${go('evolution', '', 'All releases', 'btn primary')}${go('evolution', 'PR-248', 'Open PR #248', 'btn')}</div></section>`
  }

  // ── main region render ──
  function renderMain() {
    stopReplay()
    const m = region('main')
    if (!m) return
    m.innerHTML = view === 'releases' ? viewReleases() : view === 'release' ? viewRelease() : view === 'pr' ? viewPR() : view === 'features' ? viewFeatures()
      : view === 'prs' ? viewPRs() : view === 'compare' ? viewCompare() : view === 'verify' ? viewVerify() : view === 'candidate' ? viewCandidate() : missing()
    renderBanner()
  }
  const renderVerifyStep = () => { const r = region('vstep'); if (r) { stopReplay(); r.innerHTML = stepCard(stepsFiltered()) } }

  // ── replay ──
  let replayTimer = 0
  function stopReplay() { clearInterval(replayTimer); replayTimer = 0; root.querySelectorAll('.ev-playing').forEach(n => n.classList.remove('ev-playing')); root.querySelectorAll('li.ev-cur').forEach(n => n.classList.remove('ev-cur')) }
  function replay(key) {
    stopReplay()
    const list = root.querySelector(`[data-replay="${CSS.escape(key)}"]`)
    if (!list) return
    const items = [...list.children]
    let i = 0
    list.classList.add('ev-playing')
    const tick = () => {
      items.forEach((n, j) => n.classList.toggle('ev-cur', j === i))
      if (i === 0) list.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      i++
      if (i > items.length) { stopReplay(); return }
    }
    tick()
    replayTimer = setInterval(tick, 900)
  }
  signal?.addEventListener('abort', () => clearInterval(replayTimer))

  // ── agent jobs (one request each; survives disconnect) ──
  function runJob(kind, title, ms, done) {
    if (L.jobs[kind] === 'running') return
    if (!S.connected) { L.pending[kind] = true; toast('Agent offline. Request kept — connect to send it.'); renderMain(); return }
    const job = ctx.job ? ctx.job(title) : { finish() {}, fail() {} }
    if (!job) { L.pending[kind] = true; toast('Agent offline. Request kept.'); renderMain(); return }
    delete L.pending[kind]
    L.jobs[kind] = 'running'
    renderMain()
    setTimeout(() => {
      L.jobs[kind] = 'done'
      done()
      job.finish()
      if (root.isConnected && !signal?.aborted) renderMain()
    }, ms)
  }

  // ── actions ──
  const split = a => { const i = a.indexOf('/'); return i < 0 ? [a, ''] : [a.slice(0, i), a.slice(i + 1)] }
  const setItem = (cid, patch) => { L.notes.items[cid] = { ...(L.notes.items[cid] || { state: 'proposed' }), ...patch } }
  const acts = {
    go: a => { const [p, i] = split(a); ctx.go(p, i) },
    preview: a => { const [p, i] = split(a); ctx.preview ? ctx.preview(p, i) : ctx.go(p, i) },
    connect: () => { ctx.connect ? ctx.connect() : toast('Connecting…') },
    env: a => { L.env = a; renderMain() },
    snap: a => { L.snap[sel] = a; renderMain() },
    github: a => { outage() ? toast(`GitHub unavailable. Last synchronized ${LAST_SYNC}.`) : toast(`Would open github.com/${REPO}/releases/tag/${a} (simulated)`) },
    envlink: a => toast(outage() ? 'Environment link works; GitHub evidence is paused.' : `Would open ${a}.notification-centre.example (simulated)`),
    retrySync: () => { toast('Still unavailable. Showing last synchronized evidence.') },
    group: () => runJob('group', 'Group v1.8.0 delta into illustrated changes', 1600, () => { L.notes.status = 'proposed' }),
    approve: a => { setItem(a, { state: 'approved' }); renderMain() },
    unapprove: a => { setItem(a, { state: 'proposed' }); renderMain() },
    edit: a => { setItem(a, { editing: true }); renderMain(); root.querySelector(`[data-change="${a}"] textarea`)?.focus() },
    cancelEdit: a => { setItem(a, { editing: false, draft: undefined }); renderMain() },
    saveEdit: a => { const it = L.notes.items[a]; setItem(a, { editing: false, text: it.draft ?? it.text, draft: undefined, state: 'proposed' }); toast('Edit saved. Approve it to include in publication.'); renderMain() },
    regen: a => {
      const c = CHANGES.find(x => x.id === a)
      runJob('regen-' + a, 'Regenerate “' + c.title + '”', 1000, () => setItem(a, { text: c.why.replace(/\.$/, '') + '. ' + (c.kind === 'technical' ? 'Checked: no template output differences.' : 'Verify on staging before production.'), regen: true, state: 'proposed' }))
    },
    publishAsk: () => { L.notes.confirming = true; renderMain() },
    publishCancel: () => { L.notes.confirming = false; renderMain() },
    publish: () => {
      L.notes.confirming = false
      L.notes.status = 'published'; L.notes.published = 'Dec 19 · You'
      CHANGES.forEach(c => { if ((L.notes.items[c.id] || {}).state !== 'approved') delete L.notes.items[c.id] })
      toast('Notes published. Deployment history unchanged.'); renderMain()
    },
    ack: a => { L.recon[a] = { ...(L.recon[a] || {}), ack: true }; renderMain() },
    follow: a => { const n = newTask(); L.recon[a] = { ...(L.recon[a] || {}), follow: n + ' (draft)' }; toast(`${n} drafted and linked to v1.8.0`); renderMain() },
    investigate: a => {
      if (a === 'rc') return runJob('rc', 'Investigate failed staging deployment v1.8.1-rc.1', 1500, () => {})
      const found = { missing: '#254 merged 40 minutes after the v1.8.0 tag was cut. It is included in v1.8.1-rc.1.', unexpected: 'a91c3e2 was pushed directly to the release branch by the copy bot. Propose a note correction and a Feature map review.', hotfix: '#250 was applied to production during an SMTP incident. Propose back-merging to main.' }
      runJob('recon-' + a, 'Investigate v1.8.0 discrepancy', 1200, () => { L.recon[a] = { ...(L.recon[a] || {}), agent: found[a] } })
    },
    explain: () => {
      const c = L.cmp
      runJob('explain', `Explain ${c.from} → ${c.to}`, 1300, () => {
        c.explainKey = c.from + c.to
        c.explain = `Between ${c.from} and ${c.to}, the visible change for reviewers is where the approval email leads. Digest batching appears only if the range includes v1.7.0 without v1.8.0. Technical changes carry no expected visible effect. Verification for the preference flow is stale and should be rerun.`
      })
    },
    swap: () => { const c = L.cmp; [c.from, c.to] = [c.to, c.from]; renderMain() },
    mode: a => { L.cmp.mode = a; const r = region('cmp'); r ? (r.innerHTML = cmpBody(), root.querySelectorAll('[data-act="mode"]').forEach(b => b.classList.toggle('on', b.dataset.arg === a))) : renderMain() },
    replay: a => replay(a),
    vgo: a => { L.verify.idx = +a; renderMain() },
    vprev: () => { L.verify.idx--; renderMain() },
    vresume: () => { const env = L.verify.filter.env; L.verify.filter.feature = 'all'; L.verify.filter.kind = 'all'; L.verify.idx = STEPS.findIndex(x => !L.verify.results[x.id + '@' + env]); renderMain() },
    vmark: a => {
      const list = stepsFiltered(), v = L.verify, s = list[clampIdx(list)]
      v.results[s.id + '@' + v.filter.env] = { status: a }
      if (v.idx < list.length - 1) v.idx++
      else toast(STEPS.every(x => v.results[x.id + '@' + v.filter.env]) ? 'All steps checked on ' + v.filter.env : 'End of list. Resume to finish unchecked steps.')
      renderMain()
    },
    vopen: () => { const list = stepsFiltered(), v = L.verify, s = list[clampIdx(list)]; v.issueOpen = s.id + '@' + v.filter.env; renderVerifyStep(); root.querySelector('.ev-issueform textarea')?.focus() },
    vissueCancel: () => { L.verify.issueOpen = ''; renderVerifyStep() },
    vissue: () => {
      const list = stepsFiltered(), v = L.verify, s = list[clampIdx(list)]
      const nid = newTask()
      v.issues.push({ id: nid, title: s.title + ' · ' + v.filter.env, note: v.issueDraft, shot: !!v.issueShot, feature: s.feature, ref: s.ref, env: v.filter.env })
      v.results[s.id + '@' + v.filter.env] = { status: 'issue', task: nid }
      v.issueOpen = ''; v.issueDraft = ''; v.issueShot = false
      toast(`${nid} drafted · linked to v1.8.0, ${s.feature} and the original change`)
      renderMain()
    },
    owner: a => { L.ssl.owners[a] = true; renderMain() },
    defer: a => { L.ssl.defer[a] = !L.ssl.defer[a]; renderMain() },
    sslview: a => { L.ssl.view = a; renderMain() },
    sslreq: a => { L.ssl.req = a; renderMain() },
    sslrisk: () => { L.ssl.risk = true; renderMain() },
  }
  const inputs = {
    outage: t => { L.outage = t.checked; renderMain() },
    draft: t => { setItem(t.dataset.arg, { draft: t.value }) },
    prq: t => { L.prq = t.value; const r = region('prlist'); if (r) r.innerHTML = prRows() },
    cmpFrom: t => { L.cmp.from = t.value; const r = region('cmp'); if (r) r.innerHTML = cmpBody() },
    cmpTo: t => { L.cmp.to = t.value; const r = region('cmp'); if (r) r.innerHTML = cmpBody() },
    vf: t => { L.verify.filter[t.dataset.arg] = t.value; L.verify.idx = 0; renderMain() },
    issueNote: t => { L.verify.issueDraft = t.value },
    issueShot: t => { L.verify.issueShot = t.checked },
    swipe: t => { t.closest('.ev-swipe')?.style.setProperty('--pos', t.value + '%') },
  }
  const opts = signal ? { signal } : undefined
  root.addEventListener('click', e => {
    const t = e.target.closest('[data-act]')
    if (!t || !root.contains(t) || t.disabled) return
    const fn = acts[t.dataset.act]
    if (fn) { e.preventDefault(); fn(t.dataset.arg ?? '', t) }
  }, opts)
  const onInput = e => {
    const t = e.target.closest?.('[data-on]')
    if (!t) return
    const live = ['draft', 'prq', 'issueNote', 'swipe']
    const k = t.dataset.on
    if ((e.type === 'input') !== live.includes(k)) return
    inputs[k]?.(t)
  }
  root.addEventListener('input', onInput, opts)
  root.addEventListener('change', onInput, opts)
  root.addEventListener('keydown', e => {
    if (view !== 'verify' || e.target.closest('input,textarea,select')) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const list = stepsFiltered()
      L.verify.idx = Math.max(0, Math.min(list.length - 1, L.verify.idx + (e.key === 'ArrowRight' ? 1 : -1)))
      renderMain()
      root.querySelector('.ev-stepbtn.on')?.focus()
    }
  }, opts)

  // Re-render only when state this view reads actually changes.
  const watchKey = () => [S.connected, S.labelReviewed, S.agreed, S.expiry, S.scenario].join('|')
  let seen = watchKey()
  window.addEventListener('uxchange', () => {
    const k = watchKey()
    if (k === seen) return
    seen = k
    if (!root.isConnected) return
    const active = document.activeElement
    if (active && root.contains(active) && active.matches('textarea,input[type=search]')) { renderBanner(); return }
    renderMain()
  }, opts)

  renderMain()
}
