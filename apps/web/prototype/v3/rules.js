// v3 prototype · rules.js
// Pure derivations of the store (docs/plan/v3-decisions.md §3, §4, §10).
// No DOM and no state: every function reads only the store object it is given.

export const uniq = (a) => [...new Set(a)];
export const byId = (list, id) => (list || []).find((x) => x.id === id);

// ---------------------------------------------------------------- time
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function minutes(at) {
  const m = /^(\d{1,2}) ([A-Z][a-z]{2})(?: (\d{1,2}):(\d{2}))?/.exec(at || '');
  if (!m) return 0;
  return ((MONTHS.indexOf(m[2]) * 31 + Number(m[1])) * 24 + Number(m[3] || 0)) * 60 + Number(m[4] || 0);
}
export const day = (at) => (at || '').split(' ').slice(0, 2).join(' ');
export const clock = (at) => (at || '').split(' ')[2] || '';
export const isFuture = (s, at) => minutes(at) > minutes(s.now);
/** Display rule: anything after now is "Planned · <date>". */
export const when = (s, at) => (isFuture(s, at) ? `Planned · ${day(at)}` : at);
export const ENV = { ci: 'CI', staging: 'staging', production: 'production' };

// ---------------------------------------------------------------- people
export const signers = (s) => uniq([s.epic.signers.product, s.epic.signers.engineering]);
export function roleOf(s, p) {
  if (p === s.epic.signers.product) return 'Product';
  if (p === s.epic.signers.engineering) return 'Engineering';
  return byId(s.people, p)?.side || '';
}
export const isPerson = (s, p) => s.people.some((x) => x.id === p);
/** "You decide" / "Theo decides" / "Theo, Kai give …" */
export function verb(persons, third, base) {
  const plural = persons.length > 1 || persons[0] === 'You';
  return `${persons.join(', ')} ${plural ? base : third}`;
}

// ---------------------------------------------------------------- plan text (direction + Parts)
export function texts(s) {
  return s.epic.direction ? [s.epic.direction, ...s.parts] : [...s.parts];
}
export const textOf = (s, id) => (id === 'direction' ? s.epic.direction : byId(s.parts, id));
export const isText = (s, id) => !!textOf(s, id);

/** Draft · Agreed · Changed, for the direction, a Part (and a contract, below). */
export function textState(s, t) {
  if (!t) return 'Draft';
  const sg = signers(s);
  if (sg.some((p) => t.signed[p] == null)) return 'Draft';
  return sg.every((p) => t.signed[p] === t.version) ? 'Agreed' : 'Changed';
}
export const partState = (s, id) => textState(s, textOf(s, id));
export function planState(s) {
  const ts = texts(s);
  if (!ts.length) return 'Empty';
  const st = ts.map((t) => textState(s, t));
  if (st.includes('Draft')) return 'Draft';
  if (st.includes('Changed')) return 'Changed';
  return 'Agreed';
}
export const criteriaOf = (s, partId) => s.criteria.filter((c) => c.part === partId);
export const lineText = (c) => (c.example ? `${c.text} · e.g. ${c.example}` : c.text);

// ---------------------------------------------------------------- questions
export const decisionOf = (s, q) => (q && q.decision ? byId(s.decisions, q.decision) : null);
/** The choice in force for a question: its own decision, or the later decision that replaced its unit (§4). */
export function currentDecision(s, q) {
  let d = decisionOf(s, q);
  const seen = new Set();
  while (d?.replacedBy && !seen.has(d.id)) { seen.add(d.id); d = byId(s.decisions, d.replacedBy) || d; }
  return d;
}
/** settles = Doesn't block, or decided and its Part Agreed at a version holding the choice in force. */
export function isSettled(s, q) {
  if (q.cls === 'doesnt') return true;
  const d = currentDecision(s, q);
  if (!d) return false;
  const t = textOf(s, d.part);
  return textState(s, t) === 'Agreed' && t.version >= d.partVersion;
}
export function questionState(s, q) {
  if (q.cls === 'doesnt') return { state: "Doesn't block", settled: true };
  if (q.decision) return { state: 'Decided', settled: isSettled(s, q) };
  return { state: 'Blocks', settled: false };
}
const blocksNaming = (s, id) => s.questions.filter((q) => q.cls !== 'doesnt' && q.blocks.includes(id));
export const undecidedNaming = (s, id) => blocksNaming(s, id).filter((q) => !q.decision);
export const unsettledNaming = (s, id) => blocksNaming(s, id).filter((q) => !isSettled(s, q));
export const optionOf = (q, optId) => (q.options || []).find((o) => o.id === optId);
/** " · replaced Each action once via U13" when a later decision replaced this question's choice. */
export function replacedNote(s, q) {
  const d0 = decisionOf(s, q);
  const d = currentDecision(s, q);
  return d0 && d && d !== d0 ? ` · replaced ${d0.chosen} via ${d.fromQuestion}` : '';
}
/** "Agreed: Each action once (You + Theo)" once a decided question has settled; a replacement shows the new choice. */
export function agreedLine(s, q) {
  const d = currentDecision(s, q);
  if (!d || q.cls === 'doesnt' || !isSettled(s, q)) return '';
  return `Agreed: ${d.chosen} (${signers(s).join(' + ')})${replacedNote(s, q)}`;
}
/** Agreed lines for newly settled questions, one per choice in force (a question and its replacement settle together). */
export function settledLines(s, qs) {
  const seen = new Set();
  return qs.filter((q) => q.decision).filter((q) => { const d = currentDecision(s, q); if (seen.has(d.id)) return false; seen.add(d.id); return true; }).map((q) => agreedLine(s, q)).filter(Boolean);
}
/** Open questions, one set for chat, Plan and Progress: blocking (undecided or unsettled) and deferred (Doesn't block). */
export function openQuestions(s) {
  return {
    blocking: s.questions.filter((q) => q.cls !== 'doesnt' && !isSettled(s, q)),
    deferred: s.questions.filter((q) => q.cls === 'doesnt'),
  };
}
/** Decided choices a criterion line holds (§4: later versions keep every decided choice; only another Decide replaces one). */
export const heldChoices = (s, lineId) => s.decisions.filter((d) => d.line === lineId && d.holds && !d.replacedBy);
/** Why an edit can't be saved, or null. Blank text, or a criterion edit that drops a decided choice. */
export function editRefusal(s, kind, id, text) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!t) return kind === 'contract' ? "Done when can't be blank" : 'Write something first';
  if (kind !== 'criterion') return null;
  const held = heldChoices(s, id).find((d) => !t.toLowerCase().includes(d.holds.toLowerCase()));
  if (!held) return null;
  return `${id} holds ${held.fromQuestion}'s choice “${held.holds}”; only another Decide replaces it: Suggest a change`;
}
/** The units a held line can switch to: the other options of the question that set its unit. */
export function unitChoices(s, lineId) {
  return heldChoices(s, lineId).filter((d) => d.unitOf).map((d) => {
    const q = byId(s.questions, d.unitOf);
    return { held: d, q, options: (q?.options || []).filter((o) => o.holds && o.apply && o.holds !== d.holds) };
  }).filter((x) => x.q && x.options.length);
}
/** What a suggestion would change, or why it can't be sent. A change that drops a held choice names its new unit,
 *  and the unit brings its own text and example, so both change together (§4: only another Decide replaces a choice). */
