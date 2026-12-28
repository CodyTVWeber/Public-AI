import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { findTransitions, matchBlock, parseConfig, render, repoPath, stackPosition, teamsCard } from "./mr-notify_core.mjs";

const config = `
# fake
[example.com/acme/shop/*]
webhook: https://hooks.example.com/abc
format: MR {n}/{total} - {title}\\n{url}
format_single: {title}\\n{url}

[example.com/acme/other]
webhook: https://hooks.example.com/def
`;

const mr = (iid, source, target) => ({ iid, project_id: 1, source_branch: source, target_branch: target });

describe("config", () => {
  const blocks = parseConfig(config);

  test("parses blocks and keys", () => {
    assert.equal(blocks.length, 2);
    assert.equal(blocks[0].webhook, "https://hooks.example.com/abc");
  });

  test("matches by glob on the repo path", () => {
    assert.equal(matchBlock(blocks, "example.com/acme/shop/web").webhook, "https://hooks.example.com/abc");
    assert.equal(matchBlock(blocks, "example.com/acme/other").webhook, "https://hooks.example.com/def");
    assert.equal(matchBlock(blocks, "example.com/acme/nope"), null);
  });

  test("repoPath reads host and project from an MR url", () => {
    assert.equal(repoPath("https://example.com/acme/shop/web/-/merge_requests/7"), "example.com/acme/shop/web");
    assert.equal(repoPath("https://example.com/acme"), null);
  });
});

describe("render", () => {
  const block = parseConfig(config)[0];

  test("stacked uses format", () => {
    assert.equal(render(block, { n: 2, total: 4, title: "Draft: Add rates", url: "u" }), "MR 2/4 - Add rates\nu");
  });

  test("single uses format_single", () => {
    assert.equal(render(block, { n: 1, total: 1, title: "Add rates", url: "u" }), "Add rates\nu");
  });

  test("absent format falls back to title and url", () => {
    assert.equal(render({}, { n: 1, total: 1, title: "T", url: "u" }), "T\nu");
  });
});

describe("stackPosition", () => {
  const a = mr(1, "a", "main");
  const b = mr(2, "b", "a");
  const c = mr(3, "c", "b");
  const lone = mr(4, "x", "main");

  test("position and total along a linear chain", () => {
    assert.deepEqual(stackPosition(b, [a, b, c, lone]), { n: 2, total: 3 });
    assert.deepEqual(stackPosition(a, [a, b, c, lone]), { n: 1, total: 3 });
    assert.deepEqual(stackPosition(c, [a, b, c, lone]), { n: 3, total: 3 });
  });

  test("unstacked MR is one of one", () => {
    assert.deepEqual(stackPosition(lone, [a, b, c, lone]), { n: 1, total: 1 });
  });

  test("a branch cycle terminates", () => {
    const x = mr(5, "x", "y");
    const y = mr(6, "y", "x");
    assert.equal(stackPosition(x, [x, y]).total, 2);
  });
});

describe("findTransitions", () => {
  test("posts only MRs seen as draft that are now ready", () => {
    const state = { drafts: { "1!1": true, "1!2": true } };
    const mrs = [{ ...mr(1, "a", "main"), draft: false }, { ...mr(2, "b", "main"), draft: true }, { ...mr(3, "c", "main"), draft: false }];
    const { drafts, ready } = findTransitions(state, mrs);
    assert.deepEqual(ready.map((m) => m.iid), [1]);
    assert.deepEqual(drafts, { "1!2": true });
  });

  test("first run seeds drafts and posts nothing", () => {
    const { ready, drafts } = findTransitions({ drafts: {} }, [{ ...mr(1, "a", "main"), draft: true }, { ...mr(2, "b", "main"), draft: false }]);
    assert.deepEqual(ready, []);
    assert.deepEqual(drafts, { "1!1": true });
  });
});

describe("teamsCard", () => {
  test("one TextBlock per line in an adaptive card", () => {
    const card = teamsCard("one\ntwo");
    assert.equal(card.attachments[0].content.body.length, 2);
    assert.equal(card.attachments[0].content.body[1].text, "two");
  });
});
