// Node verification script for v4-neon prototype (no browser / no sandbox escape needed)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PEOPLE,
  createScenario,
  deriveClarity,
  derivePathGraph,
  getBadgePreviewModel,
  getEffectiveCriterion,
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
import { renderApp, DEMO_SCRIPTS } from './app.js';

const dir = path.dirname(new URL(import.meta.url).pathname);

function assertCleanHtml(html, label) {
  assert.ok(html.length > 500, `${label}: rendered HTML too short`);
  assert.ok(!html.includes('undefined'), `${label}: contains literal "undefined"`);
  assert.ok(!html.includes('NaN'), `${label}: contains literal "NaN"`);
  // Check duplicate DOM id attributes (excluding data-id)
  const ids = [...html.matchAll(/(?<![a-zA-Z0-9_-])id="([^"]+)"/g)].map((m) => m[1]);
  const seen = new Set();
  for (const id of ids) {
    assert.ok(!seen.has(id), `${label}: duplicate DOM id "${id}"`);
    seen.add(id);
  }
}

// 1. Sweep all 3 scenarios x 5 viewers x 4 steps
let renderCount = 0;
for (const scen of ['empty', 'planning', 'clear']) {
  for (const person of PEOPLE) {
    for (const step of ['gather', 'understand', 'shape', 'agree']) {
      const s = createScenario(scen);
      s.viewer = person.id;
      s.step = step;
      const html = renderApp(s, { gatherFilter: 'all', kbQuery: '', gapMode: {} });
      assertCleanHtml(html, `${scen}/${person.id}/${step}`);
      renderCount += 1;
    }
  }
}

// 2. Verify single-record truth: resolving U12 updates Understand, Shape, Agree, and Gather simultaneously
{
  const s = createScenario('planning');
  assert.equal(getBadgePreviewModel(s).countLabel, '?');
  assert.equal(deriveClarity(s).readyForLinear, false);

  resolveQuestion(s, 'U12', 'row', 'You');
  assert.equal(getBadgePreviewModel(s).countLabel, '2', 'Understand live schematic should show 2 for Each grouped row once');
  const c31 = getEffectiveCriterion(s, s.criteria.find((c) => c.id === 'C3.1'));
  assert.ok(c31.text.includes('grouped row once'), 'C3.1 text should reflect decided U12 unit');
  assert.ok(s.decisions.some((d) => d.fromQuestion === 'U12'), 'Resolving U12 records a decision in Shape');
  assert.equal(s.sources.find((x) => x.id === 'finding').verified, true, 'Agent finding becomes verified once U12 unit is answered');

  // Reopen U12 reverts cleanly
  reopenQuestion(s, 'U12', 'You');
  assert.equal(getBadgePreviewModel(s).countLabel, '?');
  assert.ok(!s.decisions.some((d) => d.fromQuestion === 'U12'));
}

// 3. Verify Assume with owner and Defer out of scope paths
{
  const s = createScenario('planning');
  assert.equal(assumeQuestion(s, 'U12', 'Theo', 'Assume each action once for staging', 'Before release', 'You'), true);
  assert.equal(s.questions.find((q) => q.id === 'U12').status, 'assumed');
  assert.equal(deferQuestion(s, 'U14', 'Handle draft guard in next iteration', 'Ines'), true);
  assert.ok(s.scope.later.some((x) => x.id === 'sc-def-u14'), 'Deferring U14 moves it to Later in Scope fence');
  assert.equal(deriveClarity(s).readyForLinear, true, 'Once all blocking gaps are assumed/deferred and areas checked, Epic is clear');
}