export function suggestionPlan(s, { line, kind, text, unit }) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (kind === 'example') return t ? { apply: { line, addExample: t } } : { refusal: 'Write the example first' };
  if (kind !== 'unit' && !t) return { refusal: 'Write the new wording first' };
  const dropped = kind === 'unit' ? heldChoices(s, line) : heldChoices(s, line).filter((d) => !t.toLowerCase().includes(d.holds.toLowerCase()));
  if (!dropped.length) return kind === 'unit' ? { refusal: `${line} holds no decided unit` } : { apply: { line, text: t } };
  const d = dropped[0];
  const uc = unitChoices(s, line).find((x) => x.held.id === d.id);
  const o = uc && (kind === 'unit' ? uc.options.find((x) => x.id === unit) : uc.options.find((x) => t.toLowerCase().includes(x.holds.toLowerCase())));
  if (!o) return { refusal: kind === 'unit' ? 'Choose the new unit first' : `${line} holds ${d.unitOf || d.fromQuestion}'s choice “${d.holds}”. Keep it in the wording, or name the new unit${uc ? `: ${uc.options.map((x) => `“${x.holds}”`).join(' or ')}` : ''}` };
  return { apply: { line, text: kind === 'unit' ? o.apply.text : t, example: o.apply.example }, holds: o.holds, unit: { q: uc.q.id, option: o.id, label: o.label }, replaces: d };
}

// ---------------------------------------------------------------- contracts
export const taskOf = (s, id) => byId(s.tasks, id);
export function requiredSigners(s, t) {
  const r = [s.epic.signers.engineering];
  if (t.usersAffected) r.push(s.epic.signers.product);
  return uniq(r);
}
export function contractSigners(s, t) {
  const r = requiredSigners(s, t);
  return t.owner ? uniq([...r, t.owner]) : r;
}
/** Draft before Take; Changed after Take until everyone has signed the new version. */
export function contractState(s, t) {
  const all = contractSigners(s, t);
  if (all.every((p) => t.contract.signed[p] === t.contract.version)) return 'Agreed';
  return t.owner ? 'Changed' : 'Draft';
}
export function agreedVersion(s, t) {
  return contractState(s, t) === 'Agreed' ? t.contract.version : t.contract.agreed ?? null;
}
export const awaitingStillOk = (s, t) => !!t && !!t.owner && contractState(s, t) === 'Changed';
export const contractTerms = (t) => `Done when: ${t.doneWhen.text} (${ENV[t.doneWhen.env]})${t.after.length ? ` · after ${t.after.join(', ')}` : ''} · users affected: ${t.usersAffected ? 'yes' : 'no'}`;

