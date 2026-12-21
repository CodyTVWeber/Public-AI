import { escapeHtml as h } from "./html.mjs";
import { badge, statTiles } from "./overview.mjs";
import { groupByMethod, nextUp, TONE_BY_SAFETY } from "./resolution.mjs";

const chip = (text, tone, href) => {
  const cls = "tchip " + h(tone);
  return href ? '<a class="' + cls + '" href="' + h(href) + '">' + h(text) + "</a>" : '<span class="' + cls + '">' + h(text) + "</span>";
};

const checkpointChip = (id, model, links) => {
  const cp = model.checkpoints.find((c) => c.id === id);
  return chip(cp?.label ?? id, TONE_BY_SAFETY[cp?.safety] ?? "quiet", links.checkpoint(id));
};

function chipsHtml(item, model, links) {
  const method = chip(item.method.label, item.method.kind === "human" ? "human" : "ai", links.method(item.method));
  const owner = item.owner ? [chip(item.ownerLabel ?? item.owner, "owner", links.owner?.(item.owner))] : [];
  const gap = chip(item.gap.label, "gap", links.gap(item.gap));
  const cps = item.checkpoints.map((id) => checkpointChip(id, model, links));
  return '<span class="tchips">' + [method, ...owner, gap, ...cps].join("") + "</span>";
}

function scenarioHtml(item, links) {
  const href = links.scenario?.(item.scenario);
  const text = item.scenarioLabel ?? item.scenario;
  return href ? '<a href="' + h(href) + '">' + h(text) + "</a>" : h(text);
}

function rowHtml(item, model, links) {
  const scenario = item.scenario ? '<span class="tscenario">' + scenarioHtml(item, links) + "</span>" : "";
  return '<li class="trow" data-method="' + h(item.method.id) + '"><span class="rank">' + item.method.rank + '</span><span class="tbody"><span class="action">' + h(item.action) + "</span>" + scenario + chipsHtml(item, model, links) + "</span></li>";
}

function groupHtml({ method, items }, model, links) {
  if (!items.length) return "";
  const rows = items.map((i) => rowHtml(i, model, links)).join("");
  return '<section class="todo-group" data-method="' + h(method.id) + '"><h2>' + h(method.label) + " " + badge(items.length) + '</h2><p class="lede">' + h(method.how) + '</p><ul class="todo-queue">' + rows + "</ul></section>";
}

function pillsHtml(groups, total) {
  const pill = (id, label, on) => '<button type="button" data-method="' + h(id) + '"' + (on ? ' class="on"' : "") + ">" + h(label) + "</button>";
  const each = groups.map(({ method, items }) => pill(method.id, method.label + " " + items.length, false));
  return '<div class="filters" id="methods">' + [pill("", "All " + total, true), ...each].join("") + "</div>";
}

const nextUpHtml = (items, model, links) =>
  items.length ? '<section class="next-up"><h2>Next up</h2><ul class="todo-queue">' + items.map((i) => rowHtml(i, model, links)).join("") + "</ul></section>" : "";

const legendHtml = () =>
  '<p class="legend">Checkpoints: ' + chip("read-only", "go") + chip("local-write", "warn") + chip("never-write", "issue") + "</p>";

export function todoQueueHtml({ model, items, links, nextCount = 3 }) {
  const groups = groupByMethod(model.methods, items);
  const tiles = statTiles([{ value: items.length, label: "To-do items" }, { value: model.checkpoints.length, label: "Checkpoints" }]);
  const body = groups.map((g) => groupHtml(g, model, links)).join("");
  return tiles + nextUpHtml(nextUp(items, nextCount), model, links) + legendHtml() + pillsHtml(groups, items.length) + '<div id="todo">' + body + "</div>";
}

const mdChecks = (item, model, ref) => item.checkpoints.map((id) => ref("checkpoint", model.checkpoints.find((c) => c.id === id) ?? { id, label: id }));

const mdEntity = ({ kind, id, label }, ref) => (label ? ref(kind, { id, label }) : id);

function mdLine(item, model, ref) {
  const parts = [item.action + "."];
  if (item.scenario) parts.push("Scenario: " + mdEntity({ kind: "scenario", id: item.scenario, label: item.scenarioLabel }, ref) + ".");
  parts.push("Gap: " + ref("gap", item.gap) + ".");
  if (item.checkpoints.length) parts.push("Checkpoints: " + mdChecks(item, model, ref).join(", ") + ".");
  if (item.owner) parts.push("Owner: " + mdEntity({ kind: "person", id: item.owner, label: item.ownerLabel }, ref) + ".");
  return "- [ ] " + parts.join(" ");
}

export function todoQueueBlocks({ model, items, ref, nextCount = 3 }) {
  const lines = (list) => ({ t: "p", text: list.map((i) => mdLine(i, model, ref)).join("\n") });
  const next = nextUp(items, nextCount);
  const head = next.length ? [{ t: "h", level: 2, text: "Next up" }, lines(next)] : [];
  const groups = groupByMethod(model.methods, items).filter((g) => g.items.length);
  const sections = groups.flatMap((g) => [{ t: "h", level: 2, text: g.method.label + " (" + g.items.length + ")" }, lines(g.items)]);
  return [...head, ...sections];
}

export const TODO_CSS = `
.todo-queue{list-style:none;margin:8px 0 20px;padding:0;border:1px solid var(--line);border-radius:10px;background:var(--card);overflow:hidden}
.trow{display:flex;gap:12px;align-items:flex-start;padding:10px 14px;border-top:1px solid var(--line)}
.trow:first-child{border-top:0}
.trow .rank{flex:none;width:22px;height:22px;border-radius:50%;background:var(--muted);color:var(--bg);font:600 12px/22px system-ui,sans-serif;text-align:center}
.tbody{display:flex;flex-direction:column;gap:6px;min-width:0}
.trow .action{font-weight:600;color:var(--fg)}
.tscenario{color:var(--muted);font-size:13px}
.tchips{display:flex;flex-wrap:wrap;gap:6px}
.tchip{display:inline-block;padding:1px 9px;border-radius:999px;border:1px solid var(--line);font-size:12px;line-height:20px;text-decoration:none;color:var(--fg);background:var(--bg)}
.tchip.ai{background:var(--okbg);color:var(--ok);border-color:transparent}
.tchip.human{background:var(--softbg);color:var(--soft);border-color:transparent}
.tchip.owner{color:var(--muted)}
.tchip.gap{color:var(--link)}
.tchip.go{background:var(--okbg);color:var(--ok);border-color:transparent}
.tchip.warn{background:var(--softbg);color:var(--soft);border-color:transparent}
.tchip.issue{background:var(--hardbg);color:var(--hard);border-color:transparent}
.next-up .todo-queue{border-color:var(--link)}
.legend{color:var(--muted);font-size:13px}
.legend .tchip{margin-left:6px}
`;

export const TODO_FILTER_JS = `function filterTodo(method) {
  document.querySelectorAll("#todo li").forEach((li) => { li.hidden = Boolean(method) && li.dataset.method !== method; });
  document.querySelectorAll("#todo section").forEach((s) => { s.hidden = Boolean(method) && s.dataset.method !== method; });
}
function wireTodo() {
  document.querySelectorAll("#methods button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("#methods button").forEach((o) => o.classList.toggle("on", o === b));
    filterTodo(b.dataset.method);
  }));
}`;
