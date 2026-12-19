// Prototype question: which view makes a changed journey easiest to understand?
const $ = (s) => document.querySelector(s);
const pages = [
  "Overview",
  "Canvas",
  "Plan",
  "Tasks",
  "E2E features",
  "PR board",
];
const paths = [
  "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "M4 4h16v11l-5 5H4z M15 20v-5h5",
  "M6 3h12v18H6z M9 8h6M9 12h6M9 16h4",
  "M3 5h18v14H3z M9 5v14M15 5v14",
  "M2 4h8v6H2zM14 14h8v6h-8zM10 7h8v7M6 10v7h8",
  "M6 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 1 0 0 5v8a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M18 16a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5V9q0-4-4-4h-2m3-3-3 3 3 3",
];
const icon = (i) =>
  `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[i]}"/></svg>`;
const button = (label, action, cls = "") =>
  `<button class="${cls}" onclick="${action}">${label}</button>`;
const tag = (label, cls = "") => `<span class="tag ${cls}">${label}</span>`;
const tabs = (list, index, fn) =>
  `<div class=tabs>${list.map((l, i) => button(l, fn + "(" + i + ")", i === index ? "active" : "")).join("")}</div>`;
const title = (name, desc) => `<h1>${name}</h1><p>${desc}</p>`;
const modal = $("dialog");
function show(html) {
  $("#detail").innerHTML = html;
  modal.showModal();
}
const tasks = [
  [
    "Send approval emails",
    "Mira",
    "Send one message per request to the assigned reviewer. Retry safely without sending duplicates.",
    0,
  ],
  [
    "Open requests from email",
    "Rafi",
    "A signed-in reviewer lands on the correct request. Check access before showing any details.",
    0,
  ],
  [
    "Honor email preferences",
    "Sam",
    "Save each preference and suppress email when alerts are off. Web alerts stay unchanged.",
    1,
  ],
  [
    "Handle expired links",
    "Rafi",
    "Show a safe fallback when the request has expired. Confirm the destination with Product.",
    0,
  ],
];
const prs = [
  [248, "Link email directly to the request", 1, 1],
  [246, "Confirm preference changes", 2, 1],
  [245, "Respect opt-outs before sending", 2, 2],
  [241, "Send approval emails from workflow events", 0, 2],
  [251, "Record expired link failures", 3, 0],
];
const releases = ["Awaiting deployment", "v1.8.0", "v1.7.0"];
const dates = ["Merged Dec 19", "Production · Dec 18", "Production · Dec 11"];
const flows = [
  [
    "Approval email",
    1,
    0,
    [
      [
        "Open inbox",
        "inbox",
        "inbox",
        "The approval email still appears in the reviewer’s inbox.",
      ],
      [
        "Read email",
        "old",
        "mail",
        "The button now says “Review request” and opens the request directly. Reviewers skip the workspace.",
      ],
      [
        "Review request",
        "review",
        "review",
        "The same request now opens one step earlier.",
      ],
    ],
  ],
  [
    "Email preferences",
    2,
    1,
    [
      [
        "Open settings",
        "settings",
        "settings",
        "The account settings entry point is unchanged.",
      ],
      [
        "Choose alerts",
        "prefs",
        "prefs",
        "Reviewers can still choose which emails to receive.",
      ],
      [
        "Confirm save",
        null,
        "saved",
        "A confirmation now appears after saving. Previously the flow ended at the toggle list.",
      ],
    ],
  ],
];
let page = 4,
  flow = 0,
  step = 1,
  group = 0,
  answer = "",
  approved = false;
const notes = [
  "Keep web notifications working while we introduce email.",
  "What should a reviewer see if the request has expired?",
];
const reviewed = [false, false];
const variants = ["Flow", "Compare", "History"];
let variant = Math.max(
  0,
  variants.findIndex(
    (v) =>
      v.toLowerCase() === new URLSearchParams(location.search).get("variant"),
  ),
);
function go(i) {
  modal.close();
  page = i;
  render();
  scrollTo(0, 0);
}
function pick(i) {
  flow = i;
  step = i ? 2 : 1;
  go(4);
}
function switchView(i) {
  variant = (i + 3) % 3;
  const url = new URL(location.href);
  url.searchParams.set("variant", variants[variant].toLowerCase());
  history.replaceState(null, "", url);
  render();
}
document.addEventListener("keydown", (e) => {
  if (
    page !== 4 ||
    modal.open ||
    e.target.matches("input,textarea,select,[contenteditable]") ||
    e.altKey ||
    e.metaKey
  )
    return;
  if (["ArrowRight", "ArrowLeft"].includes(e.key))
    switchView(variant + (e.key === "ArrowRight" ? 1 : -1));
});
const taskLink = (i) =>
  button("NC-" + (41 + i) + " · " + tasks[i][0], "task(" + i + ")");
