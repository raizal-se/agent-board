// v3 prototype · rules.test.mjs
// Plain node, no browser: asserts the §4 count table and §10 checks 2–12 against rules.js + store.js.
// Run: node apps/web/prototype/v3/rules.test.mjs
import * as R from './rules.js';
import { scenario, ev, scriptedText, CONTRACT_EDITS, nextSteps, createStore } from './store.js';

const PEOPLE = ['You', 'Theo', 'Kai', 'Ines', 'Lena'];
let failed = 0;
let current = '';
const results = [];

function check(name, fn) {
  current = name;
  const errs = [];
  try {
    fn((cond, msg) => { if (!cond) errs.push(msg); });
  } catch (e) {
    errs.push(`threw: ${e.stack || e}`);
  }
  results.push({ name, errs });
  if (errs.length) failed += 1;
  console.log(`${errs.length ? 'FAIL' : 'PASS'}  ${name}`);
  for (const e of errs) console.log(`        · ${e}`);
}

const counts = (s) => Object.fromEntries(PEOPLE.map((p) => [p, R.count(s, p)]));
const kinds = (s, p) => R.needsYou(s, p).map((a) => `${a.kind}:${a.target}`);
const silent = (s, ok, where) => { const e = R.devAssert(s); ok(!e.length, `dev assertion at ${where}: ${e.join('; ')}`); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const has = (s, p, kind, target) => R.needsYou(s, p).some((a) => a.kind === kind && a.target === target);
const stateOf = (s, id) => R.taskState(s, R.taskOf(s, id)).state;
const snapshot = (s) => ({
  tasks: s.tasks.map((t) => [t.id, R.taskState(s, t).state]),
  crit: s.criteria.map((c) => [c.id, R.criterionState(s, c).state]),
  q: s.questions.map((q) => [q.id, R.questionState(s, q).state]),
  parts: s.parts.map((p) => [p.id, R.partState(s, p.id)]),
});
/** Every place a tab shows the agreed line: For you (Theo's Agree & take row), Plan (C3 rests-on), Progress (OR-4 row). */
const agreedEverywhere = (s, text) => R.restsOn(s, 'OR-4').some((r) => r.text.includes(text)) && R.agreedLine(s, R.byId(s.questions, 'U12')) === text;

// ------------------------------------------------------------------ check 1 · the §4 count table
check('1 · Counts: §4 table, every scenario under View as', (ok) => {
  const empty = scenario('empty');
  ok(eq(counts(empty), { You: 0, Theo: 0, Kai: 0, Ines: 0, Lena: 0 }), `Empty ${JSON.stringify(counts(empty))}`);
  ev.agentDraftsPlan(empty);
  ok(eq(counts(empty), { You: 1, Theo: 1, Kai: 0, Ines: 0, Lena: 0 }), `Empty after draft ${JSON.stringify(counts(empty))}`);
  ok(eq(kinds(empty, 'You'), ['agree-plan:plan']) && eq(kinds(empty, 'Theo'), ['agree-plan:plan']), 'Empty: each signer has Agree');
  silent(empty, ok, 'empty+draft');

  const pl = scenario('planning');
  ok(eq(counts(pl), { You: 1, Theo: 2, Kai: 0, Ines: 0, Lena: 0 }), `Planning ${JSON.stringify(counts(pl))}`);
  ok(eq(kinds(pl, 'You'), ['decide:U12']), `Planning You: ${kinds(pl, 'You')}`);
  ok(eq(kinds(pl, 'Theo').sort(), ['agree:OR-5', 'agree:OR-6']), `Planning Theo: ${kinds(pl, 'Theo')}`);
  ev.agreeContract(pl, 'Theo', 'OR-5');
  ok(eq(kinds(pl, 'Ines'), ['take:OR-5']), `Planning → Ines Take OR-5: ${kinds(pl, 'Ines')}`);
  ev.agreeContract(pl, 'Theo', 'OR-6');
  ok(eq(kinds(pl, 'Lena'), ['take:OR-6']), `Planning → Lena Take OR-6: ${kinds(pl, 'Lena')}`);
  silent(pl, ok, 'planning');

  for (const name of ['delivery', 'offline']) {
    const d = scenario(name);
    ok(eq(counts(d), { You: 2, Theo: 0, Kai: 1, Ines: 0, Lena: 1 }), `${name} ${JSON.stringify(counts(d))}`);
    ok(eq(kinds(d, 'You'), ['decide:U12', 'risk:7d3f0b2']), `${name} You: ${kinds(d, 'You')}`);
    ok(eq(kinds(d, 'Kai'), ['risk:missing-#306']), `${name} Kai: ${kinds(d, 'Kai')}`);
    ok(eq(kinds(d, 'Lena'), ['risk:rc1']), `${name} Lena: ${kinds(d, 'Lena')}`);
    ev.decide(d, 'You', 'U12', 'action');
    ok(eq(kinds(d, 'Theo'), ['stillok:C3']), `${name} → Theo Still OK on C3: ${kinds(d, 'Theo')}`);
    silent(d, ok, name);
  }
  // the §2 header and order
  const d = scenario('delivery');
  const line = R.epicLine(d);
  ok(line.done.short === '3/6' && line.unknown.count === 4 && line.risk.count === 3, `Epic line ${line.done.short} ${line.unknown.count} ${line.risk.count}`);
  ok(eq(R.needsYou(d, 'You')[0].frees, ['OR-4', 'OR-6']), 'U12 frees OR-4, then OR-6');
  ok(eq(nextSteps(d, R.needsYou(d, 'You')[0], 'action'), ['Theo gives Still OK on C3', 'Theo can agree & take OR-4']), 'Next: Theo gives Still OK on C3, then Theo can agree & take OR-4');
});

// ------------------------------------------------------------------ check 2
check('2 · First agreement: Empty has no IDs; one Agree each; material C3.1 edit leaves Theo a ready Still OK', (ok) => {
  const s = scenario('empty');
  ok(R.planState(s) === 'Empty' && !s.parts.length && !s.tasks.length && !s.questions.length, 'Empty has no Parts, tasks or questions (no IDs to show)');
  ev.agentDraftsPlan(s);
  ok(R.planState(s) === 'Draft', 'Draft after the agent drafts');
  ok(R.count(s, 'You') === 1 && R.count(s, 'Theo') === 1, 'each signer has one Agree');
  ok(R.needsYou(s, 'You')[0].id === `agree:plan:r1:You`, 'one id per signer per plan revision');
  ev.agreePlan(s, 'You');
  ok(R.count(s, 'You') === 0 && R.count(s, 'Theo') === 1, 'after You: You 0, Theo 1');
  ok(R.planState(s) === 'Draft', 'still Draft until Theo agrees');
  ev.agreePlan(s, 'Theo');
  ok(R.count(s, 'You') === 0 && R.count(s, 'Theo') === 0, 'after both: none');
  ok(R.planState(s) === 'Agreed', 'Agreed after both');
  silent(s, ok, 'after both agree');

  const p = scenario('planning');
  ev.editCriterion(p, 'You', 'C3.1', scriptedText(p, 'C3.1', 'material'), false);
  const a = R.needsYou(p, 'Theo').find((x) => x.kind === 'stillok' && x.target === 'C3');
  ok(!!a && a.ready, 'Theo has a ready Still OK on C3');
  ok(eq(R.byId(p.questions, 'U12').blocks, ['OR-4']), 'U12 names OR-4, not C3');
  ok(!has(p, 'You', 'stillok', 'C3'), 'the editor (You) gets no Still OK');
  silent(p, ok, 'planning C3.1 material');
});

// ------------------------------------------------------------------ check 3
check('3 · Decide U12: You 1, Theo 1 (ready though U12 unsettled), Lena unchanged; OR-4 waits on Theo; no "Agreed" yet', (ok) => {
  const s = scenario('delivery');
  const lena = R.count(s, 'Lena');
  ev.decide(s, 'You', 'U12', 'action');
  ok(R.count(s, 'You') === 1, `You ${R.count(s, 'You')}`);
  ok(R.count(s, 'Theo') === 1 && has(s, 'Theo', 'stillok', 'C3'), `Theo ${kinds(s, 'Theo')}`);
  ok(!R.isSettled(s, R.byId(s.questions, 'U12')), 'U12 is decided but not settled');
  ok(R.count(s, 'Lena') === lena, 'Lena unchanged');
  ok(R.label(s, 'OR-4') === 'Waiting on Theo · Still OK on C3', `OR-4: ${R.label(s, 'OR-4')}`);
  ok(R.agreedLine(s, R.byId(s.questions, 'U12')) === '', 'no agreed line yet');
  ok(!R.restsOn(s, 'OR-4').some((r) => /Agreed/.test(r.text)), 'nothing on OR-4 says Agreed');
  ok(R.partState(s, 'C3') === 'Changed' && R.textOf(s, 'C3').version === 2, 'C3 Changed at v2 (You signed v2)');
  const ch = R.changesSince(s, 'C3', 'Theo');
  ok(ch.lines.length === 1 && ch.lines[0].line === 'C3.1' && /in the agreed unit/.test(ch.lines[0].before) && /each action once/.test(ch.lines[0].after), 'Theo sees the C3.1 sentence diff');
  ok(ch.why.includes('You decided U12: Each action once'), 'Why: You decided U12');
  silent(s, ok, 'after decide');
});

// ------------------------------------------------------------------ check 4
check('4 · Still OK settles U12; Theo gets Agree & take OR-4; agreed line everywhere; taken → In progress', (ok) => {
  const s = scenario('delivery');
  ev.decide(s, 'You', 'U12', 'action');
  ev.stillOk(s, 'Theo', 'C3');
  ok(R.isSettled(s, R.byId(s.questions, 'U12')), 'U12 settled');
  ok(eq(kinds(s, 'Theo'), ['agree-take:OR-4']), `Theo: ${kinds(s, 'Theo')}`);
  ok(agreedEverywhere(s, 'Agreed: Each action once (You + Theo)'), 'Agreed: Each action once (You + Theo)');
  ev.agreeTake(s, 'Theo', 'OR-4');
  ok(stateOf(s, 'OR-4') === 'In progress', `OR-4 ${stateOf(s, 'OR-4')}`);
  ok(R.taskState(s, R.taskOf(s, 'OR-4')).because === '#311 merged, check not run', R.taskState(s, R.taskOf(s, 'OR-4')).because);
  ok(R.count(s, 'Theo') === 0, 'Theo 0 after taking');
  silent(s, ok, 'after take');
});

// ------------------------------------------------------------------ check 5
check('5 · Disagree: suggestion → U13 to You; retry once; deciding keeps U12; Still OK on v3 settles both', (ok) => {
  const s = scenario('delivery');
  ev.decide(s, 'You', 'U12', 'action');
  const args = { line: 'C3.1', kind: 'example', text: 'a plan approval plus 2 questions adds 3' };
  const u13 = ev.suggestChange(s, 'Theo', 'C3', args);
  const retry = ev.suggestChange(s, 'Theo', 'C3', args);
  ok(u13 === 'U13' && retry === 'U13', `ids ${u13}, ${retry}`);
  ok(s.questions.filter((q) => q.raisedBy === 'Theo' && q.suggestion).length === 1, 'a retry counts once');
  ok(R.count(s, 'You') === 2 && has(s, 'You', 'decide', 'U13'), `You ${kinds(s, 'You')}`);
  ok(R.count(s, 'Theo') === 0, `Theo ${kinds(s, 'Theo')}`);
  ok(R.label(s, 'OR-4') === 'Waiting on You · decide U13', `OR-4: ${R.label(s, 'OR-4')}`);
  ok(R.byId(s.questions, 'U13').addressee === 'You', 'U13 is addressed to the editor (You)');
  ev.decide(s, 'You', 'U13', 'accept');
  ok(R.textOf(s, 'C3').version === 3, `C3 v${R.textOf(s, 'C3').version}`);
  ok(/each action once/.test(R.byId(s.criteria, 'C3.1').text), 'C3.1 keeps the U12 choice');
  ok(eq(kinds(s, 'Theo'), ['stillok:C3']), `Theo ${kinds(s, 'Theo')}`);
  ev.stillOk(s, 'Theo', 'C3');
  ok(R.isSettled(s, R.byId(s.questions, 'U12')) && R.isSettled(s, R.byId(s.questions, 'U13')), 'U12 and U13 settled');
  ok(agreedEverywhere(s, 'Agreed: Each action once (You + Theo)'), 'Agreed: Each action once (You + Theo)');
  ok(eq(kinds(s, 'Theo'), ['agree-take:OR-4']), `Theo has one Agree & take OR-4: ${kinds(s, 'Theo')}`);
  silent(s, ok, 'after U13');
});

// ------------------------------------------------------------------ check 6
check("6 · Defer: Doesn't block with an assumption; Theo's Agree & take shows it; U12 stays Unknown", (ok) => {
  const s = scenario('delivery');
  ev.doesntBlock(s, 'You', 'U12', 'decide after phone run', 'Each action once');
  ok(eq(kinds(s, 'Theo'), ['agree-take:OR-4']), `Theo ${kinds(s, 'Theo')}`);
  const r = R.restsOn(s, 'OR-4');
  ok(r.length === 1 && r[0].kind === 'assumption' && /Each action once/.test(r[0].text) && /decide after phone run/.test(r[0].text), `OR-4 shows: ${r.map((x) => x.text)}`);
  const line = R.epicLine(s);
  ok(line.unknown.items.some((i) => i.id === 'U12') && line.unknown.count === 4, `Unknown: ${line.unknown.text}`);
  ok(R.questionState(s, R.byId(s.questions, 'U12')).state === "Doesn't block", 'U12 Doesn\'t block');
  ok(R.count(s, 'You') === 1, 'You 1 (7d3f0b2)');
  silent(s, ok, 'after defer');
});

// ------------------------------------------------------------------ check 7
check('7 · Planning labels: decide U12 → Still OK on C3 → signed and taken: "OR-1 · Theo · Ready"', (ok) => {
  const s = scenario('planning');
  ok(R.label(s, 'OR-4') === 'Waiting on You · decide U12', `OR-4: ${R.label(s, 'OR-4')}`);
  ok(!R.needsYou(s, 'You').some((a) => a.kind === 'assign'), 'You get no Assign');
  ev.decide(s, 'You', 'U12', 'action');
  ok(R.label(s, 'OR-4') === 'Waiting on Theo · Still OK on C3', `OR-4: ${R.label(s, 'OR-4')}`);
  ev.stillOk(s, 'Theo', 'C3');
  ev.agreeTake(s, 'Theo', 'OR-4');
  ok(stateOf(s, 'OR-4') === 'Waiting', `OR-4 ${stateOf(s, 'OR-4')}`);
  ok(R.label(s, 'OR-4') === 'OR-1 · Theo · Ready', `OR-4: ${R.label(s, 'OR-4')}`);
  ok(stateOf(s, 'OR-1') === 'Ready', 'OR-1 Ready');
  silent(s, ok, 'planning after take');
});

// ------------------------------------------------------------------ check 8
check("8 · Take and prerequisites: Ines can Take OR-5 before OR-2 is Done; OR-2's edit pauses it", (ok) => {
  const s = scenario('planning');
  ev.agreeContract(s, 'Theo', 'OR-5');
  ok(stateOf(s, 'OR-2') !== 'Done', 'OR-2 is not Done');
  ok(eq(kinds(s, 'Ines'), ['take:OR-5']), `Ines ${kinds(s, 'Ines')}`);
  ev.editContract(s, "Theo's agent", 'OR-2', CONTRACT_EDITS['OR-2']);
  ok(R.count(s, 'Ines') === 0, 'Take OR-5 pauses');
  ok(R.label(s, 'OR-5') === 'Waiting on Theo, Kai · Still OK on OR-2', `OR-5: ${R.label(s, 'OR-5')}`);
  ok(has(s, 'Theo', 'stillok', 'OR-2') && has(s, 'Kai', 'stillok', 'OR-2'), 'Theo and Kai each have Still OK on OR-2');
  ev.stillOk(s, 'Theo', 'OR-2');
  ok(R.label(s, 'OR-5') === 'Waiting on Kai · Still OK on OR-2' && R.count(s, 'Ines') === 0, `after Theo: ${R.label(s, 'OR-5')}`);
  ev.stillOk(s, 'Kai', 'OR-2');
  ok(eq(kinds(s, 'Ines'), ['take:OR-5']), `after both: Ines ${kinds(s, 'Ines')}`);
  silent(s, ok, 'planning OR-2 edit');
});

// ------------------------------------------------------------------ check 9
check("9 · Changed contract: OR-5's edit gives Theo, You and Ines one Still OK each; OR-5 stays In progress", (ok) => {
  const s = scenario('delivery');
  const before = counts(s);
  ev.editContract(s, "Theo's agent", 'OR-5', CONTRACT_EDITS['OR-5']);
  const after = counts(s);
  for (const p of ['Theo', 'You', 'Ines']) {
    ok(after[p] === before[p] + 1, `${p} ${before[p]} → ${after[p]}`);
    ok(R.needsYou(s, p).filter((a) => a.kind === 'stillok' && a.target === 'OR-5').length === 1, `${p} has exactly one Still OK on OR-5`);
  }
  ok(after.Kai === before.Kai && after.Lena === before.Lena, 'Kai and Lena unchanged');
  ok(stateOf(s, 'OR-5') === 'In progress', `OR-5 ${stateOf(s, 'OR-5')}`);
  for (const p of ['Theo', 'You', 'Ines']) ev.stillOk(s, p, 'OR-5');
  ok(R.contractState(s, R.taskOf(s, 'OR-5')) === 'Agreed', 'Agreed after all three');
  silent(s, ok, 'delivery OR-5 edit');
});

// ------------------------------------------------------------------ check 10
check('10 · Wording only on C1.1: adds 0, keeps Met; Theo sees the word diff; Reopen gives him a Still OK', (ok) => {
  const s = scenario('delivery');
  const before = counts(s);
  ev.editCriterion(s, 'You', 'C1.1', scriptedText(s, 'C1.1', 'wording'), true);
  ok(eq(counts(s), before), `counts ${JSON.stringify(counts(s))}`);
  ok(R.criterionState(s, R.byId(s.criteria, 'C1.1')).state === 'Met', 'C1.1 still Met');
  const line = R.sinceLastLooked(s, 'Theo').lines.find((l) => l.wordingOnly);
  ok(!!line && line.canReopen, 'Theo sees it in Since you last looked, with Reopen');
  const diff = R.wordDiff(line.before, line.after);
  ok(diff.some((d) => d.op === '+') && diff.some((d) => d.op === '='), `word diff: ${JSON.stringify(diff)}`);
  ev.reopen(s, 'Theo', line.seq);
  ok(eq(kinds(s, 'Theo'), ['stillok:C1']), `Theo ${kinds(s, 'Theo')}`);
  ok(R.count(s, 'You') === before.You, 'You unchanged');
  silent(s, ok, 'after reopen');
});

// ------------------------------------------------------------------ check 11
check('11 · Material edit to C1.1: only Theo; C1.1 Not measured; old pass in History; OR-1, OR-2 unchanged', (ok) => {
  const s = scenario('delivery');
  const before = counts(s);
  const snap = snapshot(s);
  ev.editCriterion(s, 'You', 'C1.1', scriptedText(s, 'C1.1', 'material'), false);
  const after = counts(s);
  ok(after.Theo === before.Theo + 1 && has(s, 'Theo', 'stillok', 'C1'), `Theo ${kinds(s, 'Theo')}`);
  ok(['You', 'Kai', 'Ines', 'Lena'].every((p) => after[p] === before[p]), 'nobody else asked');
  ok(R.criterionState(s, R.byId(s.criteria, 'C1.1')).state === 'Not measured', 'C1.1 Not measured');
  const h = R.criterionHistory(s, R.byId(s.criteria, 'C1.1'));
  ok(h.length === 1 && /^v1 Met/.test(h[0].text), `History: ${h.map((x) => x.text)}`);
  ok(eq(snapshot(s).tasks, snap.tasks), 'every task unchanged (OR-1, OR-2 Done)');
  silent(s, ok, 'after C1.1 material');
});

// ------------------------------------------------------------------ check 12
check('12 · Direction: an edit as You gives Theo one Still OK; nothing else changes state', (ok) => {
  for (const name of ['planning', 'delivery']) {
    const s = scenario(name);
    const before = counts(s);
    const snap = snapshot(s);
    ev.editDirection(s, 'You');
    const after = counts(s);
    ok(after.Theo === before.Theo + 1 && has(s, 'Theo', 'stillok', 'direction'), `${name}: Theo ${kinds(s, 'Theo')}`);
    ok(['You', 'Kai', 'Ines', 'Lena'].every((p) => after[p] === before[p]), `${name}: nobody else`);
    ok(eq(snapshot(s), snap), `${name}: no other state changes`);
    // Reopen a part: Theo signs the direction and reopens C2 for You
    ev.reopenPart(s, 'Theo', 'C2');
    ok(R.partState(s, 'direction') === 'Agreed' && has(s, 'You', 'stillok', 'C2'), `${name}: Reopen a part → You Still OK on C2`);
    silent(s, ok, `${name} direction`);
  }
});

// ------------------------------------------------------------------ extra rule-level checks (14–16)
check('14 · Reading: only Leave and return moves the baseline', (ok) => {
  const s = scenario('delivery');
  ok(R.sinceLastLooked(s, 'You').lines.length === 2, 'two catch-up lines');
  ev.leaveAndReturn(s, 'You');
  ok(R.sinceLastLooked(s, 'You').lines.length === 0 && R.sinceLastLooked(s, 'You').since === '19 Dec 10:42', 'baseline moved');
  ok(R.count(s, 'You') === 2, 'count unchanged');
});
check('15 · No cap: Add 3 questions for You gives 5, all listed', (ok) => {
  const s = scenario('delivery');
  ev.addQuestionsForYou(s);
  ok(R.count(s, 'You') === 5 && R.needsYou(s, 'You').length === 5, `You ${R.count(s, 'You')}`);
  silent(s, ok, 'after add 3');
});
check('16 · Offline: same counts, as of 19 Dec 10:42', (ok) => {
  const s = scenario('offline');
  ok(!s.online && s.now === '19 Dec 10:42', `${s.online} ${s.now}`);
  ev.decide(s, 'You', 'U12', 'action');
  ok(R.count(s, 'You') === 1, 'acting drops the badge at once');
});
check('18 · Export outline stamp', (ok) => {
  const s = scenario('delivery');
  ok(R.exportOutline(s).stamp === 'Generated 19 Dec 10:42 · Plan agreed 18 Dec', R.exportOutline(s).stamp);
});

// ------------------------------------------------------------------ build round 2 (b1 reviews): one check per logic fix
const lastReply = (s, about = 'plan') => (s.chat[about] || []).at(-1)?.text || '';
const U = (s, id) => R.byId(s.questions, id);

check('A1 · A choice that leaves the text alone still versions its Part; a later edit cannot drop a decided choice', (ok) => {
  const s = scenario('delivery');
  ev.addQuestionsForYou(s);
  const v = R.textOf(s, 'C3').version;
  ok(ev.decide(s, 'You', 'U13', 'eng') != null, 'You decide U13');
  ok(R.textOf(s, 'C3').version === v + 1 && R.partState(s, 'C3') === 'Changed', `C3 v${v} → v${R.textOf(s, 'C3').version}, ${R.partState(s, 'C3')}`);
  ok(!R.isSettled(s, U(s, 'U13')) && R.agreedLine(s, U(s, 'U13')) === '', 'no "Agreed" before Theo has seen it');
  ok(has(s, 'Theo', 'stillok', 'C3'), `Theo ${kinds(s, 'Theo')}`);
  ev.stillOk(s, 'Theo', 'C3');
  ok(R.agreedLine(s, U(s, 'U13')) === 'Agreed: Engineering (You + Theo)', R.agreedLine(s, U(s, 'U13')));
  silent(s, ok, 'U13 decided and seen');

  const d = scenario('delivery');
  ev.decide(d, 'You', 'U12', 'action');
  ev.stillOk(d, 'Theo', 'C3');
  const before = R.byId(d.criteria, 'C3.1').text;
  const rows = before.replace(/each action once/i, 'each row once');
  ok(rows !== before, 'the edit drops the U12 phrase');
  ok(/U12/.test(R.editRefusal(d, 'criterion', 'C3.1', rows) || ''), `refusal: ${R.editRefusal(d, 'criterion', 'C3.1', rows)}`);
  ok(ev.editCriterion(d, 'You', 'C3.1', rows, false) == null && R.byId(d.criteria, 'C3.1').text === before, 'the edit is refused; C3.1 keeps the choice');
  ok(R.agreedLine(d, U(d, 'U12')) === 'Agreed: Each action once (You + Theo)', R.agreedLine(d, U(d, 'U12')));
  ok(R.editRefusal(d, 'criterion', 'C3.1', '   ') != null && R.editRefusal(d, 'contract', 'OR-1', '') != null, 'blank text is refused');
  silent(d, ok, 'after refused edit');
});

check('A2 · Empty drafts only on request, with sources; the first task comes after agreement; an unknown Part is refused', (ok) => {
  const s = scenario('empty');
  ok(ev.chat(s, 'You', 'plan', '   ') == null, 'an empty message does nothing');
  ev.chat(s, 'You', 'plan', 'hello, what happens here?');
  ok(R.planState(s) === 'Empty' && /no plan yet/i.test(lastReply(s)), `still Empty: ${lastReply(s)}`);
  ev.chat(s, 'You', 'plan', 'Draft the plan from our notes');
  ok(R.planState(s) === 'Draft' && s.epic.example === true, 'drafted on request, marked as the scripted example');
  ok(s.epic.why.sources.length >= 2 && s.epic.why.sources.every((id) => R.byId(s.sources, id)), `why links real sources: ${s.epic.why.sources}`);
  ok(/Scripted example/.test(lastReply(s)), lastReply(s));
  ev.chat(s, 'You', 'plan', 'Add a task for C2: open items from the badge');
  ok(!s.tasks.length && /after both signers agree/.test(lastReply(s)), `no task while Draft: ${lastReply(s)}`);
  ev.agreePlan(s, 'You');
  ev.agreePlan(s, 'Theo');
  ev.chat(s, 'You', 'plan', 'Add a task for C2: open items from the badge');
  const t = s.tasks[0];
  ok(s.tasks.length === 1 && t.id === 'OR-1' && t.part === 'C2', `tasks: ${s.tasks.map((x) => x.id)}`);
  ok(t && t.doneWhen.text === R.byId(s.criteria, 'C2.1').text && eq(t.serves, ['C2.1']), 'done when = the Part\'s first unmet criterion');
  ok(t && t.title === 'Open items from the badge', t?.title);
  silent(s, ok, 'first task');

  const d = scenario('delivery');
  const n = d.tasks.length;
  ev.chat(d, 'You', 'plan', 'Add a task for C9: something');
  ok(d.tasks.length === n && /There is no C9/.test(lastReply(d)), lastReply(d));
  ev.chat(d, 'You', 'plan', 'Add a task: something');
  ok(d.tasks.length === n && /Which Part/.test(lastReply(d)), lastReply(d));
  silent(d, ok, 'refused task');
});

check('A3 · The plan\'s waiting line names only people with a ready action, and links the blocking question', (ok) => {
  const s = scenario('empty');
  ev.agentDraftsPlan(s);
  ok(eq(R.planWaiting(s).persons, ['You', 'Theo']), `before: ${R.planWaiting(s).text}`);
  const q = ev.suggestChange(s, 'Theo', 'C1', { line: 'C1.1', kind: 'example', text: 'a plan approval plus 2 questions adds 3' });
  const w = R.planWaiting(s);
  ok(w.target === q && w.text.includes(`decide ${q}`), `after suggestion: ${w.text}`);
  for (const p of PEOPLE) {
    const named = w.persons.includes(p);
    const acts = R.needsYou(s, p).filter((a) => a.target === w.target || a.kind === 'agree-plan');
    ok(named === acts.length > 0, `${p}: named ${named}, ready ${acts.map((a) => a.kind)}`);
  }
  silent(s, ok, 'draft with suggestion');
});

check('A4 · Saving identical terms changes nothing: Done, live and signatures stay', (ok) => {
  const s = scenario('delivery');
  const t = R.taskOf(s, 'OR-1');
  const line = R.epicLine(s);
  const v = t.contract.version;
  ok(ev.editContract(s, 'Theo', 'OR-1', { doneWhen: `  ${t.doneWhen.text} `, usersAffected: t.usersAffected }) == null, 'identical save returns nothing');
  const after = R.epicLine(s);
  ok(t.contract.version === v && after.done.count === line.done.count && after.done.live === line.done.live, `v${v}→v${t.contract.version}, done ${line.done.count}→${after.done.count}, live ${line.done.live}→${after.done.live}`);
  ok(eq(counts(s), counts(scenario('delivery'))), 'counts unchanged');
});

check('A5 · Deferral needs a note; chat, Plan and Progress share one open set; the owner can still decide', (ok) => {
  const s = scenario('delivery');
  ok(ev.doesntBlock(s, 'You', 'U12', '   ', 'Each action once') == null && U(s, 'U12').cls !== 'doesnt', 'blank note refused');
  ok(ev.riskDoesntBlock(s, 'Lena', 'rc1', '') == null, 'blank risk note refused');
  ev.doesntBlock(s, 'You', 'U12', 'decide after phone run', 'Each action once');
  const reply = R.chatReply(s, 'plan', 'what is open?', 'You');
  ok(!/Nothing is open/.test(reply) && /Deferred, still Unknown: U12/.test(reply), reply);
  const oq = R.openQuestions(s);
  ok(oq.deferred.some((q) => q.id === 'U12') && !oq.blocking.some((q) => q.id === 'U12'), 'U12 is deferred, not blocking');
  ok(R.epicLine(s).unknown.items.some((i) => i.id === 'U12' && i.deferred), 'Progress lists U12 as deferred');
  ok(ev.decide(s, 'You', 'U12', 'action') != null, 'the owner decides the deferred question');
  ok(U(s, 'U12').cls !== 'doesnt' && has(s, 'Theo', 'stillok', 'C3'), `after decide: ${kinds(s, 'Theo')}`);
  silent(s, ok, 'decided after deferral');
});

check('A6 · Receipts keep facts and derive who is next; export marks changed text against the last agreed version', (ok) => {
  const st = createStore({ scenario: 'delivery', viewer: 'You' });
  st.perform('decide', { q: 'U12', option: 'action', actionId: 'decide:U12' });
  const r = st.ui.receipts.at(-1);
  ok(/Theo gives Still OK/.test(R.receiptText(st.state, r, 'You')), `at first: ${R.receiptText(st.state, r, 'You')}`);
  st.setViewer('Theo');
  st.perform('stillok', { target: 'C3', actionId: 'stillok:C3:Theo' });
  st.perform('agree-take', { target: 'OR-4' });
  st.setViewer('You');
  const later = R.receiptText(st.state, r, 'You');
  ok(!/Still OK next/.test(later) && /then Theo/.test(later), `later: ${later}`);

  const s = scenario('delivery');
  ev.editDirection(s, 'You');
  const o = R.exportOutline(s);
  const all = o.sections.flatMap((x) => x.lines).join('\n');
  ok(o.stamp === 'Generated 19 Dec 10:42 · Plan agreed 18 Dec · changed since, waiting on Still OK', o.stamp);
  ok(/Changed v2, not agreed yet:/.test(all) && /Last agreed v1:/.test(all), all);
});

check('A9 · A suggested prerequisite never gates; Theo includes or removes it in contract review', (ok) => {
  for (const name of ['planning', 'delivery', 'offline']) {
    const s = scenario(name);
    ok(s.tasks.every((t) => !(t.suggestedAfter || []).some((x) => t.after.includes(x))), `${name}: no link is both signed and suggested`);
  }
  const s = scenario('planning');
  const t = R.taskOf(s, 'OR-6');
  ok(!t.after.includes('OR-5') && t.suggestedAfter.includes('OR-5'), `OR-6 after ${t.after}, suggested ${t.suggestedAfter}`);
  ok(!JSON.stringify(R.waitingOn(s, 'OR-6')).includes('OR-5'), 'OR-6 does not wait on OR-5');
  ok(ev.settleAfter(s, 'Lena', 'OR-6', 'OR-5', true) == null, 'only Engineering settles it');
  ok(ev.settleAfter(s, 'Theo', 'OR-6', 'OR-5', true) != null && t.after.includes('OR-5') && !t.suggestedAfter.length, `included: after ${t.after}`);
  ok(s.history.at(-1).target === 'OR-6' && /OR-5/.test(s.history.at(-1).text), 'kept in History');
  const p = scenario('planning');
  ev.settleAfter(p, 'Theo', 'OR-6', 'OR-5', false);
  const t2 = R.taskOf(p, 'OR-6');
  ok(!t2.after.includes('OR-5') && !t2.suggestedAfter.length, `removed: after ${t2.after}`);
  silent(s, ok, 'included'); silent(p, ok, 'removed');
});

check('A10 · An owned task waits on its predecessor\'s changed terms, whichever came first', (ok) => {
  const a = scenario('planning');
  ev.agreeContract(a, 'Theo', 'OR-5');
  ev.take(a, 'Ines', 'OR-5');
  ok(R.taskOf(a, 'OR-5').owner === 'Ines', 'Ines owns OR-5');
  ev.editContract(a, "Theo's agent", 'OR-2', CONTRACT_EDITS['OR-2']);
  ok(R.label(a, 'OR-5') === 'Waiting on Theo, Kai · Still OK on OR-2', `take then edit: ${R.label(a, 'OR-5')}`);
  silent(a, ok, 'take then edit');
  ev.stillOk(a, 'Theo', 'OR-2');
  ok(R.label(a, 'OR-5') === 'Waiting on Kai · Still OK on OR-2', `after Theo: ${R.label(a, 'OR-5')}`);
  ev.stillOk(a, 'Kai', 'OR-2');

  const b = scenario('planning');
  ev.agreeContract(b, 'Theo', 'OR-5');
  ev.editContract(b, "Theo's agent", 'OR-2', CONTRACT_EDITS['OR-2']);
  ok(R.label(b, 'OR-5') === 'Waiting on Theo, Kai · Still OK on OR-2', `edit first: ${R.label(b, 'OR-5')}`);
  ev.stillOk(b, 'Theo', 'OR-2');
  ev.stillOk(b, 'Kai', 'OR-2');
  ev.take(b, 'Ines', 'OR-5');
  ok(R.label(b, 'OR-5') === R.label(a, 'OR-5') && !/Still OK/.test(R.label(b, 'OR-5')), `both orders end the same: ${R.label(a, 'OR-5')} | ${R.label(b, 'OR-5')}`);
  silent(b, ok, 'edit then take');
});

check('N3 · No risks reads On track; Unknown stays its own line', (ok) => {
  ok(R.epicLine(scenario('planning')).risk.onTrack === true, 'Planning: On track');
  ok(R.epicLine(scenario('empty')).risk.onTrack === false, 'Empty: no plan, no On track');
  const s = scenario('delivery');
  ok(!R.epicLine(s).risk.onTrack, 'Delivery starts At risk');
  ev.rcRerunPasses(s);
  for (const r of R.risks(s)) ev.riskDoesntBlock(s, r.owner, r.id, 'known, tracked');
  const line = R.epicLine(s);
  ok(line.risk.onTrack && line.worst === 'Unknown' && line.unknown.count > 0, `onTrack ${line.risk.onTrack}, worst ${line.worst}`);
});

check('N-S2 · The person who edits terms is not asked Still OK on their own edit', (ok) => {
  const s = scenario('delivery');
  ev.editContract(s, 'You', 'OR-5', { doneWhen: CONTRACT_EDITS['OR-5'].doneWhen, usersAffected: true });
  ok(!has(s, 'You', 'stillok', 'OR-5'), `You ${kinds(s, 'You')}`);
  ok(has(s, 'Theo', 'stillok', 'OR-5') && has(s, 'Ines', 'stillok', 'OR-5'), 'Theo and Ines are asked');
  silent(s, ok, 'self edit');
});

check('N-S3 · A risk line names its owner with a verb', (ok) => {
  const s = scenario('delivery');
  ok(R.nextFor(s, 'rc1') === 'Lena decides', R.nextFor(s, 'rc1'));
});

// ---------------------------------------------------------------- build round 3 (Astra's verification, reproduced exactly)
check('R3-1 · A replacement names its unit; C3.1, U12 and OR-4 all follow it', (ok) => {
  // Astra's order: You decide U12, Theo suggests instead of Still OK, You accept, Theo gives Still OK.
  // Second pass: Theo confirms U12 first, then suggests. Both must end the same way.
  for (const confirmedFirst of [false, true]) {
    const at = confirmedFirst ? 'confirmed first' : 'Astra order';
    const s = scenario('delivery');
    const c31 = () => R.byId(s.criteria, 'C3.1');
    const u12 = () => R.byId(s.questions, 'U12');
    ev.decide(s, 'You', 'U12', 'action');
    if (confirmedFirst) {
      ev.stillOk(s, 'Theo', 'C3');
      ok(R.agreedLine(s, u12()) === 'Agreed: Each action once (You + Theo)', `${at}: ${R.agreedLine(s, u12())}`);
    }
    // a wording that drops the unit without naming a new one is refused, and the refusal names the units
    ok(ev.suggestChange(s, 'Theo', 'C3', { line: 'C3.1', kind: 'wording', text: 'Badge equals list total' }) === null, `${at}: unit-less wording refused`);
    ok(/“each row once” or “blocking actions only”/.test(R.suggestionPlan(s, { line: 'C3.1', kind: 'wording', text: 'Badge equals list total' }).refusal || ''), `${at}: refusal names the units`);
    const id = ev.suggestChange(s, 'Theo', 'C3', { line: 'C3.1', kind: 'wording', text: 'Badge equals list total, each row once' });
    const q = R.byId(s.questions, id);
    ok(q && /replaces U12's choice “each action once” with “each row once”, and the example becomes “a task with 3 open questions adds 1”/.test(q.text), `${at}: suggestion names the unit: ${q?.text}`);
    ok(q?.addressee === 'You', `${at}: You decide it`);
    ev.decide(s, 'You', id, 'accept');
    ok(c31().text === 'Badge equals list total, each row once' && c31().example === 'a task with 3 open questions adds 1', `${at}: text and example together: ${R.lineText(c31())}`);
    ok(!R.isSettled(s, u12()) && R.taskGate(s, R.taskOf(s, 'OR-4'))?.ref === 'C3', `${at}: until Theo confirms, U12 is pending and OR-4 waits on C3`);
    ok(!R.allActions(s).some((a) => a.ready && a.kind === 'agree-take' && a.target === 'OR-4'), `${at}: no Agree & take before Still OK`);
    ok(R.restsOn(s, 'OR-4')[0]?.text === 'U12 decided: Each row once · replaced Each action once via U13 · C3 waits for Still OK', `${at}: ${R.restsOn(s, 'OR-4')[0]?.text}`);
    ev.stillOk(s, 'Theo', 'C3');
    ok(R.agreedLine(s, u12()) === 'Agreed: Each row once (You + Theo) · replaced Each action once via U13', `${at}: U12 "${R.agreedLine(s, u12())}"`);
    ok(R.agreedLine(s, q) === 'Agreed: Each row once (You + Theo)', `${at}: U13 "${R.agreedLine(s, q)}"`);
    const rest = R.restsOn(s, 'OR-4')[0]?.text || '';
    ok(rest === 'Rests on U12 · Agreed: Each row once (You + Theo) · replaced Each action once via U13', `${at}: OR-4 cites ${rest}`);
    ok(R.allActions(s).some((a) => a.ready && a.kind === 'agree-take' && a.target === 'OR-4' && a.person === 'Theo'), `${at}: Theo can Agree & take OR-4`);
    ok(s.history.at(-1).why === R.agreedLine(s, u12()), `${at}: one agreed line in the receipt: ${s.history.at(-1).why}`);
    ok(R.editRefusal(s, 'criterion', 'C3.1', 'Badge equals list total, each action once') !== null, `${at}: the new unit is held too`);
    const dl = R.exportOutline(s).sections.find((x) => x.h === 'Decisions').lines.slice(-2);
    ok(/: Each action once · You · .* · replaced by D11$/.test(dl[0]) && /^D11 U12's unit replaced by U13: Each row once/.test(dl[1]), `${at}: export decisions ${dl.join(' / ')}`);
    silent(s, ok, `${at}: after replacement`);
  }
  // the explicit form: kind "unit" takes text and example from the unit itself
  const s = scenario('delivery');
  ev.decide(s, 'You', 'U12', 'action');
  ok(R.suggestionPlan(s, { line: 'C3.1', kind: 'unit' }).refusal === 'Choose the new unit first', 'unit kind needs a unit');
  const id = ev.suggestChange(s, 'Theo', 'C3', { line: 'C3.1', kind: 'unit', unit: 'blocking' });
  const opt = R.byId(s.questions, id)?.options[0];
  ok(opt?.apply?.text === 'Badge equals list total, blocking actions only' && opt?.apply?.example === 'a task with 3 open questions adds those that block work', `unit suggestion: ${JSON.stringify(opt?.apply)}`);
});

check('R3-6 · "Last agreed" is a snapshot of a version every signer signed', (ok) => {
  const s = scenario('delivery');
  const original = s.epic.direction.text;
  ev.editDirection(s, 'You', 'A teammate finds every item that needs them, on desktop and phone.');
  ev.editDirection(s, 'Theo', 'A teammate finds and acts on every item that needs them, on desktop and phone, first visit.');
  ok(eq(s.epic.direction.signed, { You: 2, Theo: 3 }), JSON.stringify(s.epic.direction.signed));
  const dir = R.exportOutline(s).sections.find((x) => x.h === 'Direction').lines;
  ok(dir[1] === `Last agreed v1: ${original}`, `direction: ${dir[1]}`);
  // Parts too: You edits C1 to v2, Theo edits it to v3 without confirming v2
  ev.editCriterion(s, 'You', 'C1.1', '15-action fixture → all 15 reachable, on desktop and phone');
  ev.editCriterion(s, 'Theo', 'C1.2', 'A plan approval is never hidden behind questions or tasks');
  const c1 = R.exportOutline(s).sections.find((x) => x.h === 'Parts').lines.find((l) => l.startsWith('C1 '));
  ok(/Changed v3 \(last agreed v1\)/.test(c1), c1);
  // once every signer signs the same version, that version is the snapshot
  ev.stillOk(s, 'You', 'direction');
  ev.stillOk(s, 'You', 'C1');
  ok(s.epic.direction.agreed.version === 3 && R.textOf(s, 'C1').agreed.version === 3, `snapshots ${s.epic.direction.agreed.version}, ${R.textOf(s, 'C1').agreed.version}`);
  ok(eq(R.exportOutline(s).sections.find((x) => x.h === 'Direction').lines, [s.epic.direction.text]), 'agreed direction reads plainly');
  silent(s, ok, 'after snapshots');
});

const passed = results.filter((r) => !r.errs.length).map((r) => r.name.split(' ')[0]);
console.log(`\n${passed.length}/${results.length} passed: ${passed.join(', ')}`);
process.exit(failed ? 1 : 0);