// ---------------------------------------------------------------- evidence
export const prsOf = (s, taskId) => s.evidence.filter((e) => e.kind === 'pr' && e.task === taskId);
/** Latest result for exactly this id + version + environment (array order is time order). */
export function latestResult(s, id, version, env) {
  let found = null;
  for (const e of s.evidence) {
    if (e.kind !== 'run' || e.env !== env) continue;
    if ((e.checks || []).some((c) => c.id === id && c.version === version)) found = e;
  }
  return found;
}
export function criterionState(s, c) {
  const r = latestResult(s, c.id, c.version, c.env);
  if (!r) return { state: 'Not measured', text: 'Not measured', result: null };
  const state = r.result === 'pass' ? 'Met' : 'Missed';
  return { state, text: `${state} · ${ENV[c.env]} ${day(r.at)} · v${c.version}`, result: r };
}
/** Earlier results stay in History: runs that checked an older version of this criterion. */
export function criterionHistory(s, c) {
  return s.evidence
    .filter((e) => e.kind === 'run' && (e.checks || []).some((k) => k.id === c.id && k.version !== c.version))
    .map((e) => {
      const v = e.checks.find((k) => k.id === c.id).version;
      return { version: v, text: `v${v} ${e.result === 'pass' ? 'Met' : 'Missed'} · ${ENV[e.env]} ${e.at}`, at: e.at };
    });
}
const prodDeploys = (s) => s.evidence.filter((e) => e.kind === 'deploy' && e.env === 'production' && !isFuture(s, e.at));
/** Which of a task's PRs are live in production. */
export function liveStatus(s, t) {
  const prs = prsOf(s, t.id).map((p) => p.ref);
  const deps = prodDeploys(s);
  if (!deps.length || !prs.length) return { live: false, text: '' };
  const live = new Set(deps.flatMap((d) => d.includes || []));
  const missing = prs.filter((p) => !live.has(p));
  return missing.length ? { live: false, text: `${missing.join(', ')} not live` } : { live: true, text: 'live' };
}

// ---------------------------------------------------------------- task chip
export function taskGate(s, t) {
  const q = unsettledNaming(s, t.id)[0];
  if (q) {
    const d = currentDecision(s, q);
    return d
      ? { kind: 'part', ref: d.part, because: `${d.part} waits for Still OK` }
      : { kind: 'question', ref: q.id, because: `${q.id} is open` };
  }
  if (!t.owner) {
    const ps = partState(s, t.part);
    if (ps !== 'Agreed') return { kind: 'part', ref: t.part, because: ps === 'Draft' ? `${t.part} is a draft` : `${t.part} changed` };
    const pred = t.after.map((id) => taskOf(s, id)).find((p) => awaitingStillOk(s, p));
    if (pred) return { kind: 'contract', ref: pred.id, because: `${pred.id}'s terms changed` };
    if (contractState(s, t) !== 'Agreed') return { kind: 'contract', ref: t.id, because: 'its terms are a draft' };
    return { kind: 'owner', ref: t.id, because: t.proposedOwner ? `${t.proposedOwner} hasn't taken it` : 'nobody owns it yet' };
  }
  const changed = t.after.map((id) => taskOf(s, id)).find((p) => awaitingStillOk(s, p));
  if (changed) return { kind: 'contract', ref: changed.id, because: `${changed.id}'s terms changed` };
  const un = t.after.map((id) => taskOf(s, id)).find((p) => taskState(s, p).state !== 'Done');
  if (un) return { kind: 'task', ref: un.id, because: `${un.id} isn't done` };
  return null;
}
/** One chip: Waiting · Ready · In progress · Done, with because. */
export function taskState(s, t) {
  if (t.owner) {
    const av = agreedVersion(s, t);
    const r = av != null ? latestResult(s, t.id, av, t.doneWhen.env) : null;
    if (r && r.result === 'pass') return { state: 'Done', because: 'check passed' };
  }
  const gate = taskGate(s, t);
  if (gate) return { state: 'Waiting', because: gate.because, gate };
  const prs = prsOf(s, t.id);
  const open = prs.find((p) => p.state === 'open');
  if (open) return { state: 'In progress', because: `${open.ref} is in review` };
  const merged = prs.find((p) => p.state === 'merged');
  if (merged) return { state: 'In progress', because: `${merged.ref} merged, check not run` };
  if (t.startedVersion) return { state: 'In progress', because: 'work started' };
  return { state: 'Ready', because: t.after.length ? 'its prerequisites are done' : 'nothing comes before it' };
}
export const ownerName = (t) => t.owner || t.proposedOwner || 'nobody';

/** Questions a task (or text) rests on, as one line each: agreed choice, decided-pending, or assumption. */
export function restsOn(s, id) {
  return s.questions.filter((q) => q.blocks.includes(id) && (q.decision || q.cls === 'doesnt')).map((q) => {
    if (q.cls === 'doesnt') return { q, kind: 'assumption', text: `Assumes: ${q.assumption || 'nothing stated'} · ${q.id} doesn't block (${q.owner}): ${q.note}` };
    const d = currentDecision(s, q);
    const al = agreedLine(s, q);
    if (al) return { q, kind: 'agreed', text: `Rests on ${q.id} · ${al}` };
    return { q, kind: 'pending', text: `${q.id} decided: ${d.chosen}${replacedNote(s, q)} · ${d.part} waits for Still OK` };
  });
}

// ---------------------------------------------------------------- risks (derived only)
export function risks(s) {
  const out = [];
  const ev = s.evidence;
  ev.forEach((e, i) => {
    if ((e.kind === 'run' || e.kind === 'deploy') && e.result === 'fail') {
      const passedLater = ev.slice(i + 1).some((x) => x.ref === e.ref && x.env === e.env && x.result === 'pass');
      if (!passedLater) out.push({ id: e.id, kind: 'failed', title: `${e.short || e.ref} failed ${e.env}`, short: `${e.short || e.ref} failed ${e.env}`, phone: `${e.short || e.ref} failed ${e.env}`, detail: e.detail || '', owner: e.owner || s.epic.owner, evidence: [e.id] });
    }
  });
  for (const e of ev) {
    if (e.kind !== 'deploy' || e.env !== 'production' || !(e.missing || []).length) continue;
    for (const pr of e.missing) {
      const shippedLater = prodDeploys(s).some((d) => (d.includes || []).includes(pr));
      if (shippedLater) continue;
      const p = ev.find((x) => x.kind === 'pr' && x.ref === pr);
      out.push({ id: `missing-${pr}`, kind: 'missing', title: `${pr} not in production`, short: `${pr} isn't in production`, phone: `${pr} not in prod`, detail: `${e.ref} went live ${clock(e.at)} without it`, owner: p?.owner || s.epic.owner, evidence: [e.id, p?.id].filter(Boolean) });
    }
  }
  for (const e of ev) {
    if (e.kind !== 'commit' || e.task || e.pr) continue;
    out.push({ id: e.ref, kind: 'commit', title: `${e.ref} unexplained ${e.what}`, short: `${e.ref} changed a label`, phone: `${e.ref} label`, detail: e.detail || '', owner: e.owner || s.epic.owner, unowned: !e.owner, evidence: [e.id] });
  }
  return out.filter((r) => !s.riskNotes.some((n) => n.risk === r.id));
}

