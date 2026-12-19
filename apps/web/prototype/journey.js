const $ = (s) => document.querySelector(s),
  modal = $("dialog");
const btn = (l, a, c = "btn") =>
  `<button class="${c}" onclick="${a}">${l}</button>`;
const esc = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
const source = (id) => `captures/${id}.png`;
const img = (id, label = id) => `<img src="${source(id)}" alt="${label}">`;
let decision = "",
  confirmed = false,
  analysisOpen = false,
  stack = [],
  feature = -1;
const screens = {
  inbox: "Open inbox",
  old: "Open workspace",
  home: "Find request",
  mail: "Review request",
  review: "Approve request",
  settings: "Open settings",
  prefs: "Choose alerts",
  saved: "Confirm save",
};
const journeys = [
  [
    ["inbox", "old", "home", "review"],
    ["inbox", "mail", "review"],
  ],
  [
    ["settings", "prefs"],
    ["settings", "prefs", "saved"],
  ],
];
const data = () => [
  [
    "Product brief",
    "Reach a request in one click",
    "Reviewers lose track of the request after opening the workspace. Keep web alerts intact and send one email per assigned reviewer.",
    [1, 7, 8],
  ],
  [
    "Decision 04",
    "Link straight to the request",
    "Product and Engineering agreed to open the matching request after checking access. The original agreement did not specify what happens after expiry.",
    [0, 2, 7],
  ],
  [
    "NC-42 · Done",
    "Check access before opening",
    "Rafi · A signed-in reviewer must land on the matching request. Users without access must see no private details.",
    [1, 3],
  ],
  [
    "PR #248",
    "Change the email destination",
    "Merged Dec 18. The button label and destination changed together. Included in production v1.8.0.",
    [2, 4, 5],
  ],
  [
    "Production · Dec 18",
    "Release v1.8.0",
    "Two changes reached production. The direct link and the preference confirmation shipped together. Reviewer completion has not been measured.",
    [3, 5, 9, 10],
  ],
  [
    "E2E · Approval",
    "Skip the workspace",
    "The email now opens the request directly. Compare the button and the missing workspace step.",
    [3, 4, 1],
  ],
  [
    "NC-44 · " + (confirmed ? "Ready" : decision ? "Review" : "Blocked"),
    "Handle expired links",
    decision
      ? "Proposed behavior — " + decision
      : "Rafi needs a destination for expired links. Recording the failure alone does not resolve the user experience.",
    [7, 11],
  ],
  [
    "Product · " + (confirmed ? "Agreed" : decision ? "Proposed" : "Open"),
    "Where do expired links go?",
    decision ||
      "Product wants reviewers to continue quickly. Engineering needs a safe route that reveals no expired request details.",
    [1, 6],
  ],
  [
    "NC-43 · Done",
    "Respect email preferences",
    "Sam · Suppress mail for opted-out users. Keep existing web alerts unchanged. Show confirmation after saving.",
    [0, 9, 12],
  ],
  [
    "PR #246",
    "Confirm preference changes",
    "Merged Dec 17 and deployed Dec 18 in v1.8.0. Adds a saved state after choosing alerts.",
    [8, 4, 10],
  ],
  [
    "E2E · Preferences",
    "Show a saved state",
    "A confirmation step now follows the preference form.",
    [8, 9, 4],
  ],
  [
    "PR #251 · Merged",
    "Log expired link failures",
    "Merged Dec 19. No production deployment is recorded. This covers logging only. The destination remains separate.",
    [6],
  ],
  [
    "PR #245 · Deployed",
    "Suppress opted-out messages",
    "Merged and deployed Dec 11 with v1.7.0. This was the first of two PRs for NC-43.",
    [8, 13],
  ],
  [
    "Production · Dec 11",
    "Release v1.7.0",
    "Approval emails opened the workspace. The first preferences change shipped with this release.",
    [12, 5, 10],
  ],
];
const jump = (i, label, cls = "link") =>
  btn(label || data()[i][1], "openItem(" + i + ")", cls);
const links = (ids) =>
  ids
    .map((i) =>
      jump(i, "<small>" + data()[i][0] + "</small>" + data()[i][1], "list"),
    )
    .join("");
