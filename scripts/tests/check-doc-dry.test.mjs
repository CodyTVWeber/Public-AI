import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(ROOT, "scripts", "lint", "check-doc-dry.mjs");
const FACT = "The retry queue drains every five minutes and pages the owner whenever a job stays blocked past the limit.";
const OTHER = "Billing exports run nightly, land in the shared bucket, and are pruned after thirty days by a scheduled sweep job.";

function tempDir() {
  return mkdtempSync(join(tmpdir(), "doc-dry-"));
}

function put(dir, rel, text) {
  const file = join(dir, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

function gitRepo(dir) {
  const run = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  run("init", "-q");
  run("config", "user.name", "tester");
  run("config", "user.email", "tester@localhost");
  run("config", "commit.gpgsign", "false");
  return run;
}

function lint(dir, ...args) {
  const result = spawnSync("node", [SCRIPT, ...args], { cwd: dir, encoding: "utf8" });
  const violations = result.stdout ? JSON.parse(result.stdout).violations : [];
  return { rc: result.status, violations, stderr: result.stderr };
}

function withDir(fn) {
  const dir = tempDir();
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("clean docs pass", () => {
  withDir((dir) => {
    put(dir, "a.md", `# A\n\n${FACT}\n`);
    put(dir, "b.md", `# B\n\n${OTHER}\n`);
    const out = lint(dir, ".");
    assert.equal(out.rc, 0);
    assert.deepEqual(out.violations, []);
  });
});

test("a symlinked doc is not a duplicate of its target", () => {
  withDir((dir) => {
    put(dir, "skill/guide.md", `# A\n\n${FACT}\n`);
    symlinkSync("guide.md", join(dir, "skill", "entry.md"));
    assert.deepEqual(lint(dir, ".").violations, []);
  });
});

test("cross-file duplicate is reported with both locations", () => {
  withDir((dir) => {
    put(dir, "a.md", `# A\n\nIntro line.\n\n${FACT}\n`);
    put(dir, "b.md", `# B\n\n${FACT}\n`);
    const out = lint(dir, ".");
    assert.equal(out.rc, 1);
    assert.equal(out.violations.length, 1);
    const [v] = out.violations;
    assert.equal(v.rule, "duplicate");
    assert.equal(v.file, "b.md");
    assert.equal(v.line, 3);
    assert.equal(v.otherFile, "a.md");
    assert.equal(v.otherLine, 5);
    assert.match(v.text, /^the retry queue drains every five minutes/);
  });
});

test("case, punctuation, and wrapping differences still match", () => {
  withDir((dir) => {
    put(dir, "a.md", `${FACT}\n`);
    put(dir, "b.md", `- THE retry queue drains, every five minutes,\n  and pages the owner whenever a job\n  stays blocked past the limit!\n`);
    assert.equal(lint(dir, ".").rc, 1);
  });
});

test("same-file duplicate is reported", () => {
  withDir((dir) => {
    put(dir, "a.md", `# A\n\n${FACT}\n\n${OTHER}\n\n${FACT}\n`);
    const out = lint(dir, ".");
    assert.equal(out.rc, 1);
    assert.equal(out.violations[0].file, "a.md");
    assert.equal(out.violations[0].otherFile, "a.md");
    assert.equal(out.violations[0].line, 7);
    assert.equal(out.violations[0].otherLine, 3);
  });
});

test("html duplicates markdown", () => {
  withDir((dir) => {
    put(dir, "notes.md", `# Notes\n\n${FACT}\n`);
    put(dir, "page.html", `<html><head><style>p { color: red; }</style></head><body>\n<h1>Page</h1>\n<p class="x">The <b>retry queue</b> drains every five minutes and pages the owner\nwhenever a job stays blocked past the limit.</p>\n<script>var x = 1;</script></body></html>\n`);
    const out = lint(dir, ".");
    assert.equal(out.rc, 1);
    assert.equal(out.violations.length, 1);
    assert.deepEqual([out.violations[0].file, out.violations[0].otherFile].sort(), ["notes.md", "page.html"]);
  });
});

test("front matter, code fences, link urls, and short overlaps are ignored", () => {
  withDir((dir) => {
    put(dir, "a.md", `---\ntitle: ${FACT}\n---\n\n\`\`\`\n${OTHER}\n\`\`\`\n\nSee [the guide](https://example.com/one/two/three/four/five/six/seven/eight/nine/ten/eleven/twelve).\n`);
    put(dir, "b.md", `---\ntitle: ${FACT}\n---\n\n\`\`\`\n${OTHER}\n\`\`\`\n\nSee [the guide](https://example.com/one/two/three/four/five/six/seven/eight/nine/ten/eleven/twelve) first.\n`);
    put(dir, "c.md", "The queue drains every five minutes.\n");
    put(dir, "d.md", "The queue drains every five minutes.\n");
    assert.equal(lint(dir, ".").rc, 0);
  });
});

test("k is configurable by flag and config", () => {
  withDir((dir) => {
    put(dir, "a.md", "The queue drains every five minutes.\n");
    put(dir, "b.md", "The queue drains every five minutes.\n");
    assert.equal(lint(dir, ".").rc, 0);
    assert.equal(lint(dir, "--k", "5", ".").rc, 1);
    put(dir, ".doc-dry.json", JSON.stringify({ k: 5 }));
    assert.equal(lint(dir, ".").rc, 1);
    assert.equal(lint(dir, "--k", "7", ".").rc, 0);
  });
});

test("ignore globs and default skips drop files", () => {
  withDir((dir) => {
    put(dir, "a.md", `${FACT}\n`);
    put(dir, "mirror/a.md", `${FACT}\n`);
    put(dir, "CHANGELOG.md", `${FACT}\n`);
    put(dir, "node_modules/p/readme.md", `${FACT}\n`);
    put(dir, "LICENSE.md", `${FACT}\n`);
    assert.equal(lint(dir, ".").rc, 1);
    put(dir, ".doc-dry.json", JSON.stringify({ ignore: ["mirror/**"] }));
    assert.equal(lint(dir, ".").rc, 0);
  });
});

test("owned section outside its owner is a violation", () => {
  withDir((dir) => {
    put(dir, ".doc-dry.json", JSON.stringify({ owners: { "Open questions": "docs/**/open-questions.md" } }));
    put(dir, "docs/search/open-questions.md", "# Open questions\n\n- Which index do we use?\n");
    put(dir, "docs/search/design.md", "# Design\n\n## Open Questions\n\n- Who owns rollout?\n");
    put(dir, "docs/search/page.html", "<h2>Open questions</h2><p>Later.</p>\n");
    const out = lint(dir, ".");
    assert.equal(out.rc, 1);
    assert.deepEqual(out.violations.map((v) => [v.rule, v.file, v.line]), [
      ["owned-section", "docs/search/design.md", 3],
      ["owned-section", "docs/search/page.html", 1],
    ]);
    assert.match(out.violations[0].detail, /docs\/\*\*\/open-questions\.md/);
  });
});

test("owned heading inside a code fence is not a heading", () => {
  withDir((dir) => {
    put(dir, ".doc-dry.json", JSON.stringify({ owners: { Glossary: "docs/glossary.md" } }));
    put(dir, "docs/a.md", "# A\n\n```md\n## Glossary\n```\n");
    assert.equal(lint(dir, ".").rc, 0);
  });
});

test("dry-ok with a reason suppresses the duplicate", () => {
  withDir((dir) => {
    put(dir, "a.md", `${FACT}\n`);
    put(dir, "b.md", `${FACT} <!-- dry-ok: quoted on purpose for the tutorial -->\n`);
    assert.equal(lint(dir, ".").rc, 0);
  });
});

test("dry-ok alone above a block covers that block", () => {
  withDir((dir) => {
    put(dir, "a.md", `${FACT}\n`);
    put(dir, "b.md", `# B\n\n<!-- dry-ok: tutorial copy -->\n\n${FACT}\n\n${OTHER}\n`);
    assert.equal(lint(dir, ".").rc, 0);
    put(dir, "c.md", `# C\n\n${OTHER}\n`);
    assert.equal(lint(dir, ".").rc, 1);
  });
});

test("dry-ok without a reason is itself a violation and suppresses nothing", () => {
  withDir((dir) => {
    put(dir, "a.md", `${FACT}\n`);
    put(dir, "b.md", `${FACT} <!-- dry-ok -->\n`);
    put(dir, "c.md", "# C\n\nText. <!-- dry-ok: -->\n");
    const out = lint(dir, ".");
    assert.equal(out.rc, 1);
    const rules = out.violations.map((v) => `${v.rule}:${v.file}`).sort();
    assert.deepEqual(rules, ["dry-ok-reason:b.md", "dry-ok-reason:c.md", "duplicate:b.md"]);
  });
});

test("dry-ok quoted in code is not parsed", () => {
  withDir((dir) => {
    put(dir, "a.md", "Write `<!-- dry-ok -->` to skip.\n\n```\n<!-- dry-ok -->\n```\n");
    assert.equal(lint(dir, ".").rc, 0);
  });
});

test("--staged checks staged docs against the whole repo", () => {
  withDir((dir) => {
    const run = gitRepo(dir);
    put(dir, "a.md", `${FACT}\n`);
    put(dir, "old1.md", `${OTHER}\n`);
    put(dir, "old2.md", `${OTHER}\n`);
    run("add", "-A");
    run("commit", "-q", "-m", "base");
    put(dir, "b.md", `${FACT}\n`);
    run("add", "b.md");
    const out = lint(dir, "--staged");
    assert.equal(out.rc, 1);
    assert.deepEqual(out.violations.map((v) => [v.file, v.otherFile]), [["b.md", "a.md"]]);
    run("reset", "-q");
    assert.equal(lint(dir, "--staged").rc, 0);
  });
});

test("--hook exits 2 on a violation in the edited doc and 0 otherwise", () => {
  withDir((dir) => {
    gitRepo(dir);
    put(dir, "a.md", `${FACT}\n`);
    put(dir, "b.md", `${FACT}\n`);
    put(dir, "c.md", `${OTHER}\n`);
    put(dir, "notes.txt", `${FACT}\n`);
    const hook = (file) => spawnSync("node", [SCRIPT, "--hook"], {
      cwd: dir,
      input: JSON.stringify({ tool_input: { file_path: join(dir, file) } }),
      encoding: "utf8",
    });
    const bad = hook("a.md");
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /single-source-docs/);
    assert.match(bad.stderr, /a\.md:1/);
    assert.equal(hook("c.md").status, 0);
    assert.equal(hook("notes.txt").status, 0);
    assert.equal(hook("missing.md").status, 0);
    const garbage = spawnSync("node", [SCRIPT, "--hook"], { cwd: dir, input: "not json", encoding: "utf8" });
    assert.equal(garbage.status, 0);
  });
});

test("--hook and --staged ignore legacy duplicates on untouched lines", () => {
  withDir((dir) => {
    const run = gitRepo(dir);
    put(dir, "a.md", `${FACT}\n`);
    put(dir, "b.md", `${FACT}\n\nTail line.\n`);
    run("add", "-A");
    run("commit", "-q", "-m", "base");
    const hook = (file) => spawnSync("node", [SCRIPT, "--hook"], {
      cwd: dir,
      input: JSON.stringify({ tool_input: { file_path: join(dir, file) } }),
      encoding: "utf8",
    }).status;
    assert.equal(hook("b.md"), 0);
    put(dir, "b.md", `${FACT}\n\nTail line changed.\n`);
    assert.equal(hook("b.md"), 0);
    put(dir, "b.md", `${OTHER}\n\nTail line changed.\n`);
    run("add", "b.md");
    assert.equal(lint(dir, "--staged").rc, 0);
    put(dir, "b.md", `${OTHER}\n\n${FACT}\n`);
    assert.equal(hook("b.md"), 2);
    run("add", "b.md");
    assert.equal(lint(dir, "--staged").rc, 1);
  });
});

test("--help documents every mode, and bad input exits 2", () => {
  withDir((dir) => {
    const help = spawnSync("node", [SCRIPT, "--help"], { cwd: dir, encoding: "utf8" });
    assert.equal(help.status, 0);
    for (const word of ["--staged", "--hook", "--k", ".doc-dry.json", "dry-ok"]) assert.ok(help.stdout.includes(word), word);
    assert.equal(lint(dir, "--bogus").rc, 2);
    assert.equal(lint(dir, "--k", "0", ".").rc, 2);
    assert.equal(lint(dir, "nowhere").rc, 2);
    put(dir, ".doc-dry.json", "{nope");
    assert.equal(lint(dir, ".").rc, 2);
  });
});

test("the script is executable", () => {
  chmodSync(SCRIPT, 0o755);
  const result = spawnSync(SCRIPT, ["--help"], { encoding: "utf8" });
  assert.equal(result.status, 0);
});