// ---------------------------------------------------------------- the attention rule
/** Readiness of a contract action (Agree, Agree & take, Take). Returns a reason, or null when ready. */
export function contractGate(s, t) {
  const ps = partState(s, t.part);
  if (ps !== 'Agreed') return `${t.part} isn't agreed at its current version`;
  const q = unsettledNaming(s, t.id)[0];
  if (q) return q.decision ? `${q.id} is decided but ${currentDecision(s, q).part} waits for Still OK` : `${q.id} is open`;
  const pred = t.after.map((id) => taskOf(s, id)).find((p) => awaitingStillOk(s, p));
  if (pred) return `${pred.id}'s terms changed and wait for Still OK`;
  return null;
}

/** Every action, ready or not. `actions()` keeps only the ready ones. */
export function allActions(s) {
  const out = [];
  const sg = signers(s);
  const ts = texts(s);
  // Plan text never signed by p → Agree · one id per signer per plan revision
  if (ts.length) {
    for (const p of sg) {
      if (!ts.some((t) => t.signed[p] == null)) continue;
      const bl = ts.flatMap((t) => undecidedNaming(s, t.id));
      out.push({ id: `agree:plan:r${s.epic.planRev}:${p}`, kind: 'agree-plan', person: p, target: 'plan', ready: !bl.length, why: bl.length ? `${bl[0].id} is open` : null });
    }
  }
  // Direction or Part Changed → Still OK · each signer missing this version, except its editor
  for (const t of ts) {
    if (textState(s, t) === 'Draft') continue;
    for (const p of sg) {
      if (p === t.editedBy || t.signed[p] == null || t.signed[p] === t.version) continue;
      const bl = undecidedNaming(s, t.id);
      out.push({ id: `stillok:${t.id}:v${t.version}:${p}`, kind: 'stillok', person: p, target: t.id, on: 'text', ready: !bl.length, why: bl.length ? `Paused until ${bl[0].id} is decided` : null });
    }
  }
  // Question Blocks, undecided → Decide · addressee, else whoever raised it
  for (const q of s.questions) {
    if (q.cls === 'doesnt' || q.decision) continue;
    out.push({ id: `decide:${q.id}`, kind: 'decide', person: q.addressee || q.raisedBy, target: q.id, ready: true, why: null });
  }
  // Contracts
  for (const t of s.tasks) {
    const v = t.contract.version;
    if (!t.owner) {
      const gate = contractGate(s, t);
      const req = requiredSigners(s, t);
      if (contractState(s, t) === 'Draft') {
        for (const p of req) {
          if (t.contract.signed[p] === v) continue;
          const othersSigned = req.filter((x) => x !== p).every((x) => t.contract.signed[x] === v);
          const kind = p === t.proposedOwner && othersSigned ? 'agree-take' : 'agree';
          out.push({ id: `${kind}:${t.id}:v${v}:${p}`, kind, person: p, target: t.id, ready: !gate, why: gate });
        }
      } else if (t.proposedOwner) {
        out.push({ id: `take:${t.id}:${t.proposedOwner}`, kind: 'take', person: t.proposedOwner, target: t.id, ready: !gate, why: gate });
      }
      if (!t.proposedOwner) out.push({ id: `assign:${t.id}`, kind: 'assign', person: s.epic.owner, target: t.id, ready: true, why: null });
    } else if (contractState(s, t) === 'Changed') {
      // Contract Changed after Take → Still OK · Engineering (+ Product) + owner, one id per person
      const bl = undecidedNaming(s, t.id);
      for (const p of contractSigners(s, t)) {
        if (t.contract.signed[p] === v) continue;
        out.push({ id: `stillok:${t.id}:v${v}:${p}`, kind: 'stillok', person: p, target: t.id, on: 'contract', ready: !bl.length, why: bl.length ? `Paused until ${bl[0].id} is decided` : null });
      }
    }
  }
  // Risk, not marked Doesn't block → its owner, else the Epic owner
  for (const r of risks(s)) out.push({ id: `risk:${r.id}`, kind: 'risk', person: r.owner, target: r.id, ready: true, why: null });
  return out;
}
export const actions = (s) => allActions(s).filter((a) => a.ready);

// ---------------------------------------------------------------- blockedBy · waitingOn · label
export function nodeOf(s, id) {
  if (taskOf(s, id)) return { type: 'task', id };
  if (byId(s.questions, id)) return { type: 'question', id };
  if (isText(s, id)) return { type: 'part', id };
  return null;
}
const nodeKey = (n) => `${n.type}:${n.id}`;

/** x's first unmet gate: Blocks question (once decided, its Part) → Changed Part → predecessor
 *  awaiting Still OK → own contract → owner → unfinished predecessor. */
