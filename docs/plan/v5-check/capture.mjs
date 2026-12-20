// v5 evidence capture per docs/plan/v5-rubric.md §1, §4, §7. Run outside the sandbox.
import pw from '/Users/raizal.pregnanta/projects/agent-board/node_modules/.pnpm/@playwright+test@1.65.1/node_modules/@playwright/test/index.js'
import { writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'
const here = dirname(fileURLToPath(import.meta.url)), out = join(here, 'evidence')
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true })
const base = 'http://127.0.0.1:4763/v5/'
const browser = await pw.chromium.launch()
const index = [], failures = [], logs = {}
let p, ctx, cur = { scenario: 'planning', viewer: 'You' }, errs = []

const INV = () => { const seen = new Map(); const visible = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' }
  for (const el of document.querySelectorAll('body *')) { if (!visible(el)) continue
    const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).filter(Boolean).join(' ')
    const kind = el.closest('h1,h2,h3,h4,h5,h6') ? 'heading' : el.closest('button,a,[role=button],[role=tab],[role=menuitem],label,option') ? 'action' : 'label'
    if (own && own.split(/\s+/).length <= 5) seen.set(`${kind}|${own}`, { kind, text: own })
    for (const a of ['title', 'aria-label']) if (el.getAttribute(a)) seen.set(`attr|${el.getAttribute(a)}`, { kind: 'attr', text: el.getAttribute(a) }) }
  return [...seen.values()] }
const ATTRS = () => [...document.querySelectorAll('[title],[aria-label],[placeholder]')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height })
  .flatMap(e => ['title', 'aria-label', 'placeholder'].map(a => e.getAttribute(a)).filter(Boolean))

