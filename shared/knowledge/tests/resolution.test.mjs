import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_METHODS, groupByMethod, nextUp, resolutionViolations, todoItems } from "../resolution.mjs";
import { TODO_CSS, todoQueueBlocks, todoQueueHtml } from "../todo-queue.mjs";

const checkpoints = [
  { id: "sandbox-db", label: "Sandbox DB", safety: "local-write" },
  { id: "log-read", label: "Log read", safety: "read-only" },
  { id: "vendor-view", label: "Vendor view", safety: "never-write" },
];

const step = (method, extra = {}) => ({ method, action: "Do " + method, ...extra });

const model = (gaps) => ({ methods: DEFAULT_METHODS, checkpoints, gaps });

const goodGap = { id: "G1", status: "open", owner: "Team A", resolveBy: [
  step("ai-local-run", { scenario: "Run it", checkpoints: ["sandbox-db"] }),
  step("ai-observe", { checkpoints: ["log-read"] }),
  step("ask-human"),
] };

test("a well-formed gap passes every rule", () => {
  assert.deepEqual(resolutionViolations(model([goodGap])), []);
});

test("a non-clarified gap needs a resolveBy and a clarified one carries none", () => {
  const out = resolutionViolations(model([{ id: "G2", status: "open" }, { id: "G3", status: "clarified", resolveBy: [step("ask-human")] }]));
  assert.equal(out.length, 2);
  assert.match(out[0], /G2.*at least one resolveBy/);
  assert.match(out[1], /G3.*clarified/);
});

test("refs must resolve", () => {
  const out = resolutionViolations(model([{ id: "G4", status: "open", resolveBy: [step("ai-read-code", { checkpoints: ["nope"] }), step("magic")] }]));
  assert.ok(out.some((m) => /unknown checkpoint "nope"/.test(m)));
  assert.ok(out.some((m) => /unknown method "magic"/.test(m)));
});

test("a human step before an AI step fails the rank order", () => {
  const out = resolutionViolations(model([{ id: "G5", status: "open", resolveBy: [step("ask-human"), step("ai-read-code")] }]));
  assert.ok(out.some((m) => /not ordered by method rank/.test(m)));
});

test("only a method that writes may name a local-write checkpoint, and only with a scenario", () => {
  const out = resolutionViolations(model([
    { id: "G6", status: "open", resolveBy: [step("ai-observe", { checkpoints: ["sandbox-db"] })] },
    { id: "G7", status: "open", resolveBy: [step("ai-local-run", { checkpoints: ["vendor-view"] })] },
  ]));
  assert.ok(out.some((m) => /G6.*local-write/.test(m)));
  assert.ok(out.some((m) => /G7.*never-write/.test(m)));
  assert.ok(out.some((m) => /G7.*needs a scenario/.test(m)));
});

test("a gap carrying nextSteps fails", () => {
  const out = resolutionViolations(model([{ ...goodGap, nextSteps: ["x"] }]));
  assert.match(out[0], /nextSteps/);
});

test("a human method ranked before an AI method fails", () => {
  const methods = [{ id: "h", rank: 1, kind: "human" }, { id: "a", rank: 2, kind: "ai" }];
  assert.ok(resolutionViolations({ methods, checkpoints: [], gaps: [] }).some((m) => /human method ranks before/.test(m)));
});

test("items sort by method rank and next up takes each gap's first step", () => {
  const second = { id: "G8", status: "open", resolveBy: [step("ai-read-code"), step("ask-human")] };
  const items = todoItems({ methods: DEFAULT_METHODS, gaps: [second, goodGap, { id: "G9", status: "clarified" }] });
  assert.deepEqual(items.map((i) => i.method.id), ["ai-local-run", "ai-observe", "ai-read-code", "ask-human", "ask-human"]);
  assert.deepEqual(nextUp(items).map((i) => i.gap.id), ["G1", "G8"]);
  assert.deepEqual(groupByMethod(DEFAULT_METHODS, items).map((g) => g.items.length), [1, 1, 0, 1, 0, 2]);
});

const links = { gap: (g) => "#/" + g.id, method: (m) => "#/m/" + m.id, checkpoint: (id) => "#/c/" + id };

test("the queue html leads with the action, links every chip, and tints checkpoints by safety", () => {
  const items = todoItems({ methods: DEFAULT_METHODS, gaps: [goodGap] });
  const html = todoQueueHtml({ model: model([goodGap]), items, links });
  assert.match(html, /<h2>Next up<\/h2>/);
  assert.match(html, /<span class="action">Do ai-local-run<\/span>/);
  assert.match(html, /<a class="tchip warn" href="#\/c\/sandbox-db">Sandbox DB<\/a>/);
  assert.match(html, /<a class="tchip go" href="#\/c\/log-read">/);
  assert.match(html, /<a class="tchip human" href="#\/m\/ask-human">/);
  assert.match(html, /<a class="tchip gap" href="#\/G1">G1<\/a>/);
  assert.match(html, /<span class="tchip owner">Team A<\/span>/);
  assert.match(html, /<button type="button" data-method="ai-observe">AI: observe telemetry 1<\/button>/);
  assert.match(html, /All 3/);
  assert.match(TODO_CSS, /\.tchip\.issue/);
});

test("the queue html escapes authored text", () => {
  const gap = { id: "G1", status: "open", resolveBy: [step("ask-human", { action: "<b>x</b>" })] };
  const html = todoQueueHtml({ model: model([gap]), items: todoItems({ methods: DEFAULT_METHODS, gaps: [gap] }), links });
  assert.ok(!html.includes("<b>x</b>"));
});