export function blockedBy(s, node) {
  if (!node) return null;
  switch (node.type) {
    case 'task': {
      const st = taskState(s, taskOf(s, node.id));
      if (!st.gate) return null;
      return { type: st.gate.kind, id: st.gate.ref };
    }
    case 'question': {
      const q = byId(s.questions, node.id);
      if (!q.decision || isSettled(s, q)) return null;
      return { type: 'part', id: currentDecision(s, q).part };
    }
    case 'part':
    case 'contract': {
      const q = undecidedNaming(s, node.id)[0];
      return q ? { type: 'question', id: q.id } : null;
    }
    default:
      return null;
  }
}

export function readyActionsOn(s, node, acts = actions(s)) {
  const A = acts.filter((a) => a.ready);
  switch (node.type) {
    case 'question':
      return A.filter((a) => a.kind === 'decide' && a.target === node.id);
    case 'part':
      return A.filter((a) => (a.kind === 'stillok' && a.target === node.id) || (a.kind === 'agree-plan' && partState(s, node.id) === 'Draft'));
    case 'contract':
      return A.filter((a) => (a.kind === 'agree' || a.kind === 'agree-take' || a.kind === 'stillok') && a.target === node.id);
    case 'owner':
      return A.filter((a) => (a.kind === 'take' || a.kind === 'assign') && a.target === node.id);
    default:
      return [];
  }
}

/** Follow blockedBy until an item has ready actions → their persons. */
export function waitingOn(s, id, acts = allActions(s)) {
  const start = typeof id === 'string' ? nodeOf(s, id) : id;
  const chain = [start];
  const seen = new Set([nodeKey(start)]);
  let cur = blockedBy(s, start);
  let last = start;
  while (cur && !seen.has(nodeKey(cur))) {
    seen.add(nodeKey(cur));
    chain.push(cur);
    last = cur;
    const ready = readyActionsOn(s, cur, acts);
    if (ready.length) return { persons: uniq(ready.map((a) => a.person)), actions: ready, node: cur, chain };
    cur = blockedBy(s, cur);
  }
  return { persons: [], actions: [], node: null, end: last, chain };
}

export function phrase(s, a) {
  switch (a.kind) {
    case 'decide': return `decide ${a.target}`;
    case 'stillok': return a.target === 'direction' ? 'Still OK on the direction' : `Still OK on ${a.target}`;
    case 'agree-plan': return 'agree the plan';
    case 'agree': return `agree ${a.target}`;
    case 'agree-take': return `agree & take ${a.target}`;
    case 'take': return `take ${a.target}`;
    case 'assign': return `assign ${a.target}`;
    case 'risk': return `decide on ${byId(risks(s), a.target)?.title || a.target}`;
    default: return a.kind;
  }
}

/** "Waiting on <persons> · <action>", else the end of the chain: "OR-1 · Theo · Ready". */
export function label(s, id, acts = allActions(s)) {
  const w = waitingOn(s, id, acts);
  if (w.persons.length) return `Waiting on ${w.persons.join(', ')} · ${uniq(w.actions.map((a) => phrase(s, a))).join(' or ')}`;
  const end = w.end && w.end.type === 'task' ? taskOf(s, w.end.id) : null;
  if (end) return `${end.id} · ${ownerName(end)} · ${taskState(s, end).state}`;
  return '';
}

/** Tasks freed by an action: every unfinished task whose chain stops at it. Nearest first. */
export function frees(s, a, acts = allActions(s)) {
  const out = [];
  for (const t of s.tasks) {
    if (taskState(s, t).state === 'Done') continue;
    const w = waitingOn(s, t.id, acts);
    if (w.actions.some((x) => x.id === a.id)) out.push({ id: t.id, depth: w.chain.length });
  }
  return out.sort((x, y) => x.depth - y.depth).map((x) => x.id);
}

/** needsYou(p) = distinct ids of ready actions for p · no cap · badge = its size. Ordered by tasks freed. */
export function needsYou(s, p, acts = allActions(s)) {
  const seen = new Set();
  const mine = acts.filter((a) => a.ready && a.person === p && !seen.has(a.id) && seen.add(a.id));
  const withFrees = mine.map((a, i) => ({ a, i, f: frees(s, a, acts) }));
  withFrees.sort((x, y) => y.f.length - x.f.length || x.i - y.i);
  return withFrees.map((x) => ({ ...x.a, frees: x.f }));
}
export const count = (s, p) => needsYou(s, p).length;

/** Who acts next on a target, phrased for a receipt or a catch-up line. */
export function nextFor(s, targetId, acts = allActions(s), viewer) {
  const r = byId(risks(s), targetId);
  if (r) return verb([r.owner], 'decides', 'decide');
  const node = nodeOf(s, targetId);
  if (!node) return '';
  let ready = readyActionsOn(s, node, acts);
  if (!ready.length && node.type === 'task') {
    const own = acts.filter((a) => a.ready && a.target === targetId);
    ready = own.length ? own : waitingOn(s, targetId, acts).actions;
  }
  if (!ready.length && node.type !== 'task') ready = waitingOn(s, targetId, acts).actions;
  if (!ready.length) {
    if (node.type === 'task' && taskState(s, taskOf(s, targetId)).state === 'Done') return 'done';
    return '';
  }
  return phraseNext(s, ready, viewer);
}
export function phraseNext(s, ready, viewer) {
  const persons = uniq(ready.map((a) => a.person));
  const a = ready[0];
  const what = {
    decide: ['decides', 'decide'],
    stillok: ['gives Still OK', 'give Still OK'],
    'agree-plan': ['agrees', 'agree'],
    agree: [`agrees ${a.target}`, `agree ${a.target}`],
    'agree-take': [`can agree & take ${a.target}`, `can agree & take ${a.target}`],
    take: [`takes ${a.target}`, `take ${a.target}`],
    assign: [`assigns ${a.target}`, `assign ${a.target}`],
    risk: ['decides', 'decide'],
  }[a.kind] || [a.kind, a.kind];
  if (viewer && persons.length === 1 && persons[0] === viewer) return `next for you: ${phrase(s, a)}`;
  return verb(persons, what[0], what[1]);
}