async function fresh(scenario = 'planning', route = '', viewport = { width: 1440, height: 900 }) {
  if (ctx) await ctx.close()
  ctx = await browser.newContext({ viewport }); p = await ctx.newPage(); errs = []
  p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text()))
  p.on('requestfailed', r => errs.push('requestfailed: ' + r.url()))
  await p.goto(base + (route ? '#' + route : '')); await p.waitForTimeout(700)
  cur = { scenario: 'planning', viewer: 'You' }
  if (scenario !== 'planning') { await click('[data-shell=scenario]'); await click(`[data-shell=reset][data-mode=${scenario}]`); cur.scenario = scenario
    if (route) await nav(route) }
}
async function settle(ms = 500) { await p.waitForTimeout(ms) }
async function click(target, opts = {}) {
  const loc = typeof target === 'string' ? (/^[\[#.]|^[a-z]+\[/.test(target) ? p.locator(target) : p.getByRole('button', { name: target })) : target
  await loc.first().click({ timeout: 5000, ...opts }); await settle(opts.wait || 450)
}
async function nav(r) { await click(`#rail a[href*="${r}"]`) }
async function closeDlg() { const c = p.locator('dialog[open] [data-shell=close]:visible'); if (await c.count()) await c.first().click().catch(() => {}); await settle(250) }
async function viewAs(name) { await closeDlg(); await click('[data-shell=team]'); await p.locator(`[data-shell=viewer][data-name="${name}"]`).last().click({ timeout: 5000 }); await settle(400); cur.viewer = name; await closeDlg() }
async function waitJob(ms = 6000) { await settle(ms) }
async function shot(name, what, { full = false } = {}) {
  try {
    const hash = await p.evaluate(() => location.hash)
    await p.screenshot({ path: join(out, name + '.png'), fullPage: full })
    const body = await p.evaluate(() => document.body.innerText), attrs = await p.evaluate(ATTRS), inv = await p.evaluate(INV)
    writeFileSync(join(out, name + '.txt'), `scenario=${cur.scenario} viewer=${cur.viewer} route=${hash || '(none)'}\n${body}\n\n--- title/aria-label/placeholder ---\n${[...new Set(attrs)].join('\n')}\n`)
    writeFileSync(join(out, name + '.inventory.json'), JSON.stringify(inv, null, 1))
    index.push({ file: name + '.png', scenario: cur.scenario, viewer: cur.viewer, route: hash, what, errors: [...errs] })
  } catch (e) { failures.push(`${name}: screenshot failed: ${e.message.split('\n')[0]}`) }
}
async function narrative(name) {
  const d = await p.evaluate(() => { const n = document.querySelector('.story-narrative'); if (!n) return 'NO .story-narrative'
    const imgs = [...n.querySelectorAll('img,svg[role=img],figure')].map(i => [i.getAttribute('src') || i.tagName.toLowerCase(), i.getAttribute('alt') || i.getAttribute('aria-label') || '', i.closest('figure')?.querySelector('figcaption')?.innerText || i.parentElement?.querySelector('.story-visual-caption')?.innerText || ''].join(' · '))
    return n.innerText + '\n\n--- images ---\n' + imgs.join('\n') })
  const words = d.split('--- images ---')[0].trim().split(/\s+/).length
  writeFileSync(join(out, name + '.txt'), `words=${words}\n${d}\n`) }
async function step(name, fn) { try { await fn() } catch (e) { failures.push(`${name}: ${e.message.split('\n')[0]}`); await shot('fail-' + name.replace(/\W+/g, '-').slice(0, 40), 'state when step failed').catch(() => {}) } }
// Journey logging: counted clicks
function journey(id) { const log = logs[id] = { steps: [], end: '' }
  return { async c(label, target, viewer) { const loc = typeof target === 'string' ? (/^[\[#.]|^[a-z]+\[/.test(target) ? p.locator(target) : p.getByRole('button', { name: target })) : target
    const actual = ((await loc.first().innerText().catch(() => '')) || (await loc.first().getAttribute('aria-label').catch(() => '')) || '').trim().replace(/\s+/g, ' ')
    await click(target); const n = log.steps.filter(x => /^\d/.test(x)).length + 1
    log.steps.push(`${n}. [${viewer || cur.viewer}] ${label} (clicked: "${actual}") → ${await p.evaluate(() => location.hash)}`) },
    note(t) { log.steps.push('   (setup, not counted) ' + t) }, async end(t) { log.end = t } } }
const text = async () => p.evaluate(() => document.body.innerText)

// ---------- Story ----------
await step('01-02 story', async () => { await fresh(); await shot('01-story-landing', 'Fresh /v5/, nothing clicked'); await shot('02-story-full', 'Fresh /v5/, full page', { full: true }); await narrative('02-story-narrative') })
await step('03 story empty', async () => { await fresh('empty', 'story'); await shot('03-story-empty', 'Empty preset Story') })
await step('04-06 story out of date', async () => {
  await fresh('changed', 'story'); await viewAs('Theo'); await shot('04-story-out-of-date-theo', 'Changed preset (§4 meaning change after agreement), Story as Theo')
  await viewAs('Ines'); await shot('05-story-out-of-date-ines', 'Same state as Ines')
  await click('Update Story'); await waitJob(3000); await shot('06-story-updated', 'After Ines presses Update Story while §4 Changed'); await narrative('06-story-narrative')
})
await step('07 nav mobile', async () => { await fresh('planning', '', { width: 390, height: 844 }); await click('[data-shell=mobile]'); await shot('07-nav-mobile', '390x844 menu open') })

// ---------- Workshop ----------
await step('08-10 workshop', async () => {
  await fresh('planning', 'workshop'); await shot('08-workshop-canvas', 'Workshop canvas, planning preset')
  await click(p.getByText('Epic board · For you 3').first()); await click(p.getByRole('tab', { name: /^Inspect/ })); await shot('09-workshop-inspect-source', 'Inspect panel on a selected source')
  await click(p.getByRole('button', { name: /Theo revises/ })); await shot('10-workshop-after-revision', 'After Theo revises a shared source')
})
await step('11 brief first draft', async () => {
  await fresh('empty', 'workshop'); const j = journey('J2'); j.note('Empty preset, Workshop as You')
  await j.c('Import sample material', p.getByRole('button', { name: /Import sample material/ }))
  await shot('11a-workshop-imported', 'Empty preset after Import sample material (Generate disabled until agent connected)')
  await j.c('Connect agent', p.getByRole('button', { name: 'Connect agent' })); await closeDlg()
  await j.c('Generate Brief from N Checked sources', p.getByRole('button', { name: /Generate Brief/ })); await waitJob(6000)
  j.end('hash after generate: ' + await p.evaluate(() => location.hash))
  if (!(await p.evaluate(() => location.hash)).includes('brief')) await nav('brief')
  await shot('11-brief-first-draft', 'Empty → Generate Brief → Brief v1')
})

// ---------- Brief ----------
await step('12-15 brief', async () => {
  await fresh('planning', 'brief'); await shot('12-brief-top', 'Brief top'); await shot('13-brief-full', 'Brief full page', { full: true })
  await viewAs('Lena'); await p.locator('text=Success criteria').nth(1).scrollIntoViewIfNeeded().catch(() => {}); await shot('14-brief-as-lena', 'As Lena, §7')
  await viewAs('Theo'); await p.locator('text=Technical approach').nth(1).scrollIntoViewIfNeeded().catch(() => {}); await shot('15-brief-as-theo', 'As Theo, §5')
})
await step('16 manual edit', async () => { await fresh('planning', 'brief'); await click(p.getByRole('button', { name: 'Edit', exact: true }).nth(3)); await shot('16-brief-manual-edit', 'Owner editing §4, Wording only visible') })
await step('17-19 update brief', async () => {
  await fresh('planning', 'workshop'); await click(p.getByRole('button', { name: /Theo revises/ })); await nav('brief')
  await p.getByRole('button', { name: /Update Brief/ }).first().scrollIntoViewIfNeeded(); await shot('17-brief-new-material', 'New material · Update Brief')
  await click(p.getByRole('button', { name: /Update Brief/ })); await waitJob(6000)
  await p.getByRole('button', { name: 'Accept', exact: true }).first().scrollIntoViewIfNeeded(); await shot('18-brief-update-proposal', '§4 proposal with label')
  await click(p.getByRole('button', { name: 'Accept', exact: true })); await shot('19-brief-s4-changed', 'After Accept: §4 Changed, Confirm inline')
})
await step('20 s9 s10', async () => { await fresh('planning', 'brief'); await p.locator('text=Open questions').nth(1).scrollIntoViewIfNeeded().catch(() => {}); await shot('20-brief-s9-s10', '§9 and §10') })

// ---------- Present ----------
await step('21-24 present', async () => {
  await fresh('planning', 'brief'); await click('Present'); await settle(800); await shot('21-present-slide', 'Present slide 1')
  await p.keyboard.press('p'); await settle(600); await shot('22-present-presenter', 'Presenter view'); await p.keyboard.press('p'); await settle(400)
  await p.keyboard.press('Escape'); await settle(400); await viewAs('Lena'); await click('Present'); await settle(800)
  await p.keyboard.press('ArrowRight'); await settle(400)
  await click(p.getByRole('button', { name: /Raise question/ })); await p.keyboard.type('Does the badge count items I only follow?'); await settle(200)
  await click(p.getByRole('button', { name: /^(Raise|Add|Submit|Save)/ }).last()); await shot('23-present-question', 'As Lena after raising a question')
  await click(p.getByRole('button', { name: /pptx/i })).catch(async () => { await p.keyboard.press('Escape'); await click(p.getByRole('button', { name: /pptx|Export/i })) })
  await shot('24-present-export', 'Export .pptx toast')
})

// ---------- Plan + T1 ----------
await step('T1', async () => {
  await fresh('planning', 'brief'); const j = journey('T1'); j.note('Planning preset, Brief as You')
  await j.c('Plan (sidebar)', '#rail a[href*="plan"]'); await shot('25-plan-before', 'Plan before: U12 Blocks, Agree unavailable?'); await shot('26-plan-u12-options', 'U12 answer actions on arrival')
  await j.c('Each action once (U12)', p.getByRole('button', { name: 'Each action once' }))
  await j.c('Agree as Product', p.getByRole('button', { name: 'Agree as Product', exact: true })); await shot('27-plan-one-signature', 'After You agrees')
  await j.c('Avatar (View as)', '[data-shell=team]'); await j.c('Theo', '[data-shell=viewer][data-name="Theo"]', 'You'); cur.viewer = 'Theo'; await closeDlg()
  await j.c('Agree as Engineering', p.getByRole('button', { name: 'Agree as Engineering', exact: true })); await shot('28-plan-agreed', 'After Theo agrees')
  const t = await text(); j.end(`Agreed visible: ${/\bAgreed\b/.test(t)}; Theo named: ${/Theo/.test(t)}; You named: ${/\bYou\b/.test(t)}`)
  await p.getByText('Approach', { exact: true }).first().scrollIntoViewIfNeeded().catch(() => {}); await shot('29-plan-decision', 'U12 answered: decision on Approach')
  await click(p.locator('button', { hasText: /What does the For-you badge count/ }).locator('xpath=following::button[normalize-space()="Details"][1]')).catch(() => {}); await shot('29b-plan-decision-details', 'Details of the answered U12 decision (rejected options)')
})
await step('T1-zero', async () => {
  await fresh('planning', 'plan'); await click(p.getByRole('button', { name: 'Each action once' })); await nav('brief')
  const j = journey('T1-zero-blocker'); j.note('Planning preset, U12 already answered, back on Brief as You')
  await j.c('Plan', '#rail a[href*="plan"]'); await j.c('Agree as Product', p.getByRole('button', { name: 'Agree as Product', exact: true }))
  await j.c('Avatar', '[data-shell=team]'); await j.c('Theo', '[data-shell=viewer][data-name="Theo"]', 'You'); cur.viewer = 'Theo'; await closeDlg()
  await j.c('Agree as Engineering', p.getByRole('button', { name: 'Agree as Engineering', exact: true }))
  j.end(`Agreed visible: ${/\bAgreed\b/.test(await text())}`)
})

// ---------- T2 + T2b ----------
async function t2(id, scenario) {
  await fresh(scenario, 'workshop'); const j = journey(id); j.note(`${scenario} preset, Workshop as You`)
  const before = await p.evaluate(() => document.body.innerText.match(/Brief v\d+/)?.[0])
  await j.c('Prototype: Theo revises a shared source', p.getByRole('button', { name: /Theo revises/ }))
  await j.c('Brief (sidebar)', '#rail a[href*="brief"]')
  await j.c('New material · Update Brief', p.getByRole('button', { name: /Update Brief/ })); await waitJob(6000)
  await j.c('Accept (§4)', p.getByRole('button', { name: 'Accept', exact: true }))
  await j.c('Confirm §4', p.getByRole('button', { name: /^Confirm/ }))
  const t = await text(); j.end(`version before=${before} after=${t.match(/Brief v\d+/)?.[0]}; Changed still visible: ${/\bChanged\b/.test(t)}; confirmed count line: ${t.match(/\d+ of \d+ owned sections confirmed/)?.[0]}`)
  return j
}
await step('T2', async () => { await t2('T2', 'planning'); await nav('story'); await shot('t2-story-after', 'Story after T2 (expect Out of date)') })
await step('T2b', async () => {
  const j = await t2('T2b-setup(T2 in agreed preset)', 'agreed'); const k = journey('T2b'); k.note('End of T2 in Agreed preset, Brief as You')
  await k.c('Plan', '#rail a[href*="plan"]'); await shot('30-plan-after-change', 'Agreed preset after §4 meaning change')
  await k.c('Agree Context as Product', p.getByRole('button', { name: /^Agree Context as Product/ })); await shot('30b-plan-after-you-reagrees', 'After You re-agrees Context: still Changed')
  await k.c('Avatar', '[data-shell=team]'); await k.c('Theo', '[data-shell=viewer][data-name="Theo"]', 'You'); cur.viewer = 'Theo'; await closeDlg()
  await k.c('Agree Context as Engineering', p.getByRole('button', { name: /^Agree Context as Engineering/ }))
  k.end(`Agreed visible: ${/\bAgreed\b/.test(await text())}`); await shot('30c-plan-reagreed', 'Plan Agreed again, only Context on Brief v2')
  await click('History'); await click('[data-shell=hist-snap]').catch(() => {}); await shot('39-history-plan', 'History from Plan: previous agreement')
})

// ---------- For you ----------
await step('31-35 for you', async () => {
  await fresh('changed', 'story')
  for (const [n, v] of [['31-foryou-you', 'You'], ['32-foryou-ines', 'Ines'], ['33-foryou-theo', 'Theo'], ['34-foryou-kai', 'Kai'], ['35-foryou-lena', 'Lena']]) {
    if (v !== cur.viewer) await viewAs(v); await click('[data-shell=inbox]'); await shot(n, `Changed preset, For you as ${v}`); await p.keyboard.press('Escape'); await settle(300) }
})
await step('36 49 theo dimension agreeable', async () => {
  await fresh('changed', 'brief'); await click(p.getByRole('button', { name: /^Confirm/ })); await viewAs('Theo'); await click('[data-shell=inbox]'); await shot('36-foryou-theo-dimension-agreeable', 'After You confirms §4, For you as Theo')
  await closeDlg(); await p.keyboard.press('Escape'); await nav('plan'); await shot('49-plan-reagree-context', 'After §4 confirmed, Plan as Theo: only Context offers Agree')
  const bs = await p.$$eval('button:visible', b => b.map(x => x.innerText.trim()).filter(t => /^Agree/.test(t))); index.at(-1).what += ' | Agree buttons: ' + JSON.stringify(bs)
})
await step('47 story after wording', async () => {
  await fresh('agreed', 'brief'); await click('button[data-act=edit][data-sec=s2]'); const ta = p.locator('textarea[data-in=edit]'); await ta.fill((await ta.inputValue()) + ' ')
  await ta.press('End'); await p.keyboard.type('(Typo fixed.)'); await p.locator('input[data-in=edit-wording]').check(); await click('button[data-act=edit-done]')
  await shot('47a-brief-after-wording', 'Agreed preset, §2 saved as Wording only'); await nav('story'); await shot('47-story-after-wording', 'Story after a wording-only edit to §2 (expect Up to date)')
})
const u12Details = () => p.locator('button', { hasText: /What does the For-you badge count/ }).locator('xpath=following::button[normalize-space()="Details"][1]')
const agreeBtns = () => p.$$eval('button', b => b.filter(x => /^Agree/.test(x.innerText.trim()) && x.offsetParent).map(x => `${x.innerText.trim()} disabled=${x.disabled || x.getAttribute('aria-disabled') || false} title=${x.title || ''}`))
await step('48 RC-1 plan agree gated', async () => {
  await fresh('planning', 'plan'); await click(u12Details()); await shot('48a-plan-u12-details', 'U12 details with the Assume form')
  await click(p.getByRole('button', { name: 'Record as Assumed' })); await shot('48b-assume-empty-refused', 'Record as Assumed with empty text')
  await p.locator('textarea[data-draft^="assume:"]').fill('Count each outstanding action once until the team decides.'); await p.locator('select[data-draft^="assume-owner:"]').selectOption({ label: 'Theo' }).catch(() => p.locator('select[data-draft^="assume-owner:"]').selectOption('Theo'))
  await click(p.getByRole('button', { name: 'Record as Assumed' })); await closeDlg(); await p.keyboard.press('Escape'); await settle(300)
  await viewAs('Lena'); await nav('brief'); await click('button[data-act=edit][data-sec=s7]'); const ta = p.locator('textarea[data-in=edit]'); await ta.fill((await ta.inputValue()) + ' Lena checks the count on two boards.'); await click('button[data-act=edit-done]')
  await p.locator('[data-sec=s9]').first().scrollIntoViewIfNeeded().catch(() => {}); await shot('48c-brief-s9-assumed', '§9 shows the U12 assumption with owner Theo; §7 Changed')
  await viewAs('You'); await nav('plan'); await shot('48-plan-agree-gated', 'U12 Assumed (Theo), §7 Changed: Agree unavailable'); index.at(-1).what += ' | You: ' + JSON.stringify(await agreeBtns())
  await viewAs('Theo'); await shot('48d-plan-agree-gated-theo', 'Same as Theo'); index.at(-1).what += ' | Theo: ' + JSON.stringify(await agreeBtns())
  await viewAs('Lena'); await nav('brief'); await click(p.locator('button[data-act=confirm][data-sec=s7]')).catch(() => click(p.getByRole('button', { name: /^Confirm/ })))
  await viewAs('You'); await nav('plan'); await shot('48e-plan-agree-while-assumed', '§7 confirmed again, U12 still Assumed: Agree available (PR-13)'); index.at(-1).what += ' | You: ' + JSON.stringify(await agreeBtns())
})
await step('50 brief 1280', async () => { await fresh('planning', 'brief', { width: 1280, height: 800 }); await shot('50-brief-1280', '1280x800 Brief with Section details') })
await step('51 RC-2 cited items', async () => {
  await fresh('planning', 'brief'); await p.locator('[data-sec=s11]').first().scrollIntoViewIfNeeded(); await shot('51a-brief-s11-no-raise', '§11 offers no Raise question')
  for (const [sec, q] of [['s5', 'Does the preview reuse the same sort order as the full list?'], ['s7', 'Who checks the count on the second board?']]) {
    await click(`button[data-act=compose][data-kind=question][data-sec=${sec}]`); await p.locator('textarea[data-in=compose]').fill(q); await click('button[data-act=compose-send]') }
  await nav('plan'); await shot('51-plan-cited-items', 'Questions on §5 and §7: on Approach and Outcome + Success, and in Uncertainty')
  await viewAs('Lena'); await click(p.getByText('What does the For-you badge count?').first()); await click(u12Details()).catch(() => {}); await shot('51b-plan-u12-as-lena', 'Lena opens U12: no Answer / Assume')
})
await step('37 for you planning', async () => { await fresh('planning'); await click('[data-shell=inbox]'); await shot('37-foryou-you-planning', 'Planning preset, For you as You') })
await step('J5 needs me', async () => { await fresh('planning', 'brief'); const j = journey('J5'); await j.c('For you', '[data-shell=inbox]'); j.end('rows visible in dialog') })

// ---------- History ----------
await step('38 history brief', async () => {
  await fresh('changed', 'brief'); await click('History'); await click(p.locator('[data-shell=hist-snap]').last()).catch(() => {}); await shot('38-history-brief', 'History from Brief, oldest snapshot')
  await p.keyboard.press('Escape'); await nav('story'); await click('History'); await click('[data-shell=hist-snap]').catch(() => {}); await shot('40-history-story', 'History from Story')
  await p.keyboard.press('Escape'); await nav('workshop'); await click(p.getByRole('button', { name: 'History', exact: true })); await click('[data-shell=hist-snap]').catch(() => {}); await shot('41-history-workshop', 'Workshop snapshot in drawer')
})

// ---------- Shell ----------
await step('42-46 shell', async () => {
  await fresh('planning'); await click('[data-shell=agents]'); await shot('42-agents', 'Agents dialog'); await p.keyboard.press('Escape')
  await click('[data-shell=search]'); await p.keyboard.type('U12'); await settle(400); await shot('43-search-u12', 'Search U12'); await p.keyboard.press('Escape')
  await click('[data-shell=search]'); await p.keyboard.type('OR-4'); await settle(400); await shot('44-search-removed', 'Search OR-4'); await p.keyboard.press('Escape')
  await click('[data-shell=scenario]'); await shot('45-scenario-picker', 'Scenario picker'); await p.keyboard.press('Escape')
  await click('[data-shell=team]'); await shot('46-view-as', 'View as menu')
})

// ---------- RC extras ----------
await step('RC-4 story after s2 meaning', async () => {
  await fresh('agreed', 'brief'); await click('button[data-act=edit][data-sec=s2]'); const ta = p.locator('textarea[data-in=edit]')
  await ta.fill((await ta.inputValue()).replace(/three/, 'five')); await click('button[data-act=edit-done]')
  for (const v of ['You', 'Ines', 'Theo', 'Kai', 'Lena']) { if (v !== cur.viewer) await viewAs(v); await click('[data-shell=inbox]'); await shot(`rc4-foryou-${v.toLowerCase()}`, `After §2 meaning edit, For you as ${v}`); await closeDlg(); await p.keyboard.press('Escape'); await settle(200) }
  await viewAs('Ines'); await nav('story'); await shot('rc4-story-out-of-date', 'Story after §2 meaning edit, as Ines'); await click('Update Story'); await waitJob(3000)
  await shot('06b-story-after-s2', 'Story after Update Story with §2 changed', { full: true }); await narrative('06b-story-narrative')
})
await step('RC-5 story history', async () => { await fresh('changed', 'story'); await viewAs('Ines'); await click('Update Story'); await waitJob(3000); await click('History'); await click('[data-shell=hist-snap]').catch(() => {}); await shot('40b-history-story-after-update', 'Story History after Update Story') })
await step('RC-6 live plan text', async () => {
  await fresh('planning', 'brief')
  for (const [sec, add] of [['s3', ' Kai also uses it on mobile.'], ['s6', ', and email digests'], ['s8', ' Pilot review moves to 15 Jan 2027.']]) {
    await viewAs(sec === 's8' ? 'Theo' : 'You'); await click(`button[data-act=edit][data-sec=${sec}]`); const ta = p.locator('textarea[data-in=edit]'); await ta.fill((await ta.inputValue()) + add); await click('button[data-act=edit-done]') }
  await nav('plan'); await shot('rc6-plan-live-text', 'After §3, §6, §8 edits: Plan shows new text', { full: true })
})
await step('RC-13 search removed terms', async () => {
  await fresh('planning'); const res = {}
  for (const q of ['PR #313', 'Evolution', 'Task map', 'Feature map', 'Version Story', 'Publish', 'v2.7.0', 'C3']) { await click('[data-shell=search]'); await p.keyboard.type(q); await settle(350)
    res[q] = (await p.evaluate(() => document.querySelector('dialog[open]')?.innerText || '')).replace(/\s+/g, ' ').slice(0, 160); await p.keyboard.press('Escape'); await settle(200) }
  logs['RC-13 search'] = { steps: Object.entries(res).map(([k, v]) => `${k}: ${v}`), end: '' }
})
await step('RC-14 agent toasts', async () => {
  await fresh('planning'); await click('[data-shell=agents]'); await click(p.getByRole('button', { name: 'Disconnect' }), { wait: 150 }); await shot('rc14a-after-disconnect', 'Right after Disconnect (toast?)')
  await click(p.getByRole('button', { name: 'Connect agent' }).first(), { wait: 150 }); await shot('rc14b-after-connect', 'Right after Connect agent (toast?)')
  await click(p.getByRole('button', { name: 'Disconnect' }), { wait: 150 }); await closeDlg(); await p.keyboard.press('Escape'); await nav('workshop'); await shot('rc14c-workshop-disconnected', 'Workshop while disconnected')
})

// ---------- Old routes ----------
const old = {}
await step('old routes', async () => { for (const r of ['evolution', 'tasks', 'features', 'presentation', 'inbox', 'release', 'version-story']) { await fresh('planning', r); old[r] = { landed: await p.evaluate(() => location.hash), h1: await p.evaluate(() => document.querySelector('h1')?.textContent.trim()), errors: [...errs] } } })

await browser.close()
let git = ''; try { git = execSync('git status --short apps/web/prototype/parallel; git diff --stat -- apps/web/prototype/parallel', { cwd: join(here, '../../..') }).toString() || '(no changes)' } catch (e) { git = 'git failed: ' + e.message }
const md = ['# v5 evidence index', '', `Captured ${new Date().toISOString()} from ${base}. ${index.length} screenshots.`, '', '## Screenshots', '', '| File | Scenario | Viewer | Route | What | Errors |', '|---|---|---|---|---|---|',
  ...index.map(i => `| ${i.file} | ${i.scenario} | ${i.viewer} | ${i.route} | ${i.what} | ${i.errors.length ? i.errors.join('; ').slice(0, 200) : '—'} |`), '',
  '## Click logs', '', ...Object.entries(logs).flatMap(([k, l]) => [`### ${k} — ${l.steps.filter(s => /^\d/.test(s)).length} counted clicks`, '', '```', ...l.steps, '```', `End state: ${l.end}`, '']),
  '## Failed or impossible steps', '', ...(failures.length ? failures.map(f => '- ' + f) : ['None.']), '',
  '## Old routes', '', '```json', JSON.stringify(old, null, 1), '```', '', '## parallel/ untouched?', '', '```', git, '```']
writeFileSync(join(out, 'INDEX.md'), md.join('\n'))
console.log(`shots=${index.length} failures=${failures.length}`); for (const [k, l] of Object.entries(logs)) console.log(k, l.steps.filter(s => /^\d/.test(s)).length, '|', l.end); failures.forEach(f => console.log('FAIL', f))
