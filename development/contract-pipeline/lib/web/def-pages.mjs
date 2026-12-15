import { a, h, page, paths } from "./layout.mjs";
import { groupKey } from "./def-model.mjs";
import { statTiles } from "../../../../shared/knowledge/overview.mjs";
import { pills, refBrowser, refCard, refHead, refLocation, snippet, statusBadge } from "../../../../shared/knowledge/ref-ui.mjs";

const DEPTH = 1;
const KIND = "1:N Definition Reference";
const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
const cardLine = (item) => '<span class="ref-card">' + plural(item.definitions.length, "definition") + " · " + plural(item.references.length, "reference") + "</span>";
const locLinks = (depth, list) => list.map((l) => (l.path ? a(depth, l.path, h(l.title)) : '<span class="dangling">' + h(l.title) + "</span>")).join("") || '<span class="muted">none</span>';

function defCard(item) {
  const first = item.definitions[0];
  const text = first ? snippet(first.text, item.id, 220) : '<span class="dangling">No canonical definition found.</span>';
  const search = [item.id, item.group, item.status, ...item.definitions.map((d) => d.text + " " + d.where), ...item.references.map((r) => r.where)].join(" ");
  return refCard({
    anchor: "def-" + item.fileId, cls: "refstate-" + item.status.toLowerCase(), data: { status: item.status.toLowerCase(), group: groupKey(item.group) },
    search, href: paths.def(item), id: item.id, label: "", badges: statusBadge(item.status) + " " + cardLine(item), text,
    rows: [["Defined in", locLinks(0, item.definitions)], ["Referenced in", locLinks(0, item.references)]],
  });
}

export function renderDefs(model) {
  const { items, summary } = model.defs;
  const groups = [...new Set(items.map((i) => i.group))].sort((x, y) => x.localeCompare(y, "en", { numeric: true }));
  const stats = [{ label: "Definitions", value: summary.total }, { label: "OK", value: summary.ok }, { label: "DANGLING", value: summary.dangling }, { label: "DUPLICATE", value: summary.duplicate }];
  const body = refBrowser({
    title: "Definition References Browser",
    intro: "Every defined ID (1:N): one canonical definition and every place it is referenced. Requirements live in the Requirements References Browser.",
    lead: statTiles(stats),
    placeholder: "Search ID, definition text or document",
    groups: [pills("status", [["ok", "OK"], ["dangling", "DANGLING"], ["duplicate", "DUPLICATE"]], "All statuses"), pills("group", groups.map((g) => [groupKey(g), g]), "All groups")],
    cards: items.map(defCard),
  });
  return page({ depth: 0, title: "Definition References Browser", body, model, bodyClass: "browse-page" });
}

function canonical(item) {
  const cards = item.definitions.map((d) => refLocation({ href: d.path && "../" + d.path, title: d.title, where: d.where, text: d.text, id: item.id })).join("\n");
  if (item.status === "DUPLICATE") return "<h2>Canonical Definition</h2>" + '<p class="ref-note">DUPLICATE: ' + item.definitions.length + " competing canonical definitions. Keep exactly one.</p>" + cards;
  if (!item.definitions.length) return "<h2>Canonical Definition</h2>" + '<p class="ref-note">DANGLING: no canonical definition was found for <code>' + h(item.id) + "</code> (heading address, list definition, table row label, numbered item or parenthetical definition).</p>";
  return "<h2>Canonical Definition</h2>" + cards;
}

function referenced(item) {
  const n = item.references.length;
  const note = n ? "" : '<p class="ref-note">DANGLING: defined but never referenced outside its definition.</p>';
  const cards = item.references.map((r) => refLocation({ href: r.path && "../" + r.path, title: r.title, where: r.where, text: r.text, id: item.id })).join("\n");
  return "<h2>Referenced In (" + plural(n, "place") + ")</h2>" + note + cards;
}

export function renderDef(model, item) {
  const back = a(DEPTH, paths.defs("def-" + item.fileId), "← Definition References Browser", "back");
  const body = [
    refHead({ kind: "Definition Reference", id: item.id, badges: statusBadge(item.status) + ' <span class="ref-card">' + KIND + " · group " + h(item.group) + "</span>", layer: back }),
    '<section class="def-canon">' + canonical(item) + "</section>",
    '<section class="def-uses">' + referenced(item) + "</section>",
  ];
  const crumbs = [a(DEPTH, paths.index(), "Dashboard"), a(DEPTH, paths.defs(), "Definition References"), h(item.id)];
  return page({ depth: DEPTH, title: "Definition Reference " + item.id, body: body.join("\n"), model, crumbs });
}