/** A whole sentence per group of actions: "Theo gives Still OK on C3", "Theo, Kai give Still OK on OR-2". */
export function sentence(s, acts) {
  const groups = new Map();
  for (const a of acts) {
    const k = `${a.kind}|${a.target}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(a);
  }
  return [...groups.values()].map((g) => {
    const a = g[0];
    const persons = uniq(g.map((x) => x.person));
    const obj = a.target === 'direction' ? 'the direction' : taskOf(s, a.target) && a.kind === 'stillok' ? `${a.target}'s terms` : a.target;
    const v = {
      decide: ['decides', 'decide', obj],
      stillok: ['gives Still OK on', 'give Still OK on', obj],
      'agree-plan': ['agrees', 'agree', 'the plan'],
      agree: ['agrees', 'agree', `${a.target}'s terms`],
      'agree-take': ['can agree & take', 'can agree & take', a.target],
      take: ['can take', 'can take', a.target],
      assign: ['assigns', 'assign', a.target],
      risk: ['decides on', 'decide on', byId(risks(s), a.target)?.title || a.target],
    }[a.kind];
    return `${verb(persons, v[0], v[1])} ${v[2]}`;
  }).join(', and ');
}

/** Who agreeing the plan waits on, from ready actions only: the signers who can agree now,
 *  else whoever can decide the question that pauses agreeing (with a link target). */
export function planWaiting(s, acts = allActions(s)) {
  const all = acts.filter((a) => a.kind === 'agree-plan');
  const ready = all.filter((a) => a.ready);
  if (ready.length) {
    const persons = uniq(ready.map((a) => a.person));
    return { persons, text: `Waiting on ${persons.join(', ')} · agree the plan`, target: null };
  }
  const q = all.length ? texts(s).flatMap((t) => undecidedNaming(s, t.id))[0] : null;
  if (!q) return { persons: [], text: '', target: null };
  const persons = uniq(acts.filter((a) => a.ready && a.kind === 'decide' && a.target === q.id).map((a) => a.person));
  return { persons, text: `Waiting on ${persons.join(', ')} · decide ${q.id}`, target: q.id };
}

const nextPhrase = (s, ready, viewer) => { const nx = phraseNext(s, ready, viewer); return nx.startsWith('next for you') ? nx : `${nx} next`; };
/** A receipt: the facts stored when the action happened, then who acts next, derived now.
 *  r = { done, kind, target, seq, nextIds, watch }. */
export function receiptText(s, r, viewer, acts = allActions(s)) {
  const out = [r.done];
  const t = taskOf(s, r.target);
  if ((r.kind === 'take' || r.kind === 'agree-take') && t) out.push(`${t.id} is yours · ${taskState(s, t).state}`);
  else {
    const watch = r.watch || [];
    const still = acts.filter((a) => a.ready && (r.nextIds || []).includes(a.id));
    const later = s.history.filter((h) => h.seq > r.seq && h.by !== viewer && watch.some((w) => [h.target, h.part, h.question, h.nextTarget].includes(w)));
    if (still.length) out.push(nextPhrase(s, still, viewer));
    else if (later.length) {
      out.push(`then ${later.at(-1).text}`);
      const live = acts.filter((a) => a.ready && watch.includes(a.target));
      if (live.length) out.push(nextPhrase(s, live, viewer));
    } else out.push('nothing else waits on this');
  }
  if (!s.online) out.push('Saved here · syncs when online');
  return out.join(' · ');
}

// ---------------------------------------------------------------- not counted
export function yourWork(s, p) {
  const order = { Ready: 0, 'In progress': 1, Waiting: 2 };
  return s.tasks
    .filter((t) => t.owner === p)
    .map((t) => ({ t, st: taskState(s, t) }))
    .filter((x) => x.st.state !== 'Done')
    .sort((a, b) => order[a.st.state] - order[b.st.state]);
}

const inAudience = (h, p) => h.audience === 'all' || (h.audience || []).includes(p);
/** One line per change to what you signed, own or raised: what, why, who acts next. Reverts fold away. */
export function sinceLastLooked(s, p) {
  const base = s.lastSeen[p] || { at: '', seq: 0 };
  const acts = allActions(s);
  const entries = s.history.filter((h) => h.seq > base.seq && h.by !== p && !h.quiet && inAudience(h, p));
  const folded = entries.filter((h) => h.folded);
  const lines = entries
    .filter((h) => !h.folded)
    .map((h) => {
      let next;
      if (h.wordingOnly && !h.reopened) next = 'nothing needed · Reopen if it matters';
      else next = nextFor(s, h.risk || h.nextTarget || h.target, acts, p) || 'nothing needed';
      const canReopen = !!(h.wordingOnly && !h.reopened && textOf(s, h.part || h.target)?.signed[p] != null);
      return { ...h, next, canReopen };
    });
  return { since: base.at, lines, folded };
}