test("the markdown blocks list next up then each method group with counts", () => {
  const items = todoItems({ methods: DEFAULT_METHODS, gaps: [goodGap] });
  const ref = (kind, e) => "{" + kind + ":" + e.id + "}";
  const blocks = todoQueueBlocks({ model: model([goodGap]), items, ref });
  assert.equal(blocks[0].text, "Next up");
  assert.ok(blocks.some((b) => b.text === "AI: local run (1)"));
  assert.match(blocks[1].text, /- \[ \] Do ai-local-run\. Scenario: Run it\. Gap: \{gap:G1\}\. Checkpoints: \{checkpoint:sandbox-db\}\. Owner: Team A\./);
});

import { byMethod, plays, playsBlocks, playsHtml, topPlays } from "../plays.mjs";

const playModel = () => {
  const gaps = [
    { id: "A", status: "open", resolveBy: [step("ai-local-run", { scenario: "sc1", checkpoints: ["sandbox-db"] }), step("ask-human", { owner: "p1" })] },
    { id: "B", status: "open", resolveBy: [step("ai-local-run", { scenario: "sc1" }), step("ai-observe", { checkpoints: ["log-read"] })] },
    { id: "C", status: "open", resolveBy: [step("ai-observe", { checkpoints: ["log-read"] }), step("ask-human", { owner: "p1" })] },
    { id: "D", status: "open", resolveBy: [step("ask-human", { owner: "p2" })] },
  ];
  return { methods: DEFAULT_METHODS, checkpoints, gaps, people: [{ id: "p1", name: "Pat One" }, { id: "p2", name: "Sam Two" }], scenarios: [{ id: "sc1", title: "Scenario one" }] };
};

const groupBy = byMethod({
  "ai-local-run": (i) => [{ kind: "scenario", id: i.step.scenario, label: "Scenario " + i.step.scenario }],
  "ai-observe": (i) => i.checkpoints.map((id) => ({ kind: "checkpoint", id, label: id })),
  "ask-human": (i) => [{ kind: "person", id: i.owner, label: i.owner }],
});

test("plays group the steps by ref, count distinct gaps, and rank by method then count", () => {
  const list = plays(playModel(), { groupBy });
  assert.deepEqual(list.map((p) => [p.method.id, p.group.id, p.count]), [["ai-local-run", "sc1", 2], ["ai-observe", "log-read", 2], ["ask-human", "p1", 2], ["ask-human", "p2", 1]]);
  assert.deepEqual(list[0].gaps.map((g) => g.id), ["A", "B"]);
  assert.equal(topPlays(list).length, 3);
});

test("play cards link every gap and the group, and the markdown lists them", () => {
  const list = plays(playModel(), { groupBy });
  const links = { gap: (g) => "#/" + g.id, group: (g) => "#/" + g.kind + "/" + g.id };
  const html = playsHtml({ plays: list, links, title: (p) => "Do " + p.group.id });
  assert.match(html, /<summary><span class="ptitle">Do sc1<\/span>.*2 gaps/);
  assert.match(html, /href="#\/scenario\/sc1"/);
  assert.match(html, /<a class="tchip gap" href="#\/A">A<\/a>/);
  const blocks = playsBlocks({ plays: list, ref: (k, e) => "{" + k + ":" + e.id + "}" });
  assert.match(blocks[1].text, /- AI: local run: Scenario sc1 \(2 gaps\): \{gap:A\}, \{gap:B\}/);
});

test("owner and scenario refs must resolve and free-text names fail", () => {
  const m = playModel();
  m.gaps[0].resolveBy[1] = step("ask-human", { owner: "nobody", action: "Ask Pat One" });
  m.gaps[1].resolveBy[0] = step("ai-local-run", { scenario: "missing" });
  const out = resolutionViolations(m);
  assert.ok(out.some((v) => /unknown owner "nobody"/.test(v)));
  assert.ok(out.some((v) => /unknown scenario "missing"/.test(v)));
  assert.ok(out.some((v) => /names Pat One in free text/.test(v)));
  assert.deepEqual(resolutionViolations(playModel()), []);
});

test("items carry owner and scenario labels and the queue links them", () => {
  const m = playModel();
  const items = todoItems({ ...m });
  assert.equal(items.find((i) => i.owner === "p1").ownerLabel, "Pat One");
  assert.equal(items.find((i) => i.scenario === "sc1").scenarioLabel, "Scenario one");
  const links = { gap: (g) => "#/" + g.id, method: (x) => "#/m/" + x.id, checkpoint: (id) => "#/c/" + id, owner: (id) => "#/p/" + id, scenario: (id) => "#/s/" + id };
  const html = todoQueueHtml({ model: m, items, links });
  assert.match(html, /<a class="tchip owner" href="#\/p\/p1">Pat One<\/a>/);
  assert.match(html, /<a href="#\/s\/sc1">Scenario one<\/a>/);
  const blocks = todoQueueBlocks({ model: m, items, ref: (k, e) => "{" + k + ":" + e.id + "}" });
  assert.ok(blocks.some((b) => /Scenario: \{scenario:sc1\}\./.test(b.text ?? "")));
  assert.ok(blocks.some((b) => /Owner: \{person:p1\}\./.test(b.text ?? "")));
});