const prLink = (i) => button("PR #" + prs[i][0], "pr(" + i + ")");
const flowLink = (i) =>
  button("View " + flows[i][0].toLowerCase() + " flow →", "pick(" + i + ")");
const image = (id, name) => `<img src="captures/${id}.png" alt="${name}">`;
function zoom(id) {
  show(image(id, "Sample screen · " + id));
}
function pair(s) {
  return (
    "<div class=pair>" +
    [1, 2]
      .map((i) => {
        const label = i === 1 ? "v1.7.0 · Baseline" : "v1.8.0 · Current";
        return s[i]
          ? button(
              "<b>" + label + "</b>" + image(s[i], s[0]),
              "zoom('" + s[i] + "')",
            )
          : "<div class=pad>No corresponding step in v1.7.0</div>";
      })
      .join("") +
    "</div>"
  );
}
function inspect(i) {
  step = i;
  render();
  if (matchMedia("(max-width:820px)").matches) $("#inspect").scrollIntoView();
}
function features() {
  const [name, t, p, steps] = flows[flow],
    s = steps[step];
  const status = (x) =>
    x[1] === x[2] ? "" : tag(x[1] ? "Changed" : "Added", "amber");
  const action = button(
    reviewed[flow] ? "Undo review" : "Mark reviewed",
    "reviewed[flow]=!reviewed[flow];render()",
    reviewed[flow] ? "" : "primary",
  );
  const info = (x) =>
    `<div class=row><h2>${x[0]}</h2>${status(x)}${reviewed[flow] ? tag("Flow reviewed") : ""}</div><p>${x[3]}</p><div class=links>${taskLink(t)}${prLink(p)}</div>`;
  const route = (old) =>
    steps
      .filter((x) => !old || x[1])
      .map((x, i) => (old && !flow && i === 2 ? "Workspace → " + x[0] : x[0]))
      .join(" → ");
  const history = [false, true]
    .map(
      (old) =>
        `<article><h3>${old ? "v1.7.0 · Dec 11" : "v1.8.0 · Dec 18"}</h3><p>${route(old)}</p><div class=grid style="--columns:repeat(${old ? (flow ? 2 : 4) : 3},1fr)">${(old ? (flow ? ["settings", "prefs"] : ["inbox", "old", "home", "review"]) : steps.map((x) => x[2])).map((id) => button(image(id, id), "zoom('" + id + "')", "shot")).join("")}</div></article>`,
    )
    .join("");
  return (
    title(
      "E2E features",
      "Follow each feature from start to finish and review changes between releases.",
    ) +
    tabs(
      flows.map(
        (x, i) => x[0] + (reviewed[i] ? " ✓" : "<span class=count>1</span>"),
      ),
      flow,
      "pick",
    ) +
    `<div class=panel><div class=row><h3>${name}</h3><small>v1.7.0 → v1.8.0</small><span class=end></span>${action}</div>` +
    (variant === 0
      ? `<div class=grid>${steps.map((x, i) => button(image(x[2], x[0]) + `<div class=row><span class=num>0${i + 1}</span>${x[0]}<span class=end>${status(x)}</span></div>`, "inspect(" + i + ")", "shot " + (step === i ? "selected" : ""))).join("")}</div></div><div id=inspect class="panel pad">${info(s)}${pair(s)}`
      : variant === 1
        ? steps
            .map((x) => "<article>" + info(x) + pair(x) + "</article>")
            .join("")
        : history + "<article>" + info(steps[flow ? 2 : 1]) + "</article>") +
    "</div><div class=bar>" +
    button("←", "switchView(variant-1)") +
    variants
      .map((x, i) =>
        button(x, "switchView(" + i + ")", variant === i ? "active" : ""),
      )
      .join("") +
    button("→", "switchView(variant+1)") +
    "</div>"
  );
}
function pr(i) {
  const [id, name, t, r] = prs[i];
  show(
    `<small>Pull request #${id}</small><h2>${name}</h2><p>${tasks[t][1]} · Merged Dec ${[18, 17, 11, 10, 19][i]}</p><p>${releases[r]} · ${dates[r]}</p><div class=links>${taskLink(t)}${r ? flowLink(tasks[t][3]) : "No production capture yet"}</div>` +
      button("Browse release history", "group=0;go(5)", "space"),
  );
}
function board() {
  return (
    title(
      "PR board",
      "Track merged work through production and trace each change back to its task.",
    ) +
    tabs(["Release history", "By task"], group, "regroup") +
    (group ? tasks.map((t, i) => "NC-" + (41 + i) + " · " + t[0]) : releases)
      .map(
        (label, j) =>
          `<section><h3>${label} ${group ? "" : "<small> · " + dates[j] + "</small>"}</h3>` +
          prs
            .map(([id, name, t, r], i) =>
              (group ? t : r) === j
                ? button(
                    `<span>#${id}　${name}</span><small>${group ? releases[r] : "NC-" + (41 + t)}</small>${tag(r ? "Deployed" : "Merged", r ? "" : "purple")} ›`,
                    "pr(" + i + ")",
                  )
                : "",
            )
            .join("") +
          "</section>",
      )
      .join("")
  );
}
function regroup(i) {
  group = i;
  render();
}
const state = (i) =>
  i < 3
    ? tag("Done")
    : answer
      ? tag(approved ? "In progress" : "Engineering review", "purple")
      : tag("Blocked", "amber");
