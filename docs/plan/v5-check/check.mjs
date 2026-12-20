// v5 browser check. Run outside the sandbox (Chromium can't start inside it):
//   node docs/plan/v5-check/check.mjs [baseURL]
// Writes shots/*.png and report.json next to this file.
import pw from '/Users/raizal.pregnanta/projects/agent-board/node_modules/.pnpm/@playwright+test@1.65.1/node_modules/@playwright/test/index.js'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const base = process.argv[2] || 'http://127.0.0.1:4763/v5/'
const shots = join(here, 'shots'); mkdirSync(shots, { recursive: true })

const ROUTES = ['story', 'workshop', 'brief', 'plan', 'presentation']
const CUT_ROUTES = ['evolution', 'tasks', 'features']
// Words that must no longer appear anywhere a person can read (scope: cuts + status audit).
const BANNED = ['Evolution', 'Task map', 'Feature map', 'Version Story', 'Publish', 'Published', 'Reviewed',
  'Release', 'Deployed', 'Production', 'Partial', 'Waiting on', 'Locked', 'Agent offline', 'Capture pending',
  'In progress', 'Ready to start', 'Needs action', 'Mention', 'Following']
const ALLOWED_STATUS = ['Draft', 'Confirmed', 'Changed', 'Blocks', 'Assumed', 'Answered', 'Agreed',
  'Up to date', 'Out of date', 'Checked', 'Not checked']
const STATUS_SEL = '[class*="pill"],[class*="badge"],[class*="status"],[class*="chip"],[class*="tag"],[data-status]'

const report = { base, at: new Date().toISOString(), pages: {}, cutRoutes: {}, landing: null, errors: [] }
const browser = await pw.chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
page.on('pageerror', e => report.errors.push({ url: page.url(), msg: String(e) }))
page.on('console', m => { if (m.type() === 'error') report.errors.push({ url: page.url(), msg: m.text() }) })

async function scan(name) {
  await page.waitForTimeout(600)
  const data = await page.evaluate(({ sel }) => {
    const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' }
    const text = document.body.innerText
    const nav = [...document.querySelectorAll('#rail a, #rail button')].filter(vis).map(a => a.getAttribute('aria-label') || a.textContent.trim())
    const header = [...document.querySelectorAll('#top button, #top a')].filter(vis).map(a => a.getAttribute('aria-label') || a.textContent.trim())
    const status = [...new Set([...document.querySelectorAll(sel)].filter(vis).map(e => e.textContent.trim().replace(/\s+/g, ' ')).filter(t => t && t.length < 40))]
    return { hash: location.hash, title: document.querySelector('h1,h2')?.textContent.trim(), nav, header, status, text }
  }, { sel: STATUS_SEL })
  const banned = BANNED.filter(w => new RegExp(`\\b${w}\\b`, 'i').test(data.text))
  const offStatus = data.status.filter(s => !ALLOWED_STATUS.some(a => s.toLowerCase().includes(a.toLowerCase())))
  await page.screenshot({ path: join(shots, `${name}.png`), fullPage: true })
  delete data.text
  return { ...data, banned, offStatus }
}

// Landing: the app must open on Story with zero clicks.
await page.goto(base); report.landing = await scan('00-landing')
let i = 1
for (const r of ROUTES) {
  await page.goto(base + '#' + r); report.pages[r] = await scan(String(i++).padStart(2, '0') + '-' + r)
}
for (const r of CUT_ROUTES) {
  await page.goto(base + '#' + r); await page.waitForTimeout(400)
  report.cutRoutes[r] = await page.evaluate(() => ({ hash: location.hash, title: document.querySelector('h1,h2')?.textContent.trim() }))
}
// For you dialog per viewer is DOM-specific; journeys are scripted after the build lands.
await browser.close()
writeFileSync(join(here, 'report.json'), JSON.stringify(report, null, 2))
const bad = Object.entries(report.pages).filter(([, p]) => p.banned.length || p.offStatus.length)
console.log(`landing: ${report.landing.hash || '(none)'} · ${report.landing.title}`)
for (const [r, p] of Object.entries(report.pages)) console.log(`${r}: nav=[${p.nav.join(', ')}] banned=[${p.banned}] offStatus=[${p.offStatus}]`)
console.log('cut routes:', JSON.stringify(report.cutRoutes))
console.log('errors:', report.errors.length, bad.length ? '· pages with problems: ' + bad.map(b => b[0]).join(', ') : '')
