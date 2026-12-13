import { a, badge, clauseLink, h, page, paths, scoreText, stateBadge } from "./layout.mjs";
import { sectionCounts, stateKind } from "./model.mjs";
import { plainText } from "./docs.mjs";
import { FILTER_SCRIPT } from "./filter-script.mjs";
import { mountHref } from "./mount.mjs";

const LEAD_WORDS = 34;

function lead(text) {
  const words = text.split(" ").filter(Boolean);
  return words.slice(0, LEAD_WORDS).join(" ") + (words.length > LEAD_WORDS ? " …" : "");
}

const rfpLines = (model) => (model.rfpLines ?? []).map((l) => l.replaceAll("\f", "").trim()).filter(Boolean);

function docCard({ href, kicker, title, excerpt }) {
  return '<a class="book" href="' + h(href) + '"><span class="kicker">' + h(kicker) + "</span><strong>" + h(title) + "</strong><span class=\"excerpt\">" + h(excerpt) + '</span><span class="read">Read the full text →</span></a>';
}

export function renderIndex(model) {
  const lines = rfpLines(model);
  const rfpTitle = lines.slice(0, 3).join(" · ") || "Request for Proposal";
  const opening = Math.max(3, lines.findIndex((l) => /^1\.\s/.test(l)) + 1);
  const cards = [docCard({ href: paths.rfp(), kicker: "Request for proposal", title: rfpTitle, excerpt: lead(lines.slice(opening).join(" ")) })];
  for (const d of model.docs) {
    const clauses = [...d.clauses.values()];
    const opening = clauses.find((c) => /^\d/.test(c.shown)) ?? clauses[0];
    const first = d.styled ? opening?.body.join(" ") ?? "" : plainText(opening?.body ?? d.intro);
    cards.push(docCard({ href: paths.doc(d), kicker: d.name, title: d.title, excerpt: lead(first) }));
  }
  for (const m of model.mounts ?? []) cards.push(docCard({ href: mountHref(m), kicker: "Companion package · " + m.pages + " pages", title: m.title, excerpt: lead(m.excerpt) }));
  const body = [
    '<header class="lib-head"><h1>Document library</h1><p>The governing documents, each as one continuous verbatim page.</p></header>',
    '<nav class="library">' + cards.join("") + "</nav>",
    '<p class="quiet-link">Tracing a hard or soft requirement? ' + a(0, paths.matrix(), "Open the Requirements References Matrix") + " or " + a(0, paths.browse(), "browse and search every requirements reference") + ".</p>",
    model.defs ? '<p class="quiet-link">Tracing a defined ID such as a chunk, deliverable or exhibit item? ' + a(0, paths.defs(), "Open the Definition References Browser") + ".</p>" : "",
  ];
  return page({ depth: 0, title: "Document library", body: body.join("\n"), model, bodyClass: "library-page" });
}

function summary(model) {
  const r = model.report;
  const s = r.summary;
  const verdict = r.pass ? '<span class="verdict pass">PASS</span>' : '<span class="verdict fail">FAIL</span>';
  const linked = model.items.filter((i) => i.state === "linked").length;
  const waived = model.items.filter((i) => stateKind(i.state) === "waived").length;
  const warnings = (r.warnings ?? []).map((w) => '<p class="warning">' + h(w.replace(/^WARNING:\s*/i, "")) + "</p>").join("");
  const stats = [["Total requirements", s.requirements], ["Hard requirements", s.hard], ["Soft requirements", s.soft], ["linked", linked], ["waived", waived], ["links", s.links], ["Soft requirement score", h(r.soft?.display ?? "n/a")]];
  return [
    "<h1>Requirements References Matrix " + verdict + "</h1>",
    '<div class="stats">' + stats.map(([label, value]) => '<div class="stat"><b>' + value + "</b><span>" + h(label) + "</span></div>").join("") + "</div>",
    warnings,
    '<p class="muted">Pass 1 failures: ' + h(JSON.stringify(s.failures)) + "</p>",
    "<details><summary>Coverage by RFP section</summary>" + sectionTable(model) + "</details>",
  ].join("\n");
}

function sectionTable(model) {
  const rows = [...model.sections.values()].map((sec) => {
    const c = sectionCounts(sec);
    return "<tr><td>" + a(0, paths.rfpSection(sec), h(sec.label)) + "</td><td>" + [c.total, c.hard, c.soft, c.linked, c.waived, c.unlinked].join("</td><td>") + "</td></tr>";
  });
  return "<table><thead><tr><th>Section</th><th>Total</th><th>Hard requirements</th><th>Soft requirements</th><th>Linked</th><th>Waived</th><th>Unlinked</th></tr></thead><tbody>" + rows.join("") + "</tbody></table>";
}

const FILTER_LABEL = { all: "All requirements", hard: "Hard requirements", soft: "Soft requirements" };

export function renderMatrix(model) {
  const filters = ["all", "hard", "soft", "waived", "unlinked", ...model.docs.map((d) => d.name)];
  const buttons = filters.map((f, i) => '<button type="button" data-filter="' + h(f) + '"' + (i ? "" : ' class="on"') + ">" + h(FILTER_LABEL[f] ?? f) + "</button>").join("");
  const body = [
    summary(model),
    "<h2>Hard and soft requirement matrix</h2>",
    '<div class="filters">' + buttons + '<input id="q" type="search" placeholder="search id or text"> <span id="n"></span> shown</div>',
    '<table class="matrix"><thead><tr><th>RFP ID</th><th>Type</th><th>Status</th><th>RFP requirement text</th><th>Contract clauses</th><th>Xref</th></tr></thead><tbody>',
    model.items.map((item) => matrixRow(model, item)).join("\n"),
    "</tbody></table><script>" + FILTER_SCRIPT + "<\/script>",
  ];
  return page({ depth: 0, title: "Requirements References Matrix", body: body.join("\n"), model });
}

function matrixRow(model, item) {
  const docs = [...new Set(item.links.map((l) => l.doc))].join(" ");
  const text = (item.id + " " + item.req.text).toLowerCase();
  const clauses = item.links.map((l) => clauseLink(0, model, l) + '<div class="comment">' + h(l.commentary ?? "") + "</div>").join("") || h(item.waiver ? "waiver: " + item.waiver.status : "—");
  return [
    '<tr id="' + h(item.id) + '" data-tier="' + item.tier + '" data-state="' + h(stateKind(item.state)) + '" data-docs="' + h(docs) + '" data-text="' + h(text) + '">',
    "<td>" + a(0, paths.rfp(item.id), "<code>" + h(item.id) + "</code>") + item.cites.slice(1).map((c) => " " + a(0, paths.rfp(c.anchor), h(c.section), "cite")).join("") + "</td>",
    "<td>" + badge(item) + "</td><td>" + stateBadge(item) + "</td><td>" + h(item.req.text) + "</td><td>" + clauses + "</td>",
    "<td>" + a(0, paths.xref(item), "xref") + (item.tier === "soft" ? " " + h(scoreText(item)) : "") + "</td></tr>",
  ].join("");
}
