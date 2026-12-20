// v3 prototype · acceptance.mjs
// Browser acceptance for docs/plan/v3-decisions.md §10: the 18 checks, driven through the UI, plus a sweep that
// loads every scenario × viewer × tab at 1440px and 390px and fails on any console error. The dev assertion logs
// through console.error, so "the dev assertion stays silent throughout" is part of every check.
//
// Run with the prototype server up (it serves apps/web/prototype/ on :4763):
//   node apps/web/prototype/v3/acceptance.mjs
//   V3_ONLY=3,17 node apps/web/prototype/v3/acceptance.mjs     # a subset (ids: 1–18, console-1440, console-390)
//   V3_HEADED=1 node apps/web/prototype/v3/acceptance.mjs      # watch it
// Prints PASS/FAIL per check and exits 1 if any fail.
import pw from '/Users/raizal.pregnanta/projects/agent-board/node_modules/.pnpm/@playwright+test@1.65.1/node_modules/@playwright/test/index.js';

const { chromium } = pw;
const BASE = process.env.V3_URL || 'http://127.0.0.1:4763/v3/';
const ONLY = (process.env.V3_ONLY || '').split(',').map((x) => x.trim()).filter(Boolean);
const PEOPLE = ['You', 'Theo', 'Kai', 'Ines', 'Lena'];
const SCENARIOS = ['empty', 'planning', 'delivery', 'offline'];
const TABS = ['for-you', 'plan', 'progress'];
const DESKTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const AGREED = 'Agreed: Each action once (You + Theo)';
const ID_RE = /\b(?:OR-\d+|U\d{2}|C\d(?:\.\d)?|D\d{2}|#3\d\d|7d3f0b2)\b/;
const results = [];
let browser;

const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const str = (x) => (typeof x === 'string' ? `"${x}"` : JSON.stringify(x));
/** Record a failure unless got equals want. */
const same = (ok, got, want, what) => ok(eq(got, want), `${what}: got ${str(got)}, want ${str(want)}`);

// ------------------------------------------------------------------ harness
async function withPage(phone, fn) {
  const context = await browser.newContext({ ...(phone ? PHONE : DESKTOP), reducedMotion: 'reduce', acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const io = { errors: [], downloads: [] };
  page.on('console', (m) => { if (m.type() === 'error') io.errors.push(m.text()); });
  page.on('pageerror', (e) => io.errors.push(`pageerror: ${e.message}`));
  page.on('download', (d) => io.downloads.push(d.suggestedFilename()));
  try {
    return await fn(helpers(page, phone), io);
  } finally {
    await context.close();
  }
}

async function check(id, name, fn) {
  if (ONLY.length && !ONLY.includes(String(id))) return;
  const errs = [];
  const ok = (cond, msg) => { if (!cond) errs.push(msg); };
  const ios = [];
  const run = (phone, body) => withPage(phone, (u, io) => { ios.push(io); return body(u, io); });
  try {
    await fn(ok, run);
  } catch (e) {
    errs.push(`threw: ${String(e.message || e).split('\n')[0]}`);
  }
  for (const io of ios) for (const e of io.errors) errs.push(`console: ${e}`);
  results.push({ id, name, errs });
  console.log(`${errs.length ? 'FAIL' : 'PASS'}  ${id} · ${name}`);
  for (const e of errs) console.log(`        · ${e}`);
}

/** Page helpers. Everything acts through the UI; __v3 is only read for model facts the UI shows indirectly (versions, question ids). */
function helpers(page, phone) {
  const $ = (sel) => page.locator(sel);
  const u = {
    page, phone, $,
    async load(scenario, viewer = 'You', tab) {
      const q = new URLSearchParams({ scenario, viewer, ...(tab ? { tab } : {}) });
      await page.goto(`${BASE}?${q}`);
      await $('[data-test=badge]').waitFor();
    },
    async badge() { return Number((await $('[data-test=badge]').textContent()).trim()); },
    async viewAs(p) {
      await page.selectOption('#viewas', p);
      await page.waitForFunction((v) => window.__v3.store.state.viewer === v, p);
    },
    viewer: () => page.evaluate(() => window.__v3.store.state.viewer),
    async tab(id) {
      const t = $(`[data-test=tab-${id}]`);
      if ((await t.getAttribute('aria-selected')) !== 'true') await t.click();
      await $(`[data-test=panel-${id}]`).waitFor();
    },
    /** The viewer's Needs-you rows as kind:target, in order. */
    async rows() {
      await u.tab('for-you');
      return $('[data-test=row]').evaluateAll((els) => els.map((e) => `${e.dataset.kind}:${e.dataset.target}`));
    },
    async kinds(p) { await u.viewAs(p); return u.rows(); },
    /** Every person's badge via View as, then back to the starting viewer. */
    async counts() {
      const was = await u.viewer();
      const out = {};
      for (const p of PEOPLE) { await u.viewAs(p); out[p] = await u.badge(); }
      await u.viewAs(was);
      return out;
    },
    /** Choose a Needs-you row: desktop selects it into the detail, phone expands it (never collapses an open one). */
    async pick(kind, target) {
      await u.tab('for-you');
      const row = $(`[data-test=row][data-kind="${kind}"][data-target="${target}"]`);
      if (phone && (await row.getAttribute('aria-expanded')) === 'true') return;
      await row.click();
    },
    async press(test) { await $(`[data-test="${test}"]:not([aria-disabled="true"])`).first().click(); },
    async enabled(test) {
      const b = $(`[data-test="${test}"]`).first();
      return (await b.count()) > 0 && (await b.getAttribute('aria-disabled')) !== 'true';
    },
    /** Option ids are scoped by where the form sits (fy = For you detail, sheet = side panel); the first visible one wins. */
    async choose(q, option) { await $(`label[for$="-${q}-${option}"]:visible`).first().click(); },
    async decide(q, option) { await u.choose(q, option); await u.press('decide'); },
    async script(id) { await $('[data-test=demo]').click(); await $(`[data-test="script-${id}"]`).click(); },
    async editCriterion(id, mode) {
      await $('[data-test=demo]').click();
      await page.selectOption('#demo-crit', id);
      await $(`[data-test="script-editCriterion-${mode}"]`).click();
    },
    /** A task as Progress shows it: state chip, label (from the sheet when the row carries none) and row text. */
    async task(id) {
      await u.tab('progress');
      const row = $(`[data-test=task][data-task="${id}"]`);
      const state = await row.getAttribute('data-state');
      const text = (await row.innerText()).replace(/\s+/g, ' ').trim();
      const own = row.locator('[data-test=task-label]');
      let label = (await own.count()) ? (await own.innerText()).trim() : '';
      if (!label) {
        await row.click();
        const s = $('[data-test=sheet] [data-test=task-label]');
        label = (await s.count()) ? (await s.first().innerText()).trim() : '';
        await u.closeSheet();
      }
      return { state, label, text };
    },
    async taskStates() {
      await u.tab('progress');
      return $('[data-test=task]').evaluateAll((els) => els.map((e) => [e.dataset.task, e.dataset.state]));
    },
    async panelText() { return (await $('#panel').innerText()).replace(/\s+/g, ' '); },
    async text(sel) { return (await $(sel).first().innerText()).replace(/\s+/g, ' ').trim(); },
    async openSheet(id) { await page.evaluate((h) => { location.hash = h; }, id); await $('[data-test=sheet]').waitFor(); },
    async closeSheet() { await page.keyboard.press('Escape'); await $('[data-test=sheet]').waitFor({ state: 'detached' }); },
    model: (fn, arg) => page.evaluate(fn, arg),
  };
  return u;
}

/** Which tabs show text: For you (the list and detail), Plan (C3's question line), Progress (OR-4's rests-on line). */
async function tabsShowing(u, text) {
  const seen = {};
  for (const t of TABS) { await u.tab(t); seen[t] = (await u.panelText()).includes(text); }
  return seen;
}
const everyTab = (seen) => TABS.every((t) => seen[t]);

// ------------------------------------------------------------------ the checks
async function runChecks() {
  await check(1, 'Counts: every scenario matches the §4 table under View as', async (ok, run) => {
    await run(false, async (u) => {
      await u.load('empty');
      same(ok, await u.counts(), { You: 0, Theo: 0, Kai: 0, Ines: 0, Lena: 0 }, 'Empty');
      await u.script('agentDraftsPlan');
      same(ok, await u.counts(), { You: 1, Theo: 1, Kai: 0, Ines: 0, Lena: 0 }, 'Empty after draft');
      same(ok, await u.kinds('You'), ['agree-plan:plan'], 'Empty: You');
      same(ok, await u.kinds('Theo'), ['agree-plan:plan'], 'Empty: Theo');

      await u.load('planning');
      same(ok, await u.counts(), { You: 1, Theo: 2, Kai: 0, Ines: 0, Lena: 0 }, 'Planning');
      same(ok, await u.kinds('You'), ['decide:U12'], 'Planning: You');
      same(ok, (await u.kinds('Theo')).sort(), ['agree:OR-5', 'agree:OR-6'], 'Planning: Theo');
      await u.pick('agree', 'OR-5'); await u.press('agree'); // as Theo
      same(ok, await u.kinds('Ines'), ['take:OR-5'], 'Planning, Theo agreed OR-5: Ines');
      await u.viewAs('Theo'); await u.pick('agree', 'OR-6'); await u.press('agree');
      same(ok, await u.kinds('Lena'), ['take:OR-6'], 'Planning, Theo agreed OR-6: Lena');

      for (const name of ['delivery', 'offline']) {
        await u.load(name);
        same(ok, await u.counts(), { You: 2, Theo: 0, Kai: 1, Ines: 0, Lena: 1 }, name);
        same(ok, await u.kinds('You'), ['decide:U12', 'risk:7d3f0b2'], `${name}: You`);
        same(ok, await u.kinds('Kai'), ['risk:missing-#306'], `${name}: Kai`);
        same(ok, await u.kinds('Lena'), ['risk:rc1'], `${name}: Lena`);
        await u.viewAs('You'); await u.decide('U12', 'action');
        same(ok, await u.kinds('Theo'), ['stillok:C3'], `${name}, You decided U12: Theo`);
      }
      // one number: the badge, the list heading and the rows agree
      await u.load('delivery');
      const title = await u.text('[data-test=needs-title]');
      const n = await u.$('[data-test=row]').count();
      ok(/·\s*2$/.test(title) && n === 2, `heading "${title}" with ${n} rows`);
    });
  });

  await check(2, 'First agreement: Empty lands on Plan with no IDs; one Agree each; material C3.1 edit leaves Theo a ready Still OK', async (ok, run) => {
    await run(false, async (u) => {
      await u.load('empty');
      ok((await u.$('[data-test=tab-plan]').getAttribute('aria-selected')) === 'true', 'Empty does not land on Plan');
      ok(await u.$('[data-test=plan-empty]').isVisible(), 'the Empty plan is not shown');
      const words = await u.text('#app');
      const id = words.match(ID_RE);
      ok(!id, `Empty shows an ID: "${id?.[0]}"`);
      await u.script('agentDraftsPlan');
      same(ok, await u.counts(), { You: 1, Theo: 1, Kai: 0, Ines: 0, Lena: 0 }, 'after the draft');
      await u.tab('plan'); await u.press('agree-plan');
      same(ok, await u.counts(), { You: 0, Theo: 1, Kai: 0, Ines: 0, Lena: 0 }, 'after You agree');
      ok(/Draft/.test(await u.text('[data-test=agree-bar]')), 'the plan is not still Draft until Theo agrees');
      await u.viewAs('Theo'); await u.tab('plan'); await u.press('agree-plan');
      same(ok, await u.counts(), { You: 0, Theo: 0, Kai: 0, Ines: 0, Lena: 0 }, 'after both agree');
      ok(/Agreed/.test(await u.text('[data-test=plan-head]')), 'the plan is not Agreed after both');

      await u.load('planning');
      await u.editCriterion('C3.1', 'material');
      const you = await u.kinds('You');
      ok(!you.includes('stillok:C3'), `the editor (You) got a Still OK: ${str(you)}`);
      const theo = await u.kinds('Theo');
      ok(theo.includes('stillok:C3'), `Theo has no Still OK on C3: ${str(theo)}`);
      await u.pick('stillok', 'C3');
      ok(await u.enabled('stillok'), "Theo's Still OK on C3 is not ready");
      same(ok, await u.model(() => window.__v3.store.state.questions.find((q) => q.id === 'U12').blocks), ['OR-4'], 'U12 blocks');
      await u.openSheet('U12');
      const blocks = await u.text('[data-test=sheet] [data-test=blocks]');
      ok(/^Blocks OR-4\b/.test(blocks), `U12 should name OR-4, not C3: "${blocks}"`);
    });
  });

  await check(3, 'Decide U12: 2 clicks as You; You 1, Theo 1 (ready), Lena unchanged; OR-4 waits on Theo; nothing says Agreed', async (ok, run) => {
    await run(false, async (u) => {
      await u.load('delivery');
      const lena = (await u.counts()).Lena;
      await u.choose('U12', 'action'); // click 1
      await u.press('decide'); //        click 2
      same(ok, await u.badge(), 1, 'You right after Decide');
      same(ok, await u.$('[data-test=receipt]').count(), 1, 'receipts in place');
      await afterDecide(ok, u, lena);
    });
  });

  await check(4, 'Still OK settles U12; Theo sees Agree & take OR-4; every tab reads the agreed line; taken → In progress', async (ok, run) => {
    await run(false, async (u) => {
      await u.load('delivery');
      await u.decide('U12', 'action');
      await u.viewAs('Theo'); await u.pick('stillok', 'C3'); await u.press('stillok');
      same(ok, await u.rows(), ['agree-take:OR-4'], 'Theo');
      const seen = await tabsShowing(u, AGREED);
      ok(everyTab(seen), `"${AGREED}" by tab: ${str(seen)}`);
      await u.pick('agree-take', 'OR-4'); await u.press('agree-take');
      same(ok, (await u.task('OR-4')).state, 'In progress', 'OR-4 once taken');
      same(ok, await u.badge(), 0, 'Theo after taking');
    });
  });

  await check(5, 'Disagree: Theo suggests an example (a retry counts once) → You decide U13 → C3 v3 → Still OK settles both', async (ok, run) => {
    await run(false, async (u) => {
      await u.load('delivery');
      await u.decide('U12', 'action');
      await u.viewAs('Theo'); await u.pick('stillok', 'C3');
      await u.press('suggest');
      await u.page.selectOption('select[name="suggest-line"]', 'C3.1');
      await u.page.selectOption('select[name="suggest-kind"]', 'example');
      const text = 'a plan approval plus 2 questions adds 3';
      await u.$('[data-test=suggest-text]').fill(text);
      await u.press('suggest-send');
      // the retry: the same suggestion arrives again (a network retry has no button to press)
      await u.model((t) => window.__v3.store.perform('suggest', { part: 'C3', line: 'C3.1', kind: 'example', text: t }), text);
      same(ok, await u.model(() => window.__v3.store.state.questions.filter((q) => q.raisedBy === 'Theo' && q.suggestion).map((q) => q.id)), ['U13'], "Theo's suggestions");
      const you = await u.kinds('You');
      ok(you.length === 2 && you.includes('decide:U13'), `You should have 2 with decide:U13: ${str(you)}`);
      same(ok, await u.kinds('Theo'), [], 'Theo');
      same(ok, (await u.task('OR-4')).label, 'Waiting on You · decide U13', 'OR-4');
      await u.viewAs('You'); await u.pick('decide', 'U13'); await u.decide('U13', 'accept');
      same(ok, await u.model(() => window.__v3.R.textOf(window.__v3.store.state, 'C3').version), 3, 'C3 version');
      await u.tab('plan');
      const c31 = await u.text('[data-test=criterion][data-crit="C3.1"]');
      ok(/each action once/i.test(c31), `C3.1 lost the U12 choice: "${c31}"`);
      same(ok, await u.kinds('Theo'), ['stillok:C3'], 'Theo on v3');
      await u.pick('stillok', 'C3'); await u.press('stillok');
      same(ok, await u.model(() => {
        const { store, R } = window.__v3;
        return ['U12', 'U13'].map((id) => R.isSettled(store.state, store.state.questions.find((q) => q.id === id)));
      }), [true, true], 'U12, U13 settled');
      const seen = await tabsShowing(u, AGREED);
      ok(everyTab(seen), `"${AGREED}" by tab: ${str(seen)}`);
      same(ok, await u.rows(), ['agree-take:OR-4'], 'Theo has one Agree & take OR-4');
    });
  });

  await check(6, "Defer: U12 Doesn't block with an assumption; Theo's Agree & take OR-4 shows it; U12 stays Unknown", async (ok, run) => {
    await run(false, async (u) => {
      await u.load('delivery');
      await u.pick('decide', 'U12');
      await u.press('doesnt');
      const dlg = u.$('[data-test=doesnt-dialog]');
      await dlg.waitFor();
      await dlg.locator('[data-test=doesnt-note]').fill('decide after phone run');
      await dlg.locator('[data-test=assume][data-option="action"]').check();
      await dlg.locator('[data-test=doesnt-confirm]').click();
      await dlg.waitFor({ state: 'detached' });
      same(ok, await u.badge(), 1, 'You (7d3f0b2 left)');
      same(ok, await u.kinds('Theo'), ['agree-take:OR-4'], 'Theo');
      const detail = await u.text('[data-test=detail]');
      ok(/Each action once/.test(detail) && /decide after phone run/.test(detail), `Agree & take OR-4 does not show the assumption: "${detail.slice(0, 240)}"`);
      ok(/4 unknown/.test(await u.text('[data-test=epic-unknown]')), 'the Epic line is not 4 unknown');
      await u.tab('progress');
      ok(/U12/.test(await u.text('[data-test=line-unknown]')), 'U12 is not under Unknown');
      await u.openSheet('U12');
      ok(/Doesn't block/.test(await u.text('[data-test=sheet]')), "U12 does not read Doesn't block");
    });
  });

  await check(7, 'Planning labels: decide U12 → Still OK on C3 → signed and taken: "OR-1 · Theo · Ready"', async (ok, run) => {
    await run(false, async (u) => {
      await u.load('planning');
      same(ok, (await u.task('OR-4')).label, 'Waiting on You · decide U12', 'OR-4 at start');
      const you = await u.rows();
      ok(!you.some((k) => k.startsWith('assign:')), `You got an Assign: ${str(you)}`);
      await u.pick('decide', 'U12'); await u.decide('U12', 'action');
      same(ok, (await u.task('OR-4')).label, 'Waiting on Theo · Still OK on C3', 'OR-4 after You decide');
      await u.viewAs('Theo');
      await u.pick('stillok', 'C3'); await u.press('stillok');
      await u.pick('agree-take', 'OR-4'); await u.press('agree-take');
      const t = await u.task('OR-4');
      same(ok, [t.state, t.label], ['Waiting', 'OR-1 · Theo · Ready'], 'OR-4 after Theo signs and takes it');
    });
  });

  await check(8, "Take and prerequisites: Ines can Take OR-5 before OR-2 is Done; OR-2's edit pauses it until Theo and Kai sign", async (ok, run) => {
    await run(false, async (u) => {
      await u.load('planning', 'Theo');
      await u.pick('agree', 'OR-5'); await u.press('agree');
      const or2 = (await u.task('OR-2')).state;
      ok(or2 !== 'Done', `OR-2 is ${or2}`);
      same(ok, await u.kinds('Ines'), ['take:OR-5'], 'Ines');
      await u.script('editContract-OR-2');
      same(ok, (await u.counts()).Ines, 0, 'Ines after the OR-2 edit');
      same(ok, (await u.task('OR-5')).label, 'Waiting on Theo, Kai · Still OK on OR-2', 'OR-5');
      const theo = await u.kinds('Theo');
      const kai = await u.kinds('Kai');
      ok(theo.includes('stillok:OR-2') && kai.includes('stillok:OR-2'), `Still OK on OR-2: Theo ${str(theo)}, Kai ${str(kai)}`);
      await u.viewAs('Theo'); await u.pick('stillok', 'OR-2'); await u.press('stillok');
      same(ok, (await u.task('OR-5')).label, 'Waiting on Kai · Still OK on OR-2', 'OR-5 after Theo');
      same(ok, (await u.counts()).Ines, 0, 'Ines after Theo');
      await u.viewAs('Kai'); await u.pick('stillok', 'OR-2'); await u.press('stillok');
      same(ok, await u.kinds('Ines'), ['take:OR-5'], 'Ines after both');
    });
  });

  await check(9, "Changed contract: Edit OR-5's contract gives Theo, You and Ines one Still OK each; OR-5 stays In progress", async (ok, run) => {
    await run(false, async (u) => {
      await u.load('delivery');
      const before = await u.counts();
      await u.script('editContract-OR-5');
      const after = await u.counts();
      for (const p of ['Theo', 'You', 'Ines']) {
        same(ok, after[p], before[p] + 1, p);
        same(ok, (await u.kinds(p)).filter((k) => k === 'stillok:OR-5').length, 1, `${p}'s Still OK on OR-5`);
      }
      same(ok, [after.Kai, after.Lena], [before.Kai, before.Lena], 'Kai, Lena');
      same(ok, (await u.task('OR-5')).state, 'In progress', 'OR-5');
      for (const p of ['Theo', 'You', 'Ines']) { await u.viewAs(p); await u.pick('stillok', 'OR-5'); await u.press('stillok'); }
      same(ok, await u.model(() => {
        const { store, R } = window.__v3;
        return R.contractState(store.state, R.taskOf(store.state, 'OR-5'));
      }), 'Agreed', 'OR-5 terms after all three');
    });
  });

  await check(10, 'Wording only on C1.1 adds 0 and keeps Met; Theo sees the word diff; Reopen gives him a Still OK', async (ok, run) => {
    await run(false, async (u) => {
      await u.load('delivery');
      const before = await u.counts();
      await u.editCriterion('C1.1', 'wording');
      same(ok, await u.counts(), before, 'counts');
      await u.tab('plan');
      const cs = await u.text('[data-test=criterion][data-crit="C1.1"] [data-test=crit-state]');
      ok(/\bMet\b/.test(cs), `C1.1 is not Met: "${cs}"`);
      await u.viewAs('Theo'); await u.tab('for-you');
      const line = u.$('[data-test=since-line]').filter({ has: u.$('[data-test=diff]') }).first();
      ok(await line.isVisible(), 'Theo does not see the change under Since you last looked');
      ok((await line.locator('ins').count()) > 0, 'the diff does not mark the added words');
      await line.locator('[data-test=reopen]').click();
      same(ok, await u.rows(), ['stillok:C1'], 'Theo after Reopen');
      same(ok, (await u.counts()).You, before.You, 'You');
    });
  });

  await check(11, 'Material edit to C1.1 asks only Theo; C1.1 Not measured; old pass in History; OR-1, OR-2 unchanged', async (ok, run) => {
    await run(false, async (u) => {
      await u.load('delivery');
      const before = await u.counts();
      const tasks = await u.taskStates();
      await u.editCriterion('C1.1', 'material');
      const after = await u.counts();
      same(ok, after, { ...before, Theo: before.Theo + 1 }, 'counts');
      const theo = await u.kinds('Theo');
      ok(theo.includes('stillok:C1'), `Theo has no Still OK on C1: ${str(theo)}`);
      await u.viewAs('You'); await u.tab('plan');
      const crit = u.$('[data-test=criterion][data-crit="C1.1"]');
      const cs = (await crit.locator('[data-test=crit-state]').innerText()).trim();
      ok(/Not measured/.test(cs), `C1.1 is not Not measured: "${cs}"`);
      await crit.locator('button.link').first().click();
      const hist = await u.text('[data-test=sheet] [data-test=crit-history]');
      ok(/v1 Met/.test(hist), `the old pass is not in History: "${hist}"`);
      await u.closeSheet();
      same(ok, await u.taskStates(), tasks, 'task states');
    });
  });

  await check(12, 'Direction: Edit direction as You gives Theo one Still OK; nothing else changes state', async (ok, run) => {
    await run(false, async (u) => {
      const snap = () => u.model(() => {
        const { store, R } = window.__v3;
        const s = store.state;
        return {
          tasks: s.tasks.map((t) => [t.id, R.taskState(s, t).state]),
          crit: s.criteria.map((c) => [c.id, R.criterionState(s, c).state]),
          q: s.questions.map((q) => [q.id, R.questionState(s, q).state]),
          parts: s.parts.map((p) => [p.id, R.partState(s, p.id)]),
        };
      });
      for (const name of ['planning', 'delivery']) {
        await u.load(name);
        const before = await u.counts();
        const s0 = await snap();
        await u.script('editDirection');
        same(ok, await u.counts(), { ...before, Theo: before.Theo + 1 }, `${name}: counts`);
        const theo = await u.kinds('Theo');
        ok(theo.includes('stillok:direction'), `${name}: Theo has no Still OK on the direction: ${str(theo)}`);
        same(ok, await snap(), s0, `${name}: tasks, criteria, questions and Parts`);
        // Reopen a part: Theo gives Still OK on the direction and reopens C2 for You
        await u.pick('stillok', 'direction');
        await u.press('reopen-part');
        await u.$('input[name="reopen-part"][value="C2"]').check();
        await u.press('reopen-go');
        const you = await u.kinds('You');
        ok(you.includes('stillok:C2'), `${name}: Reopen a part did not give You a Still OK on C2: ${str(you)}`);
      }
    });
  });

  await check(13, 'Epic line: desktop three lines at 0 clicks, evidence 1 click from Progress; phone worst at 0, all three at 1, evidence at 2', async (ok, run) => {
    await run(false, async (u) => {
      await u.load('delivery');
      const line = {};
      for (const k of ['done', 'unknown', 'risk']) line[k] = (await u.$(`[data-test=epic-${k}]`).isVisible()) ? await u.text(`[data-test=epic-${k}]`) : null;
      same(ok, line, { done: '3/6 done', unknown: '4 unknown', risk: '3 at risk' }, 'desktop, 0 clicks');
      await u.tab('progress');
      for (const k of ['done', 'unknown', 'risk']) ok(await u.$(`[data-test=line-${k}]`).isVisible(), `Progress does not show ${k}`);
      await u.$('[data-test=risk-item]').first().click(); // 1 click
      ok(await u.$('[data-test=sheet] [data-test=risk-evidence] li').first().isVisible(), 'risk evidence is not 1 click from Progress');
    });
    await run(true, async (u) => {
      await u.load('delivery');
      const worst = u.$('[data-test=epic-worst]');
      const w = (await worst.innerText()).trim();
      ok((await worst.isVisible()) && /3/.test(w), `phone, 0 taps: worst "${w}"`);
      await worst.tap(); // tap 1
      for (const k of ['done', 'unknown', 'risk']) ok(await u.$(`[data-test=line-${k}]`).isVisible(), `phone, 1 tap: ${k} not shown`);
      same(ok, await u.$('[data-test=line-risk] .line-toggle').getAttribute('aria-expanded'), 'true', 'phone, 1 tap: At risk open');
      await u.$('[data-test=risk-item]').first().tap(); // tap 2
      ok(await u.$('[data-test=sheet] [data-test=risk-evidence] li').first().isVisible(), 'phone: evidence is not at 2 taps');
    });
  });

  await check(14, 'Reading: opening items, tabs and View as change no count or baseline; Leave and return moves it', async (ok, run) => {
    await run(false, async (u) => {
      await u.load('delivery');
      const look = async () => {
        await u.tab('for-you');
        return {
          badge: await u.badge(),
          lines: await u.$('[data-test=since-line]').count(),
          since: await u.text('#since-h'),
          lastSeen: await u.model(() => JSON.stringify(window.__v3.store.state.lastSeen)),
        };
      };
      const before = await look();
      same(ok, [before.badge, before.lines], [2, 2], 'start: badge and catch-up lines');
      // read: select both rows, open a task and a Part, visit every tab, view as Theo and back
      await u.pick('risk', '7d3f0b2'); await u.pick('decide', 'U12');
      await u.tab('progress'); await u.$('[data-test=task][data-task="OR-4"]').click(); await u.closeSheet();
      await u.tab('plan'); await u.openSheet('C3'); await u.closeSheet();
      await u.viewAs('Theo'); await u.viewAs('You');
      same(ok, await look(), before, 'after reading');
      await u.script('leaveAndReturn');
      const back = await look();
      ok(back.lines === 0 && /19 Dec 10:42/.test(back.since), `Leave and return did not move the baseline: ${str(back)}`);
      same(ok, back.badge, 2, 'You after Leave and return');
    });
  });

  await check(15, 'No cap: Add 3 questions for You gives 5, all listed', async (ok, run) => {
    await run(false, async (u) => {
      await u.load('delivery');
      await u.script('addQuestionsForYou');
      const rows = await u.rows();
      same(ok, [await u.badge(), rows.length], [5, 5], 'badge and rows');
      const title = await u.text('[data-test=needs-title]');
      ok(/·\s*5$/.test(title), `heading "${title}"`);
    });
  });

  await check(16, 'Offline: "as of 19 Dec 10:42"; acting drops the badge at once: "Saved here · syncs when online"', async (ok, run) => {
    await run(false, async (u) => {
      await u.load('offline');
      const asof = await u.text('[data-test=asof]');
      ok(/as of 19 Dec 10:42/.test(asof), `as of: "${asof}"`);
      await u.decide('U12', 'action');
      same(ok, await u.badge(), 1, 'You right after Decide');
      const r = await u.text('[data-test=receipt]');
      ok(/Saved here · syncs when online/.test(r), `receipt "${r}"`);
    });
  });

  await check(17, 'Keyboard and phone: check 3 by keyboard alone (1440px and 390px) and in 2 taps at 390px', async (ok, run) => {
    for (const phone of [false, true]) {
      const where = phone ? '390px keyboard' : '1440px keyboard';
      await run(phone, async (u) => {
        await u.load('delivery');
        const lena = (await u.counts()).Lena;
        await keyboardDecide(ok, u, where);
        same(ok, await u.badge(), 1, `${where}: You`);
        await afterDecide(ok, u, lena, where);
      });
    }
    await run(true, async (u) => {
      await u.load('delivery');
      const lena = (await u.counts()).Lena;
      same(ok, await u.$('[data-test=row][data-target="U12"]').getAttribute('aria-expanded'), 'true', '390px: U12 open in place');
      await u.$('label[for$="-U12-action"]:visible').first().tap(); // tap 1
      await u.$('[data-test=decide]').tap(); //          tap 2
      same(ok, await u.badge(), 1, '390px taps: You');
      await afterDecide(ok, u, lena, '390px taps');
    });
  });

  await check(18, 'Export: Preview export reads "Generated 19 Dec 10:42 · Plan agreed 18 Dec"; nothing downloads', async (ok, run) => {
    await run(false, async (u, io) => {
      await u.load('delivery', 'You', 'progress');
      const url = u.page.url().split('#')[0];
      await u.$('[data-test=export]').click();
      same(ok, await u.text('[data-test=export-stamp]'), 'Generated 19 Dec 10:42 · Plan agreed 18 Dec', 'stamp');
      await u.page.waitForTimeout(400);
      same(ok, io.downloads, [], 'downloads');
      same(ok, await u.$('[data-test=sheet] a[download]').count(), 0, 'download links');
      same(ok, u.page.url().split('#')[0], url, 'URL');
    });
  });

  // ------------------------------------------------------------------ sweeps: console errors; at 390px also horizontal scroll and target size
  for (const phone of [false, true]) {
    const w = phone ? 390 : 1440;
    await check(`console-${w}`, `No console errors at ${w}px, every scenario × viewer × tab${phone ? '; no horizontal scroll; targets 40px+' : ''}`, async (ok, run) => {
      await run(phone, async (u) => {
        const overflow = () => u.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        for (const sc of SCENARIOS) {
          for (const p of PEOPLE) {
            for (const t of TABS) {
              await u.load(sc, p, t);
              if (!phone) continue;
              const where = `${sc}/${p}/${t}`;
              const x = await overflow();
              ok(x <= 0, `${where}: scrolls sideways by ${x}px`);
              const small = await smallTargets(u.page);
              ok(!small.length, `${where}: targets under 40px: ${small.slice(0, 6).join(', ')}`);
            }
          }
        }
        if (!phone) return;
        // overlays too: a task sheet, the export preview, the demo panel
        await u.load('delivery');
        const opens = { 'OR-4 sheet': () => u.openSheet('OR-4'), export: () => u.openSheet('export'), demo: () => u.$('[data-test=demo]').tap() };
        for (const [name, open] of Object.entries(opens)) {
          await open();
          const x = await overflow();
          ok(x <= 0, `${name}: scrolls sideways by ${x}px`);
          const small = await smallTargets(u.page);
          ok(!small.length, `${name}: targets under 40px: ${small.slice(0, 6).join(', ')}`);
          await u.page.keyboard.press('Escape');
        }
      });
    });
  }
}

// ------------------------------------------------------------------ shared steps
/** After You decide U12 (check 3): Theo 1 with a ready Still OK, Lena unchanged, OR-4 waits on Theo, nothing says Agreed. */
async function afterDecide(ok, u, lena, where = 'after Decide') {
  same(ok, await u.counts(), { You: 1, Theo: 1, Kai: 1, Ines: 0, Lena: lena }, `${where}: counts`);
  same(ok, await u.kinds('Theo'), ['stillok:C3'], `${where}: Theo`);
  await u.pick('stillok', 'C3');
  ok(await u.enabled('stillok'), `${where}: Theo's Still OK is not ready while U12 is unsettled`);
  const or4 = await u.task('OR-4');
  same(ok, or4.label, 'Waiting on Theo · Still OK on C3', `${where}: OR-4`);
  ok(!/Agreed/.test(or4.text), `${where}: OR-4 says Agreed: "${or4.text}"`);
  const seen = await tabsShowing(u, 'Agreed: Each action once');
  ok(!TABS.some((t) => seen[t]), `${where}: a tab already says Agreed: ${str(seen)}`);
  await u.viewAs('You');
}

/** Check 3 by keyboard only: Tab to U12, Space chooses Each action once, Tab to Decide, Enter. */
async function keyboardDecide(ok, u, where) {
  const { page, phone } = u;
  const active = () => page.evaluate(() => {
    const a = document.activeElement;
    return a ? { test: a.dataset?.test || '', target: a.dataset?.target || '', option: a.dataset?.option || '', expanded: a.getAttribute('aria-expanded'), ring: a.matches(':focus-visible') } : {};
  });
  const tabUntil = async (pred, max) => {
    for (let i = 0; i < max; i += 1) {
      await page.keyboard.press('Tab');
      const a = await active();
      if (pred(a)) return a;
    }
    return null;
  };
  const row = await tabUntil((a) => a.test === 'row' && a.target === 'U12', 60);
  if (!row) { ok(false, `${where}: Tab never reaches U12`); return; }
  ok(row.ring, `${where}: the U12 row has no focus ring`);
  if (!phone || row.expanded !== 'true') await page.keyboard.press('Enter'); // desktop: Enter opens it in the detail
  const opt = await tabUntil((a) => a.test === 'option', 40);
  if (!opt) { ok(false, `${where}: Tab never reaches the options`); return; }
  // arrows move within the radio group; land on Each action once, then Space chooses it
  for (let i = 0; i < 6 && (await active()).option !== 'action'; i += 1) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  ok(await page.locator('[id$="-U12-action"]:visible').first().isChecked(), `${where}: Space did not choose Each action once`);
  const btn = await tabUntil((a) => a.test === 'decide', 20);
  if (!btn) { ok(false, `${where}: Tab never reaches Decide`); return; }
  ok(btn.ring, `${where}: Decide has no focus ring`);
  await page.keyboard.press('Enter');
}

/** Interactive elements under 40px either way. Inline text links are exempt (WCAG 2.5.8 inline exception). */
function smallTargets(page) {
  return page.evaluate(() => {
    const out = [];
    const sel = 'button, select, textarea, summary, a[href], input:not([type=radio]):not([type=checkbox]):not([type=file])';
    for (const el of document.querySelectorAll(sel)) {
      if (el.matches('.link, .skip') || el.closest('.sr-only, [hidden], [inert]')) continue;
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width < 2 || r.height < 2 || st.visibility === 'hidden' || st.display === 'none') continue;
      if (r.height < 40 || r.width < 40) out.push(`${el.dataset.test || el.dataset.key || el.tagName.toLowerCase()} ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    return out;
  });
}

// ------------------------------------------------------------------ run
browser = await chromium.launch({ headless: !process.env.V3_HEADED });
try {
  await runChecks();
} finally {
  await browser.close();
}
const failed = results.filter((r) => r.errs.length);
console.log(`\n${results.length - failed.length}/${results.length} passed${failed.length ? ` · failed: ${failed.map((r) => r.id).join(', ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