// 4. Verify Material Change Demo (scoped revalidation: ONLY C2 changes; QA untouched)
{
  const s = createScenario('planning');
  resolveQuestion(s, 'U12', 'action', 'You');
  resolveQuestion(s, 'U14', 'sheet', 'Ines');
  assert.equal(deriveClarity(s).readyForLinear, true);

  triggerMaterialChangeDemo(s);
  const clarity = deriveClarity(s);
  assert.equal(clarity.readyForLinear, false);
  const byArea = Object.fromEntries(clarity.areaStatuses.map((a) => [a.area, a.status]));
  assert.equal(byArea.Product, 'clear', 'Editor area (Product/You) moves along automatically');
  assert.equal(byArea.Design, 'changed', 'Design covers C2 and must re-check');
  assert.equal(byArea.Engineering, 'changed', 'Engineering covers C2 and must re-check');
  assert.equal(byArea.QA, 'clear', 'QA covers C1/C3 only and must NOT be bothered by C2 change');

  confirmAreaClarity(s, 'Design', 'Ines', 'Side sheet focus restoration verified');
  confirmAreaClarity(s, 'Engineering', 'Theo', 'Focus return hook is trivial');
  assert.equal(deriveClarity(s).readyForLinear, true, 'Scoped confirmations restore Clear state');
}

// 5. Verify Gather flows: search existing knowledge, scratchpad, promote, empty -> draft
{
  const s = createScenario('empty');
  assert.equal(deriveClarity(s).hasShape, false);
  const pulled = pullExistingKnowledge(s, 'kb-300', 'You');
  assert.ok(pulled, 'Should pull prior #300/#310 knowledge into Gather');
  const note = addScratchNote(s, 'Check whether archived boards count', 'Kai');
  assert.ok(note);
  const promotedSrc = promoteScratchNote(s, note.id, 'source', 'Kai');
  assert.ok(promotedSrc && promotedSrc.verified === false);
  toggleSourceVerify(s, promotedSrc.id, 'Theo');
  assert.equal(promotedSrc.verified, true);

  assert.equal(draftFromGather(s, 'You'), true);
  assert.equal(deriveClarity(s).hasShape, true);
  assert.equal(derivePathGraph(s).nodes.length > 10, true);
}

// 6. Verify Demo scripts, depth dial, scope move, assumption challenge, raise gap, Linear export
{
  for (const demoId of Object.keys(DEMO_SCRIPTS)) {
    const s = createScenario('planning');
    const script = DEMO_SCRIPTS[demoId];
    script.beats.forEach((beat, idx) => {
      s.demo = { id: demoId, beat: idx };
      beat.apply(s);
      const html = renderApp(s, { gatherFilter: 'all', kbQuery: '', gapMode: {} });
      assertCleanHtml(html, `demo:${demoId}:${idx}`);
    });
  }

  const s = createScenario('planning');
  setDepth(s, 'low', 'You');
  assert.equal(s.epic.depth, 'low');
  assert.equal(moveScopeItem(s, 'sc-in-4', 'in', 'out', 'Not needed yet', 'You'), true);
  assert.ok(promoteAssumptionToGap(s, 'A1', 'Kai'));
  assert.ok(raiseNewGap(s, { title: 'What about archived epics?', pillar: 'C3', area: 'Product', addressedTo: 'You', by: 'Lena' }));
  assert.equal(editCriterionText(s, 'C1.1', '15-action fixture makes all 15 actions reachable in CI', 'Lena'), true);
  const exportTxt = deriveLinearContractText(s);
  assert.ok(exportTxt.includes('# Plan Contract:'));
}

// 7. Check word count of DESIGN.md and zero em dashes across all delivered UI/doc files
{
  const designMd = fs.readFileSync(path.join(dir, 'DESIGN.md'), 'utf8');
  const words = designMd.trim().split(/\s+/).length;
  assert.ok(words <= 1250, `DESIGN.md word count too high: ${words}`);
  for (const fname of ['DESIGN.md', 'index.html', 'store.js', 'views-gather.js', 'views-understand.js', 'views-shape.js', 'views-agree.js', 'app.js']) {
    const content = fs.readFileSync(path.join(dir, fname), 'utf8');
    assert.ok(!content.includes('—'), `${fname} contains an em dash`);
  }
  console.log(`PASS: ${renderCount} full state/step/viewer renders, all single-record & demo invariants verified, DESIGN.md = ${words} words.`);
}