// ---------------------------------------------------------------- Epic line
export function epicLine(s) {
  const tasks = s.tasks.map((t) => ({ t, st: taskState(s, t) }));
  const done = tasks.filter((x) => x.st.state === 'Done');
  const live = done.filter((x) => liveStatus(s, x.t).live).length;
  const cs = s.criteria.map((c) => criterionState(s, c).state);
  const met = cs.filter((x) => x === 'Met').length;
  const unmeasured = s.criteria.filter((c, i) => cs[i] === 'Not measured').map((c) => c.id);
  const notMeasured = unmeasured.length;
  const doneText = s.tasks.length
    ? `${done.length} of ${s.tasks.length} tasks${live ? ` (${live} live)` : ''} · ${met} of ${s.criteria.length} criteria met`
    : `No tasks yet · ${met} of ${s.criteria.length} criteria met`;
  const oq = openQuestions(s);
  const openQ = s.questions.filter((q) => oq.blocking.includes(q) || oq.deferred.includes(q));
  const unknownItems = [];
  if (!texts(s).length) unknownItems.push({ text: 'no plan yet' });
  for (const q of openQ) unknownItems.push({ text: q.id, id: q.id, n: 1, deferred: q.cls === 'doesnt' });
  if (notMeasured) unknownItems.push({ text: `${notMeasured} ${notMeasured === 1 ? 'criterion' : 'criteria'} not measured`, ids: unmeasured, n: notMeasured });
  if (texts(s).length) unknownItems.push({ text: 'outcome: no usability run yet', n: 1 });
  const unknownCount = texts(s).length ? openQ.length + notMeasured + 1 : 1;
  const rs = risks(s);
  const worst = rs.length ? 'At risk' : unknownCount ? 'Unknown' : 'On track';
  return {
    done: { count: done.length, total: s.tasks.length, live, met, criteria: s.criteria.length, text: doneText, short: s.tasks.length ? `${done.length}/${s.tasks.length}` : '0' },
    unknown: { count: unknownCount, items: unknownItems, text: unknownItems.map((x) => x.text).join(' · ') },
    // On track only says nothing is at risk; Unknown stays its own line (contracts-and-health §4).
    risk: { count: rs.length, items: rs, text: rs.map((r) => `${r.title} · ${r.owner}`).join(' · '), onTrack: texts(s).length > 0 && !rs.length },
    worst,
    worstCount: worst === 'At risk' ? rs.length : worst === 'Unknown' ? unknownCount : 0,
  };
}

export function liveNow(s) {
  const deps = prodDeploys(s);
  const main = deps.filter((d) => !d.hotfix).at(-1);
  if (!main) return `${s.baseline} · baseline`;
  const hot = deps.filter((d) => d.hotfix && minutes(d.at) >= minutes(main.at)).map((d) => `+ hotfix ${d.includes.join(', ')}`);
  const missing = (main.missing || []).filter((pr) => !deps.some((d) => (d.includes || []).includes(pr)));
  return `${main.ref} since ${main.at}${hot.length ? ' ' + hot.join(' ') : ''}${missing.length ? `, without ${missing.join(', ')}` : ''}`;
}
export function nextRelease(s) {
  const r = s.release;
  if (!r) return '';
  const rc = s.evidence.filter((e) => e.ref === r.rc && e.env === 'staging').at(-1);
  const cond = rc && rc.result === 'pass' ? `rc passed staging ${clock(rc.at)}` : 'only if the rc passes';
  return `${r.ref} · ${when(s, r.at)}, ${cond}`;
}

// ---------------------------------------------------------------- diffs
/** Word diff (LCS over words and spaces). */
export function wordDiff(a, b) {
  const A = (a || '').match(/\s+|[^\s]+/g) || [];
  const B = (b || '').match(/\s+|[^\s]+/g) || [];
  const n = A.length, m = B.length;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  const push = (op, text) => (out.length && out.at(-1).op === op ? (out.at(-1).text += text) : out.push({ op, text }));
  while (i < n && j < m) {
    if (A[i] === B[j]) { push('=', A[i]); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) push('-', A[i++]);
    else push('+', B[j++]);
  }
  while (i < n) push('-', A[i++]);
  while (j < m) push('+', B[j++]);
  return out;
}

/** What changed in a text since the version p signed (one sentence per line). */
export function changesSince(s, targetId, p) {
  const t = textOf(s, targetId);
  if (!t) return { lines: [], why: [] };
  const signedV = t.signed[p] ?? 0;
  const hs = s.history.filter((h) => (h.part === targetId || h.target === targetId) && h.version > signedV && !h.wordingOnly);
  const lines = [];
  const seen = new Set();
  for (const h of hs) {
    if (h.before == null || seen.has(h.line)) continue;
    seen.add(h.line);
    const now = h.line === 'direction' ? t.text : lineText(byId(s.criteria, h.line) || { text: h.after });
    if (now !== h.before) lines.push({ line: h.line, before: h.before, after: now });
  }
  return { lines, why: hs.filter((h) => h.why).map((h) => h.why), signedVersion: signedV };
}
export function contractChangesSince(s, t, p) {
  const v = t.contract.signed[p] ?? 0;
  const hs = s.history.filter((h) => h.target === t.id && h.kind === 'edit-contract' && h.version > v);
  if (!hs.length) return null;
  return { before: hs[0].before, after: contractTerms(t), by: hs.at(-1).by };
}