function panel(fn, html) {
  stack.push(fn);
  $("#back").hidden = stack.length < 2;
  $(".body").innerHTML = html;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.onclose = () => {
  if (!modal.open) stack = [];
};
function previous() {
  stack.pop();
  stack.pop()();
}
function openItem(i) {
  if (i === 5 || i === 10) return route(3, i === 5 ? 0 : 1);
  const [kind, title, desc, related] = data()[i];
  panel(
    () => openItem(i),
    heading(kind, title, desc) +
      (i === 7 ? decisionForm() : "") +
      links(related),
  );
}
function decisionForm() {
  return `<div class=row>${btn("Investigate with BB", "investigate()")}${decision && !confirmed ? btn("Confirm as Engineering", "confirmChoice()", "solid") : ""}</div>
${analysisOpen ? "<figure><small>Simulated BB finding · Decision 04 + NC-42</small><p>The direct link assumes a valid request. Redirecting to the original request after expiry could reveal private details. Keep the access check. Change NC-44 and add an expired-link E2E case. Email preferences are unaffected.</p>" + jump(2, "Inspect access requirement ↗") + "</figure>" : ""}
<h3 class=space>${decision ? "Revise the requirement" : "Propose a fallback as Product"}</h3>
<p>Changing this answer reopens engineering review for NC-44 only.</p>
<div class=row>${["Show a generic expiry message", "Return to the reviewer’s inbox"].map((l, i) => btn(l, "choose(" + i + ")", decision === l ? "btn selected" : "btn")).join("")}</div>
<textarea aria-label="Fallback requirement" placeholder="Or describe a different fallback…">${decision}</textarea>${btn("Record as Product", "record()", "solid")}`;
}
function choose(i) {
  $("textarea").value = [
    "Show a generic expiry message",
    "Return to the reviewer’s inbox",
  ][i];
  $("textarea").focus();
}
function investigate() {
  const draft = $("textarea").value;
  analysisOpen = true;
  stack.pop();
  openItem(7);
  $("textarea").value = draft;
}
function record() {
  const a = esc($("textarea").value.trim());
  if (!a) return $("textarea").focus();
  if (a !== decision) confirmed = false;
  decision = a;
  refreshDecision();
}
function confirmChoice() {
  confirmed = true;
  refreshDecision();
}
function refreshDecision() {
  render();
  stack.pop();
  openItem(7);
}
const views = [
  "Workshop",
  "Plan map",
  "Task flow",
  "Features",
  "Story",
  "Evolution",
];
let view = Math.max(
    0,
    views.indexOf(
      new URLSearchParams(location.search).get("map") || "Task flow",
    ),
  ),
  baseline = false;
const heading = (over, title, desc = "") =>
  `<small>${over}</small><h1>${title}</h1>${desc ? "<p>" + desc + "</p>" : ""}`;
const go = (v, text = views[v], cls = "btn") =>
  btn(text, "route(" + v + ")", cls);
const featureNames = ["Approval email", "Email preferences"];
const toFlow = (f, l) => btn(l, "route(3," + f + ")", "link");
function route(v, f) {
  modal.close();
  stack = [];
  view = v;
  feature = f ?? -1;
  baseline = false;
  if (v === 3) positions[v].ready = false;
  const u = new URL(location.href);
  u.searchParams.set("map", views[v]);
  history.replaceState(null, "", u);
  render();
  scrollTo(0, 0);
}
function render() {
  $("header").innerHTML =
    `<div class=top><b class=brand><i>AB</i> agent-board</b><span class=sep>/</span><strong>Notification Centre</strong><span class=version>v1.8.0</span><small class=end>Sample project</small>${btn("▷ Present", "roles()", "solid")}</div>
<nav>${views.map((v, i) => go(i, v, view === i ? "on" : "")).join("")}</nav>`;
  $("main").innerHTML = [workshop, plan, taskFlow, features, story, evolution][
    view
  ]();
  if (view < 4) wire();
}
const items = [
  [
    "PRD",
    "Approval notifications",
    "Email the assigned reviewer once. Respect preferences and keep web alerts unchanged.",
    "doc",
    68,
    72,
  ],
  [
    "PPTX",
    "Why reviewers lose time",
    "Three screens stand between an email and a decision.",
    "ppt",
    390,
    46,
  ],
  ["Prototype", "Email · proposed", img("mail"), "mock", 735, 85],
  [
    "Diagram",
    "Event delivery",
    "Workflow event → Check recipient → Check preferences → Send once",
    "diagram",
    305,
    345,
  ],
  [
    "Question",
    "What happens when a link expires?",
    "Ask Product before building the fallback.",
    "sticky",
    65,
    425,
  ],
  ["Design", "Request details", img("review"), "mock", 701, 405],
];
const positions = [{}, {}, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 }];
const svg = (paths) =>
  `<svg class=wires width="1120" height="780" fill="none" stroke-width="2">${paths.map(([d, c]) => `<path d="${d}" stroke="${c}"/>`).join("")}</svg>`;