function task(i) {
  const [name, owner, criteria, f] = tasks[i];
  show(
    `<small>NC-${41 + i} · ${owner}</small><h2>${name}</h2>${state(i)}<h3 class=space>Acceptance criteria</h3><p>${criteria}</p>${i === 3 ? decision() : ""}<div class=links>${prs.map((x, j) => (x[2] === i ? prLink(j) : "")).join("")}${flowLink(f)}${button("Plan contract", "go(2)")}</div>`,
  );
}
const escapeText = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
function decision() {
  return `<article><small>Product decision · NC-44</small><h3>${notes[1]}</h3>${answer ? "<p>" + escapeText(answer) + "</p>" : "<p>The agent flagged a gap in the brief. Engineering needs a fallback before it can finish NC-44.</p>"}<div class=links>${button(answer ? "Edit decision" : "Answer as Product", "decide()")}</div></article>`;
}
function decide() {
  show(
    "<h2>" +
      notes[1] +
      '</h2><p>Changing this decision reopens engineering review for expired links only.</p><textarea aria-label="Product decision" placeholder="Describe the fallback…">' +
      escapeText(answer) +
      "</textarea>" +
      button("Record decision", "saveDecision()", "primary"),
  );
  $("textarea").focus();
}
function saveDecision() {
  const a = $("textarea").value.trim();
  if (!a) return $("textarea").focus();
  if (a !== answer) approved = false;
  answer = a;
  go(2);
}
function canvas() {
  return (
    title(
      "Canvas",
      "Collect source material and open questions for the plan.",
    ) +
    '<textarea aria-label="New note" placeholder="Add a thought or paste a brief…"></textarea>' +
    button("Add note", "addNote()", "primary") +
    "<div class=notes>" +
    notes
      .map(
        (x, i) =>
          `<div class=note><small>${["Product brief", "Agent question"][i] || "Team note"}</small><h3>${escapeText(x)}</h3>${i < 2 ? button(i ? "View decision" : "View plan", "go(2)", "space") : ""}</div>`,
      )
      .join("") +
    "</div>"
  );
}
function addNote() {
  const x = $("textarea").value.trim();
  if (x) {
    notes.push(x);
    render();
  }
}
function plan() {
  return (
    title(
      "Plan contract",
      "Email assigned reviewers when a request needs approval.",
    ) +
    `<section><article><div class=row><h3>Initial scope</h3>${tag("Product approved")}${tag("Engineering approved")}</div><p>Use existing workflow events and registered addresses. Keep web alerts unchanged. Exclude bulk messages.</p>${button("Source brief", "go(1)", "space")}</article>${decision()}${answer ? "<article><h3>Expired links · Engineering</h3>" + (approved ? tag("Approved") : button("Confirm feasibility as Engineering", "approved=true;render()", "space")) + "</article>" : ""}</section><div class=links>${taskLink(3)}</div>`
  );
}
function overview() {
  return (
    title(
      "Notification Centre",
      "Reviewers should reach the right request from one email, without duplicate alerts.",
    ) +
    `<section><article><h3>3 of 4 tasks done · v1.8.0 deployed</h3><p>Reviewers can now skip the workspace. Preference changes show a confirmation. Delivery and duplicate rates still need verification.</p><div class=links>${button("View tasks", "go(3)")}${button("Release history", "group=0;go(5)")}</div></article>${decision()}<article><h3>${reviewed.filter((x) => !x).length} flows awaiting review</h3><div class=links>${flowLink(0)}${flowLink(1)}</div></article></section>`
  );
}
function render() {
  $("nav").innerHTML = pages
    .map(
      (x, i) =>
        (i === 0
          ? "<label>Project</label>"
          : i === 4
            ? "<label>Delivery</label>"
            : "") +
        button(icon(i) + x, "go(" + i + ")", page === i ? "active" : ""),
    )
    .join("");
  $("#crumb").textContent = pages[page];
  $("main").innerHTML = [
    overview,
    canvas,
    plan,
    () =>
      title(
        "Tasks",
        "Open a task to see acceptance criteria, decisions and release evidence.",
      ) +
      "<section>" +
      tasks
        .map(([name, owner], i) =>
          button(
            `<span>NC-${41 + i}　${name}</span><small>${owner}</small>${state(i)} ›`,
            "task(" + i + ")",
          ),
        )
        .join("") +
      "</section>",
    features,
    board,
  ][page]();
}
render();