// ---------------------------------------------------------------- export
/** "Last agreed" is the snapshot the store saves when every signer has signed the same version (t.agreed), never a guess from signatures. */
function directionLines(s) {
  const d = s.epic.direction;
  if (!d) return ['No plan yet'];
  const st = textState(s, d);
  if (st === 'Draft') return [`Draft, not agreed yet: ${d.text}`];
  if (st === 'Agreed') return [d.text];
  return [`Changed v${d.version}, not agreed yet: ${d.text}`, d.agreed ? `Last agreed v${d.agreed.version}: ${d.agreed.text}` : 'Never agreed by every signer'];
}
const versionLine = (s, t) => {
  const st = textState(s, t);
  return st === 'Changed' ? `Changed v${t.version} (${t.agreed ? `last agreed v${t.agreed.version}` : 'never agreed by every signer'})` : `${st} v${t.version}`;
};
export function exportOutline(s) {
  const line = epicLine(s);
  const agreed = s.epic.agreedAt ? `Plan agreed ${day(s.epic.agreedAt)}` : 'Plan not agreed yet';
  const pending = planState(s) === 'Changed' ? ' · changed since, waiting on Still OK' : '';
  return {
    title: `${s.epic.title} · status`,
    stamp: `Generated ${s.now} · ${agreed}${pending}`,
    sections: [
      { h: 'Direction', lines: directionLines(s) },
      { h: 'Epic line', lines: [`Done: ${line.done.text}`, `Unknown: ${line.unknown.text}`, `At risk: ${line.risk.text || 'nothing'}`] },
      { h: 'Parts', lines: s.parts.map((p) => { const cs = criteriaOf(s, p.id); const met = cs.filter((c) => criterionState(s, c).state === 'Met').length; return `${p.id} ${p.title} · ${versionLine(s, p)} · ${met} of ${cs.length} criteria met`; }) },
      { h: 'Tasks', lines: s.tasks.map((t) => { const st = taskState(s, t); return `${t.id} ${t.title} · ${ownerName(t)} · ${st.state} · because ${st.because}`; }) },
      { h: 'Decisions', lines: s.decisions.map((d) => `${d.id} ${d.title || d.chosen} · ${d.by} · ${d.at}${d.replacedBy ? ` · replaced by ${d.replacedBy}` : ''}`) },
      { h: 'Release', lines: [`Live now: ${liveNow(s)}`, nextRelease(s) ? `Next: ${nextRelease(s)}` : ''].filter(Boolean) },
    ],
  };
}

// ---------------------------------------------------------------- scripted chat
export function chatReply(s, about, text, viewer) {
  const t = taskOf(s, about);
  if (t) {
    const st = taskState(s, t);
    const l = label(s, t.id);
    return `${t.id} is ${st.state} because ${st.because}. ${l ? l + '. ' : ''}I can explain and draft, but agreeing and deciding stay with people.`;
  }
  const q = byId(s.questions, about);
  if (q) {
    const src = q.recommendedBy ? byId(s.sources, q.recommendedBy.source) : null;
    const rec = optionOf(q, q.recommended);
    const facts = src ? `From the finding: ${src.facts} ` : '';
    return `${facts}${rec ? `Recommended: ${rec.label}. ` : ''}${src?.unverified ? `Not verified: ${src.unverified} ` : ''}${q.decision ? `Decided: ${currentDecision(s, q).chosen}${replacedNote(s, q)}.` : `Deciding is for ${q.addressee || q.raisedBy}.`}`;
  }
  const r = byId(risks(s), about);
  if (r) return `${r.title}. ${r.detail} ${r.owner} owns it: fix it, and it clears when the facts change, or mark it Doesn't block with a note.`;
  if (about === 'plan' || isText(s, about)) {
    const ps = planState(s);
    if (ps === 'Empty') return 'There is no plan yet. Ask me to draft one from the notes, and You and Theo agree it.';
    const { blocking, deferred } = openQuestions(s);
    const out = [`The plan is ${ps}.`];
    out.push(blocking.length ? `Still open: ${blocking.map((q) => `${q.id} (blocks ${q.blocks.join(', ')})`).join(', ')}.` : 'Nothing blocks.');
    if (deferred.length) out.push(`Deferred, still Unknown: ${deferred.map((q) => `${q.id} (${q.owner}: ${q.note})`).join(', ')}.`);
    out.push(ps === 'Draft' ? 'Tasks come after both signers agree.' : `Ask me to add a task with "Add a task for ${s.parts[0]?.id || 'C1'}: …".`);
    return out.join(' ');
  }
  return 'I can explain what is open and draft on request. Agreeing and deciding stay with people.';
}

// ---------------------------------------------------------------- dev assertion
/** Fails if anyone named in "Waiting on X" lacks that action, or a chain names nobody. */
export function devAssert(s) {
  const errs = [];
  const acts = allActions(s);
  for (const t of s.tasks) {
    const w = waitingOn(s, t.id, acts);
    for (const p of w.persons) if (!w.actions.some((a) => a.person === p && a.ready)) errs.push(`${t.id}: ${p} is named but has no ready action`);
    if (!w.persons.length) {
      const end = w.end && w.end.type === 'task' ? taskOf(s, w.end.id) : null;
      if (!end || taskState(s, end).state === 'Waiting') errs.push(`${t.id}: nobody can move it`);
    }
  }
  for (const a of acts) if (!isPerson(s, a.person)) errs.push(`${a.id}: names ${a.person}, who is not a person`);
  return errs;
}