function canvas(content) {
  return `<div class=viewport><div class=world>${content}</div><div class=zoom>${btn("−", "scale(-.12)")}${btn("Fit", "fit()")}${btn("100%", "resetZoom()", "percent")}${btn("+", "scale(.12)")}</div></div>`;
}
function connections() {
  return svg(
    [
      [0, 3, "#ada79b"],
      [3, 2, "#6a8dc6"],
      [4, 3, "#c58d49"],
    ].map(([a, b, color]) => {
      const x = items[a][4] + 110,
        y = items[a][5] + 100,
        u = items[b][4] + 110,
        v = items[b][5] + 100;
      return [
        `M${x} ${y} Q${(x + u) / 2 + 45} ${(y + v) / 2 - 70} ${u} ${v}`,
        color,
      ];
    }),
  );
}
function workshop() {
  return `<div class=room><div class=rail><small>Source material</small><h2>Workshop</h2><p>Drag anything onto the board or move it beside a related idea.</p>${btn("+ Add note", "addNote()", "solid")} <label class=btn>Attach<input hidden type=file multiple onchange="attach(this.files)"></label><div class=space>${items.map(([type, title], i) => btn("<small>" + type + "</small>" + title, "reveal(" + i + ")", "entry")).join("")}</div></div>
${canvas(connections() + items.map(([type, title, detail, kind, x, y], i) => `<button data-item="${i}" class="paper ${kind}" style="left:${x}px;top:${y}px" onclick="artifact(${i})"><small>${type}</small><h3>${title}</h3>${kind === "diagram" ? diagram() : detail}${kind === "doc" ? "<hr>01　User stories<hr>02　Acceptance criteria" : ""}</button>`).join(""))}
<div class="rail right"><small>BB · Sample findings</small><h3>${confirmed ? "Fallback agreed" : "One decision still matters"}</h3><p>The PRD covers who receives an email. The prototype assumes the request is still active.</p>${jump(7, confirmed ? "Review agreement" : "Resolve expiry question →")}<hr><b>From notes to a plan</b><p>Review the agreed path and the open branch together.</p>${go(1, "Open plan map →")}</div></div>`;
}
function diagram() {
  return "<div class=diagramline>Event → Recipient → Opt-in</div><div class=diagramline>↓　 Send once</div>";
}
function reveal(i) {
  const p = positions[0];
  p.z = 1;
  p.x = 40 - items[i][4];
  p.y = 60 - items[i][5];
  transform();
  $(".world").append($('[data-item="' + i + '"]'));
}
function artifact(i) {
  const [type, title, body, kind, , , url] = items[i];
  if (kind === "sticky" && i === 4) return openItem(7);
  panel(
    () => artifact(i),
    heading(type, title) +
      (kind === "ppt"
        ? "<ol><li>Reviewers receive an approval email.</li><li>They have to find the request again in the workspace.</li><li>Link to the request after checking access.</li></ol>"
        : kind === "diagram"
          ? diagram()
          : body) +
      (url
        ? '<p><a download href="' + url + '">Download original</a></p>'
        : "") +
      "<hr>" +
      go(1, "Trace into plan →"),
  );
}
function addNote() {
  panel(
    addNote,
    '<h2>New thought</h2><textarea aria-label="Note" maxlength=180></textarea>' +
      btn("Place note", "place()", "solid"),
  );
  $("textarea").focus();
}
function place() {
  const v = $("textarea").value.trim();
  if (v) put(["Note", esc(v), "", "sticky"]);
}
function attach(files) {
  for (const f of files) {
    const url = URL.createObjectURL(f);
    put([
      "File",
      esc(f.name),
      f.type.startsWith("image/")
        ? '<img src="' + url + '">'
        : "Local attachment · session only",
      "mock",
      0,
      0,
      url,
    ]);
  }
}
function put(item) {
  modal.close();
  const i = items.length;
  item[4] = 55 + ((i - 6) % 3) * 300;
  item[5] = 710 + Math.floor((i - 6) / 3) * 245;
  items.push(item);
  render();
  reveal(i);
}
function plan() {
  const nodes = [
    [0, 40, 303, "Outcome", "Reach the right request"],
    [1, 390, 140, "Agreed", "Open directly from email"],
    [8, 390, 490, "Constraint", "Honor preferences"],
    [2, 785, 45, "Access granted", "Show the request"],
    [
      7,
      785,
      262,
      confirmed ? "Agreed" : "Exception",
      confirmed ? decision : "Link expired · decide",
    ],
    [9, 785, 490, "Confirmation", "Show saved preferences"],
  ];
  return `<div class=room><div class=rail><small>Formal plan</small><h2>Approval path</h2><p>Follow a branch to inspect its source, decision and linked work.</p>${btn("Source PRD", "artifact(0)")}<hr>${go(2, "See task sequence →")}</div>${canvas(
    svg([
      ["M290 351 C345 351 325 187 390 187", "#3769d3"],
      ["M290 351 C355 351 323 537 390 537", "#13875e"],
      ["M640 187 C720 187 705 92 785 92", "#3769d3"],
      ["M640 187 C725 187 698 309 785 309", "#c46329"],
      ["M640 537H785", "#13875e"],
    ]) +
      nodes
        .map(
          ([i, x, y, k, t]) =>
            `<button class="branch n${i}" style="left:${x}px;top:${y}px" onclick="openItem(${i})"><small>${k}</small><h3>${t}</h3></button>`,
        )
        .join(""),
  )}</div>`;
}
function transform() {
  let { x, y, z } = positions[view];
  $(".world").style.transform = `translate(${x}px,${y}px) scale(${z})`;
  $(".percent").textContent = Math.round(z * 100) + "%";
}
function resetZoom() {
  positions[view] = { x: 0, y: 0, z: 1, ready: true };
  transform();
}
function fit() {
  if (view >= 2) $('[aria-label="Jump to group"]').value = -1;
  if (view === 2) return frameBoard(0, 0, 1460, 810);
  if (view === 3)
    return frameBoard(
      0,
      0,
      $(".suites").offsetWidth,
      $(".suites").offsetHeight,
    );

  const box = $(".viewport"),
    h = view ? 650 : Math.max(...items.map((a) => a[5])) + 285,
    w = view ? 1080 : Math.max(...items.map((a) => a[4])) + 300;
  let z = Math.min(box.clientWidth / w, (box.clientHeight - 50) / h, 1.15);
  positions[view] = { x: (box.clientWidth - w * z) / 2, y: 10, z, ready: true };
  transform();
}
function scale(d) {
  const p = positions[view],
    b = $(".viewport"),
    z = Math.min(1.8, Math.max(0.25, p.z + d));
  for (const [key, mid] of [
    ["x", b.clientWidth / 2],
    ["y", b.clientHeight / 2],
  ])
    p[key] = mid + ((p[key] - mid) * z) / p.z;
  p.z = z;
  transform();
}
function wire() {
  const box = $(".viewport");
  if (!positions[view].ready) {
    if (view === 3) focusGroup(feature < 0 ? 0 : feature);
    else if (view === 2 && box.clientWidth < 1000) focusGroup(0);
    else if (box.clientWidth > 650) fit();
    else resetZoom();
  } else transform();
  if (view >= 2) {
    box.addEventListener("focusin", (e) => {
      if (!e.target.matches(".capture,.workcard")) return;
      const el = e.target.getBoundingClientRect(),
        vp = box.getBoundingClientRect();
      if (
        el.left < vp.left ||
        el.right > vp.right ||
        el.bottom > vp.bottom - 50 ||
        el.top < vp.top
      ) {
        const pos = positions[view];
        pos.x += vp.left + vp.width / 2 - el.left - el.width / 2;
        pos.y += vp.top + (vp.height - 50) / 2 - el.top - el.height / 2;
        transform();
      }
    });
    box.onwheel = (e) => {
      e.preventDefault();
      const p = positions[view];
      if (e.ctrlKey || e.metaKey) {
        scale(-Math.sign(e.deltaY) * 0.08);
        return;
      }
      p.x -= e.deltaX;
      p.y -= e.deltaY;
      transform();
    };
    box.ondragstart = () => false;
  }
  if (view === 2) {
    for (const card of box.querySelectorAll(".workcard")) {
      const trace = (on) => {
        for (const edge of box.querySelectorAll("[data-edge]")) {
          const ids = edge.dataset.edge.split(" ");
          const active = on && ids.includes(card.dataset.task);
          edge.classList.toggle("traced", active);
        }
      };
      card.onmouseenter = card.onfocus = () => trace(true);
      card.onmouseleave = card.onblur = () => trace(false);
    }
  }
  let drag,
    moved = false;
  box.onpointerdown = (e) => {
    moved = false;
    if (e.target.closest(".zoom")) return;
    const el = e.target.closest(".paper");
    drag = { el, x: e.clientX, y: e.clientY };
    e.target.setPointerCapture(e.pointerId);
  };
  box.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    const p = positions[view],
      el = drag.el;
    if (el) {
      const item = items[el.dataset.item];
      el.style.left = (item[4] += dx / p.z) + "px";
      el.style.top = (item[5] += dy / p.z) + "px";
      $(".wires").outerHTML = connections();
    } else {
      p.x += dx;
      p.y += dy;
      transform();
    }
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  box.onlostpointercapture = () => (drag = null);
  box.addEventListener(
    "click",
    (e) => {
      if (moved && e.detail) {
        e.stopPropagation();
        moved = false;
      }
    },
    true,
  );
  box.ondragover = (e) => e.preventDefault();
  box.ondrop = (e) => {
    e.preventDefault();
    if (!view) attach(e.dataTransfer.files);
  };
}
const phases = [
  ["Route email", "Only eligible reviewers receive email."],
  ["Shorten the journey", "Reviewers can open requests directly."],
  ["Handle exceptions", "Expired links are safe and failures are visible."],
];
const states = [
  "Backlog",
  "To do",
  "In progress",
  "In review",
  "Merged",
  "Deployed to staging",
  "Deployed to production",
];
const work = () => [
  [
    0,
    41,
    "Send one email per event",
    "Mira",
    "Start here",
    [[241, 6, "Send approval emails"]],
  ],
  [
    0,
    43,
    "Honor email preferences",
    "Sam",
    "After NC-41",
    [
      [245, 6, "Suppress opted-out messages", 12],
      [246, 6, "Confirm preference changes", 9],
    ],
    8,
  ],
  [
    1,
    42,
    "Open a request from email",
    "Rafi",
    "After NC-41",
    [[248, 6, "Check access and open directly", 3]],
    2,
  ],
  [
    1,
    45,
    "Track completed reviews",
    "Mira",
    "After NC-42",
    [[253, 5, "Capture anonymous completion events"]],
  ],
  [
    2,
    44,
    "Handle expired links",
    "Rafi",
    confirmed ? "After NC-42" : "Needs Product + Engineering",
    [
      [251, 4, "Log failures", 11],
      [null, confirmed ? 1 : 0, "Build fallback"],
    ],
    6,
  ],
  [
    2,
    46,
    "Test access boundaries",
    "Sam",
    "After NC-42",
    [[254, 3, "Add revoked access case"]],
  ],
  [
    2,
    47,
    "Report delivery failures",
    "Mira",
    "After NC-41",
    [[255, 2, "Count retries"]],
  ],
  [
    2,
    48,
    "Verify retries",
    "Sam",
    "After NC-47",
    [[null, 1, "Replay failed event"]],
  ],
  [
    2,
    49,
    "Review duplicate rates",
    "Mira",
    "After NC-48",
    [[null, 0, "Compare weekly counts"]],
  ],
];
const status = (s) => `<span class="status s${s}">${states[s]}</span>`;
function task(i) {
  const [p, id, t, owner, dep, prs, ref] = work()[i];
  panel(
    () => task(i),
    heading(
      "NC-" + id + " · " + owner,
      t,
      (id === 44 && !confirmed ? dep : dependency(i)) + " · " + phases[p][1],
    ) +
      taskPath(i) +
      prs
        .map(([pr, s, name, r]) =>
          btn(
            (pr ? "#" + pr : "No PR") + "　" + name + status(s),
            r != null ? "openItem(" + r + ")" : "prInfo(" + i + "," + s + ")",
            "list",
          ),
        )
        .join("") +
      (ref != null ? links([ref]) : "") +
      (id === 44 ? links([7]) : "") +
      (id === 42 || id === 43
        ? toFlow(id === 42 ? 0 : 1, "Inspect feature →")
        : ""),
  );
}
function prInfo(i, s) {
  const [pr, , name] = work()[i][5].find((a) => a[1] === s);
  panel(
    () => prInfo(i, s),
    heading(
      pr ? "PR #" + pr : "No PR yet",
      name,
      states[s] + " · " + work()[i][3],
    ) + btn("Return to task", "previous()"),
  );
}
const phaseDetails = [
  "Connect workflow events to reviewer preferences.",
  "Link requests and track completion.",
  "Protect private requests and monitor delivery failures.",
];
const prerequisites = [null, 0, 0, 2, 2, 2, 0, 6, 7];
const phaseLeft = [18, 384, 750];
const slots = [
  [0, 0],
  [0, 1],
  [0, 0],
  [0, 1],
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
  [1, 2],
];
function blocked(i) {
  const prev = prerequisites[i];
  return prev !== null && work()[prev][5].some(([, s]) => s !== 6);
}
function dependency(i) {
  const prev = prerequisites[i];
  if (prev === null) return "Start here";
  return (blocked(i) ? "Blocked by " : "After ") + "NC-" + work()[prev][1];
}
function taskPath(i) {
  const ids = prerequisites.flatMap((prev, j) => (prev === i ? [j] : []));
  if (prerequisites[i] !== null) ids.unshift(prerequisites[i]);
  return ids
    .map((j) =>
      btn(
        (j === prerequisites[i]
          ? blocked(i)
            ? "Blocked by"
            : "Requires"
          : blocked(j)
            ? "Blocks"
            : "Precedes") +
          " NC-" +
          work()[j][1] +
          " · " +
          work()[j][2] +
          " ↗",
        "task(" + j + ")",
        "list",
      ),
    )
    .join("");
}
function taskCard(row, i) {
  const [, id, name, owner, , prs] = row;
  const [col, line] = slots[i];
  const issue = id === 44 && !confirmed;
  return `<button data-task="${i}" class="workcard ${blocked(i) || issue ? "blocked" : ""}" style="left:${23 + col * 347}px;top:${181 + line * 207}px" onclick="task(${i})">
 <div class=row><small>NC-${id} · ${owner}</small><span class="end relation">${issue ? "Needs decision" : dependency(i)}</span></div>
 <h3>${name}</h3>${prs.map(([pr, s]) => `<div class=delivery><b>${pr ? "#" + pr : "No PR"}</b>${status(s)}</div>`).join("")}</button>`;
}
function taskFlow() {
  const tasks = work();
  const paths = [
    "",
    "M190 346V388",
    "M338 264H403",
    "M556 346V388",
    "M704 264H769",
    "M704 288H739V471H769",
    "M190 181V166H1269V180",
    "M1269 346V388",
    "M1269 553V595",
  ];
  const wires = `<svg class=arrows width="1460" height="800"><defs>${["#607599", "#b83b22"].map((c, i) => `<marker id="tip${i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path fill="${c}" d="M0 0L10 5 0 10Z"/></marker>`).join("")}</defs>${paths.map((path, i) => (path ? `<path data-edge="${prerequisites[i]} ${i}" d="${path}" fill="none" stroke="${blocked(i) ? "#b83b22" : "#607599"}" stroke-width="2.6" marker-end="url(#tip${+blocked(i)})"/>` : "")).join("")}</svg>`;
  return board(
    `<b>Task flow</b>${overviewControl(
      "All phases",
      phases.map((p) => p[0]),
    )}<span class=legend>→ Prerequisite　 <b class=warn>→ Blocking</b></span><select class=end aria-label="Find task" onchange="focusTask(+this.value);this.selectedIndex=0"><option disabled selected>Find task</option>${tasks.map((t, i) => `<option value="${i}">NC-${t[1]} · ${t[2]}</option>`).join("")}</select>`,
    phases
      .map(
        ([name, result], p) =>
          `<section class="phasebox group p${p}" style="left:${phaseLeft[p]}px;width:${p === 2 ? 690 : 344}px"><small>Phase 0${p + 1}</small><h2>${name}</h2><div>${phaseDetails[p]}</div><div class=outcome><b>Outcome</b>　${result}</div>${tasks.map((t, i) => (t[0] === p ? taskCard(t, i) : "")).join("")}</section>`,
      )
      .join("") + wires,
  );
}
function board(tools, content) {
  return (
    "<div class=boardtools>" +
    tools +
    '</div><div class="room boardroom">' +
    canvas(content) +
    "</div>"
  );
}
function overviewControl(label, names) {
  return (
    '<select aria-label="Jump to group" onchange="focusGroup(+this.value)"><option value="-1">' +
    label +
    "</option>" +
    names
      .map(
        (n, i) =>
          `<option value="${i}" ${view === 3 && feature === i ? "selected" : ""}>${n}</option>`,
      )
      .join("") +
    "</select>"
  );
}
function frameBoard(x, y, w, h, minimum = 0) {
  const box = $(".viewport");
  const z = Math.max(
    minimum,
    Math.min((box.clientWidth - 24) / w, (box.clientHeight - 72) / h, 1.2),
  );
  positions[view] = {
    x: Math.max(12, (box.clientWidth - w * z) / 2) - x * z,
    y: 12 - y * z,
    z,
    ready: true,
  };
  transform();
}
function focusGroup(i) {
  if (i < 0) return fit();
  $('[aria-label="Jump to group"]').value = i;
  const group = document.querySelectorAll(".group")[i];
  frameBoard(
    group.offsetLeft,
    group.offsetTop,
    group.offsetWidth,
    group.offsetHeight,
    0.78,
  );
}
function focusTask(i) {
  const el = $('[data-task="' + i + '"]');
  frameBoard(
    el.parentNode.offsetLeft + el.offsetLeft - 12,
    el.offsetTop + 2,
    320,
    200,
    0.86,
  );
  el.focus({ preventScroll: true });
}
screens.regression = "Approve request";
journeys[0][1][2] = "regression";
const changes = {
  mail: ["old", "Button and destination changed", 3],
  home: [null, "Workspace step removed", 3],
  regression: ["review", "Unexpected shorter button label", null],
  saved: [null, "Confirmation added", 9],
};
const reviews = {};
function strip(f, v, interactive = true) {
  return (
    "<div class=strip>" +
    journeys[f][v]
      .map((id, i) => {
        const change = changes[id] && (v || id === "home");
        const content =
          img(id, screens[id]) +
          "<b>0" +
          (i + 1) +
          "　" +
          screens[id] +
          "</b>" +
          (change ? "<em>" + (reviews[id] || changes[id][1]) + "</em>" : "");
        return interactive
          ? btn(
              content,
              "inspect('" + id + "'," + f + ")",
              "shot " + (change ? "diff" : ""),
            )
          : "<div class=shot>" + content + "</div>";
      })
      .join("") +
    "</div>"
  );
}
const suites = [
  {
    path: "/approvals",
    description:
      "Follow an emailed request and verify that only the assigned reviewer can open it.",
    cases: [
      [
        "Open a pending request",
        "Reduce the steps to a decision.",
        "Open a valid link as the assigned reviewer.",
        "The matching request opens with the original approval label.",
        journeys[0][1],
        journeys[0][0],
      ],
      [
        "Reject another reviewer",
        "Protect private request details.",
        "Follow a forwarded link while signed in as a different reviewer.",
        "The request is hidden and access is denied.",
        ["mail", "denied"],
        ["old", "denied"],
      ],
    ],
  },
  {
    path: "/settings/notifications",
    description: "Control approval emails independently of web alerts.",
    cases: [
      [
        "Enable approval emails",
        "Let reviewers receive email alerts.",
        "Open account settings and save the enabled switch.",
        "A confirmation says email alerts are on.",
        journeys[1][1],
        journeys[1][0],
      ],
      [
        "Opt out of email",
        "Stop approval email without losing web alerts.",
        "Disable approval emails and save.",
        "The confirmation says web alerts remain available.",
        ["settings", "off", "disabled"],
        ["settings", "off"],
      ],
    ],
  },
];
Object.assign(screens, {
  denied: "Access denied",
  off: "Email preferences",
  disabled: "Opt-out confirmed",
});
changes.disabled = [null, "Opt-out confirmation added", 9];
const instructions = {
  inbox: "Open the approval email.",
  old: "Choose Open workspace.",
  home: "Find the travel budget request.",
  mail: "Select Review request.",
  review: "Check the amount and Approve request label.",
  regression: "Check the approval button label.",
  denied: "Verify that no amount or owner is visible.",
  settings: "Open Manage notifications.",
  prefs: "Enable approval requests and save.",
  saved: "Verify that email alerts are on.",
  off: "Turn approval requests off and save.",
  disabled: "Check that web alerts remain available.",
};
function stepCard(id, i, f, old, caseId) {
  const changed = changes[id] && (!old || id === "home");
  return btn(
    `<small>Step ${i + 1}</small>${img(id, screens[id])}<h3>${screens[id]}</h3><div>${caseId === 1 && id === "mail" ? "Open the forwarded link as another reviewer." : instructions[id]}</div>${changed ? "<em>" + (reviews[id] || changes[id][1]) + "</em>" : ""}`,
    "inspect('" + id + "'," + f + ")",
    "capture " + (changed ? "difference" : ""),
  );
}
function caseBox(test, f, i) {
  const [title, intent, desc, expected, steps, previous] = test;
  const failed = steps.includes("regression");
  const lane = (list, old) =>
    `<div class=lane><small>${old ? "Baseline · v1.7.0" : "Production · v1.8.0"}</small><div class=chain>${list.map((id, j) => stepCard(id, j, f, old, i)).join("")}</div></div>`;
  return `<section class=testcase><div class=caseinfo><small>Case 0${i + 1}　 <span class="result ${failed ? "fail" : ""}">${failed ? "Failed · label" : "Passed"}</span></small><h3>${title}</h3><b>Intent</b><div>${intent}</div><b>Scenario</b><div>${desc}</div><b>Expected</b><div>${expected}</div>${failed ? "<b class=warn>Observed</b>Approve replaced Approve request." : ""}</div><div>${baseline ? lane(previous, true) : ""}${lane(steps, false)}</div></section>`;
}
function features() {
  const tools = `<b>Feature map</b>${overviewControl("All features", featureNames)}<select aria-label="Find test case" onchange="focusCase(+this.value);this.selectedIndex=0"><option selected disabled>Find case</option>${suites.flatMap((s, f) => s.cases.map((test, i) => `<option value="${f * 2 + i}">${test[0]}</option>`)).join("")}</select>${btn(baseline ? "Hide baseline" : "Show baseline", "toggleBaseline()", "btn end")}`;
  return board(
    tools,
    "<div class=suites>" +
      suites
        .map(
          (
            { path, description, cases },
            f,
          ) => `<article class="group suite p${f}"><div class=row><small>Feature 0${f + 1}</small><h2>${featureNames[f]}</h2><span class="result ${f ? "" : "fail"}">${f ? "2 passed" : "1 passed · 1 failed"}</span>${jump(f ? 9 : 3, f ? "PR #246" : "PR #248")}</div>
 <div>${description}</div><div class=addresses><small>Sample URLs</small> <b>Staging</b> https://staging.orbit.example${path}　 <b>Production</b> https://orbit.example${path}</div>
 ${cases.map((test, i) => caseBox(test, f, i)).join("")}</article>`,
        )
        .join("") +
      "</div>",
  );
}
function focusCase(i) {
  $('[aria-label="Jump to group"]').value = Math.floor(i / 2);
  const el = document.querySelectorAll(".testcase")[i];
  frameBoard(
    el.offsetLeft + el.parentNode.offsetLeft,
    el.offsetTop,
    el.offsetWidth,
    el.offsetHeight,
    0.75,
  );
}
function toggleBaseline() {
  const box = $(".viewport"),
    p = positions[view];
  const x = (box.clientWidth / 2 - p.x) / p.z;
  const i = x > $(".suite").offsetWidth + 12 ? 1 : 0;
  baseline = !baseline;
  render();
  focusGroup(i);
}
function inspect(id, f) {
  if (id === "old") id = "mail";
  if (id === "review") id = "regression";
  const change = changes[id],
    old = change ? change[0] : id,
    newId = id === "home" ? null : id;
  panel(
    () => inspect(id, f),
    heading(
      featureNames[f],
      screens[id],
      instructions[id] +
        " " +
        (change ? change[1] : "Unchanged between captures"),
    ) +
      "<div class=pair>" +
      [old || (!newId ? id : null), newId]
        .map(
          (a, i) =>
            "<div><small>" +
            (i ? "v1.8.0" : "v1.7.0") +
            "</small>" +
            (a
              ? btn(img(a), "enlarge('" + a + "')", "")
              : "<p>Step absent in this version</p>") +
            "</div>",
        )
        .join("") +
      "</div>" +
      (change && old
        ? '<canvas aria-label="Pixels changed between the two images"></canvas><p id=metric></p>'
        : "") +
      (change
        ? "<div class=row>" +
          ["Expected", "Flagged for investigation", "Unreviewed"]
            .map((s) =>
              btn(
                s,
                `review('${id}',${f},'${s}')`,
                (reviews[id] || "Unreviewed") === s ? "solid" : "btn",
              ),
            )
            .join("") +
          "</div>"
        : "") +
      (id === "regression"
        ? "<p>“Approve request” became “Approve”. No PR is linked to this label change. Check the release before accepting it.</p>"
        : "") +
      links(change && change[2] != null ? [change[2], f ? 8 : 2] : [4]) +
      go(5, "View changelog"),
  );
  if (change && old)
    compare(old, id).catch(() => {
      $("#metric").textContent = "Open the bundled HTML for pixel comparison.";
    });
}
function enlarge(id) {
  panel(() => enlarge(id), img(id, screens[id]));
}
function review(id, f, s) {
  reviews[id] = s === "Unreviewed" ? "" : s;
  render();
  stack.pop();
  inspect(id, f);
}
async function compare(a, b) {
  const c = $("canvas"),
    label = $("#metric"),
    ctx = c.getContext("2d");
  const imgs = await Promise.all(
    [a, b].map(async (id) => {
      const el = new Image();
      el.src = source(id);
      await el.decode();
      return el;
    }),
  );
  c.width = imgs[0].width;
  c.height = imgs[0].height;
  const [x, y] = imgs.map((el) => {
    ctx.drawImage(el, 0, 0);
    return ctx.getImageData(0, 0, c.width, c.height);
  });
  let count = 0;
  for (let i = 0; i < y.data.length; i += 4) {
    if ([0, 1, 2].some((k) => x.data[i + k] !== y.data[i + k])) {
      count++;
      y.data.set([228, 44, 68, 255], i);
    } else y.data[i + 3] = 70;
  }
  ctx.putImageData(y, 0, 0);
  label.textContent =
    count.toLocaleString() +
    " changed pixels highlighted in red · same viewport";
}
function story() {
  return `<div class=brief>${heading("Version brief　 /　 v1.8.0　 /　 Dec 18", "Open the request directly from email", "Reviewers used to land in the workspace and search for the right request. They can now go straight there after an access check.")}
${strip(0, 1)}<h2>What else shipped?</h2><p>Reviewers now see confirmation after saving their email preferences. Existing web alerts are unchanged.</p>${toFlow(1, "See the preference flow →")}<hr><h2>What remains open?</h2><p>We have yet to measure completion rates. ${confirmed ? "The expired-link fallback is agreed and awaits implementation." : "The expired-link fallback still needs agreement."}</p><div class=row>${jump(7, "Review fallback")}${go(5, "Read changelog →")}</div></div>`;
}
function evolution() {
  return (
    "<div class=brief>" +
    heading("Release history", "Changelog") +
    [
      [
        "Unreleased · Dec 19",
        "Expired-link failures are logged in code. PR #251 is merged and awaiting deployment.",
        links([11]),
      ],
      [
        "v1.8.0 · Dec 18",
        "Production · Reviewers skip the workspace. Saving email preferences now shows a confirmation.",
        links([3, 9]) +
          toFlow(0, "Approval journey →") +
          "　" +
          toFlow(1, "Preference journey →") +
          "<hr>" +
          btn(
            "Unexpected label change · " +
              (reviews.regression || "Inspect pixels →"),
            "inspect('regression',0)",
            "warn",
          ),
      ],
      [
        "v1.7.0 · Dec 11",
        "Production · Email delivery respects opt-outs. Approval links open the workspace.",
        links([12]) +
          btn("See previous journey →", "route(3,0);toggleBaseline()", "link"),
      ],
    ]
      .map(
        ([t, d, b]) =>
          "<section class=event><h2>" +
          t +
          "</h2><p>" +
          d +
          "</p>" +
          b +
          "</section>",
      )
      .join("") +
    "</div>"
  );
}
const deck = $("#deck"),
  audiences = ["Engineering", "Product", "Stakeholders"];
let audience = 0,
  slide = 0;
function roles() {
  panel(
    roles,
    heading("Presentation · v1.8.0", "Who’s watching?") +
      audiences
        .map((a, i) =>
          btn(
            "<b>" +
              a +
              "</b>" +
              [
                "Implementation, deployment and tests",
                "User journey, acceptance and exceptions",
                "Outcomes, evidence and rollout risk",
              ][i],
            "startDeck(" + i + ")",
            "list",
          ),
        )
        .join(""),
  );
}
function slides() {
  return [
    [
      [
        "Changes in production",
        "PR #248 routes signed-in reviewers to the matching request after an access check. PR #246 adds confirmation after saving preferences.",
        0,
      ],
      [
        "Check the unexplained label change",
        "The final action shortened from “Approve request” to “Approve”. Inspect the build before updating the E2E baseline.",
        "diff",
      ],
      [
        "The next deployment",
        "PR #253 is on staging. PR #251 merged without a deployment. Verify event counts and expired-link logging separately.",
        "Staging ≠ production",
      ],
    ],
    [
      [
        "One less step for reviewers",
        "Reviewers skip the workspace. The email takes them straight to the matching request.",
        0,
      ],
      [
        "Preferences now confirm a save",
        "The final screen makes it clear that the selected email preferences were saved.",
        1,
      ],
      [
        "What should happen after expiry?",
        decision ||
          "Choose between a generic expiry notice and a return to the inbox. Keep private request details hidden.",
        confirmed
          ? "Agreed"
          : decision
            ? "Engineering review"
            : "Decision needed",
      ],
    ],
    [
      [
        "A shorter path to approval",
        "The December 18 release removes a search step for reviewers. Web notifications remain unchanged.",
        0,
      ],
      [
        "Did completion improve?",
        "The journey is shorter. Completion tracking is still on staging, so we cannot yet report a change in completion rate.",
        "4 → 3 screens",
      ],
      [
        "Rollout risk",
        "The team still needs to verify duplicate delivery rates and the expired-link fallback before expanding the rollout.",
        confirmed ? "Fallback agreed" : "Fallback pending",
      ],
    ],
  ][audience];
}
async function startDeck(i) {
  audience = i;
  slide = 0;
  modal.close();
  deck.hidden = false;
  document.body.style.overflow = "hidden";
  draw();
  try {
    await deck.requestFullscreen();
  } catch {}
  deck.querySelector("button").focus();
}
function draw() {
  const [title, detail, visual] = slides()[slide];
  deck.innerHTML = `<section class=slide><div class=row><small>Notification Centre　 /　 v1.8.0　 /　 ${audiences[audience]}</small>${btn("Exit ×", "finish()", "end")}</div><article><h1>${esc(title)}</h1><p>${detail}</p>${typeof visual === "number" ? strip(visual, 1, false) : visual === "diff" ? "<div class=pair>" + img("review") + img("regression") + "</div>" : "<strong>" + visual + "</strong>"}</article><div class=row>${slide ? btn("← Previous", "advance(-1)") : ""}<span class=end>${slide + 1} / 3</span>${btn(slide === 2 ? "Finish" : "Next →", "advance(1)")}</div></section>`;
}
function advance(n) {
  if (slide + n > 2) return finish();
  slide = Math.max(0, slide + n);
  draw();
}
function finish() {
  deck.hidden = true;
  document.body.style.overflow = "";
  if (document.fullscreenElement === deck) document.exitFullscreen();
  $(".top .solid").focus();
}
document.onfullscreenchange = () => {
  if (!document.fullscreenElement && !deck.hidden) finish();
};
document.onkeydown = (e) => {
  if (deck.hidden) return;
  if (e.key === "Escape") finish();
  if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
    e.preventDefault();
    advance(e.key === "ArrowRight" ? 1 : -1);
  }
};
render();
