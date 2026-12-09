import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadReport, main } from "./activate-ai.mjs";
import { parseCopies } from "./activate-copies.mjs";
import { aiKind, classesFor, dependentBasenames } from "./activate-paths.mjs";
import { parseMap, select } from "./activate-select.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const pack = path.resolve(here, "..");
const mapText = readFileSync(path.join(here, "activate-ai.map"), "utf8");
const map = parseMap(mapText);
const copies = parseCopies("shared/*.md\trepo/setup-repo/assets/rules/\n!shared/README.md\n");
const gitEnv = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "tester",
  GIT_AUTHOR_EMAIL: "tester.example",
  GIT_COMMITTER_NAME: "tester",
  GIT_COMMITTER_EMAIL: "tester.example",
};

function aiHas(report, filePath) {
  return report.ai.some((row) => row.path === filePath);
}

function trackedFor() {
  return new Set([
    "src/app.py",
    "src/auth/login.py",
    "docs/guide.md",
    "shared/lint-docs.sh",
    "shared/lint-docs.test.sh",
    "shared/clean-code.md",
    "shared/README.md",
    "repo/setup-repo/assets/rules/clean-code.md",
    "repo/setup-repo/assets/rules/README.md",
    "repo/run-all.sh",
    "demo/SKILL.md",
    "demo/scripts/widget.sh",
    "demo/scripts/tests/widget.test.sh",
  ]);
}

describe("classesFor", () => {
  test("marks a component as ui and code", () => {
    const names = classesFor("src/components/Button.tsx");
    assert.equal(names.includes("ui"), true);
    assert.equal(names.includes("code"), true);
    assert.equal(names.includes("docs"), false);
  });

  test("marks markdown as docs", () => {
    const names = classesFor("docs/guide.md");
    assert.equal(names.includes("docs"), true);
    assert.equal(names.includes("code"), false);
  });

  test("marks a test file as test only", () => {
    const names = classesFor("repo/run-all.test.sh");
    assert.equal(names.includes("test"), true);
    assert.equal(names.includes("code"), false);
    assert.equal(names.includes("script"), false);
  });

  test("marks a skill file as catalog", () => {
    const names = classesFor("engineering/tdd/SKILL.md");
    assert.equal(names.includes("catalog"), true);
    assert.equal(names.includes("docs"), true);
  });
});

describe("aiKind", () => {
  test("a check script is a check and its test is not", () => {
    assert.equal(aiKind("repo/check-privacy.sh"), "check");
    assert.equal(aiKind("shared/lint-docs.sh"), "check");
    assert.equal(aiKind("repo/check-test-time.test.sh"), "");
    assert.equal(aiKind("shared/tests/check-db-outcome.test.mjs"), "");
  });
});

describe("dependentBasenames", () => {
  test("skips a generic script name", () => {
    assert.deepEqual(dependentBasenames(["repo/lib.sh", "repo/activate-ai.mjs"]), ["activate-ai.mjs"]);
  });
});

describe("select", () => {
  const tracked = trackedFor();
  const skillDirs = ["demo"];

  test("pairs a script with its test and loads code rules", () => {
    const report = select({
      base: "main",
      changed: ["demo/scripts/widget.sh"],
      tracked,
      map,
      copies,
      skillDirs,
    });
    assert.equal(report.full, false);
    assert.equal(report.tests.includes("demo/scripts/tests/widget.test.sh"), true);
    assert.equal(aiHas(report, "shared/clean-code.md"), true);
    assert.equal(aiHas(report, "demo/SKILL.md"), true);
    assert.equal(report.tests.includes("shared/lint-docs.test.sh"), false);
  });

  test("a docs change runs the docs check and skips code rules", () => {
    const report = select({
      base: "main",
      changed: ["docs/guide.md"],
      tracked,
      map,
      copies,
      skillDirs: [],
    });
    assert.equal(report.full, false);
    assert.equal(report.tests.includes("shared/lint-docs.test.sh"), true);
    assert.equal(aiHas(report, "shared/lint-docs.sh"), true);
    assert.equal(aiHas(report, "shared/clean-code.md"), false);
  });

  test("a changed .md is never selected as a test, even with a tests-like name", () => {
    const changed = ["shared/tests.md", "development/review/review-tests/review-tests.md", "docs/guide.md"];
    const report = select({
      base: "main",
      changed,
      tracked: new Set([...changed, ...trackedFor()]),
      map,
      copies,
      skillDirs: [],
    });
    assert.equal(report.full, false);
    assert.equal(report.tests.some((file) => !/\.test\.(sh|mjs)$/.test(file)), false);
    assert.equal(report.tests.includes("shared/lint-docs.test.sh"), true);
  });

  test("suite machinery turns the whole suite on", () => {
    const report = select({
      base: "main",
      changed: ["repo/run-all.sh"],
      tracked,
      map,
      copies,
      skillDirs: [],
    });
    assert.equal(report.full, true);
    assert.deepEqual(report.tests, []);
    assert.equal(report.reason, "suite machinery changed");
  });

  test("a rule change pulls its copy and the copy check", () => {
    const report = select({
      base: "main",
      changed: ["shared/clean-code.md"],
      tracked,
      map,
      copies,
      skillDirs: [],
    });
    assert.equal(report.impacted.includes("repo/setup-repo/assets/rules/clean-code.md"), true);
    assert.equal(aiHas(report, "repo/setup-repo/scripts/check-copies.sh"), true);
  });

  test("an excluded rule does not pull a copy", () => {
    const report = select({
      base: "main",
      changed: ["shared/README.md"],
      tracked,
      map,
      copies,
      skillDirs: [],
    });
    assert.equal(report.impacted.includes("repo/setup-repo/assets/rules/README.md"), false);
  });

  test("a test change includes its script", () => {
    const report = select({
      base: "main",
      changed: ["demo/scripts/tests/widget.test.sh"],
      tracked,
      map,
      copies,
      skillDirs,
    });
    assert.equal(report.impacted.includes("demo/scripts/widget.sh"), true);
    assert.equal(report.tests.includes("demo/scripts/tests/widget.test.sh"), true);
  });

  test("an auth path loads the privacy check", () => {
    const report = select({
      base: "main",
      changed: ["src/auth/login.py"],
      tracked,
      map,
      copies,
      skillDirs: [],
    });
    assert.equal(aiHas(report, "repo/PRIVACY.md"), true);
    assert.equal(aiHas(report, "repo/check-privacy.sh"), true);
  });

  test("nothing changed selects nothing", () => {
    const report = select({ base: "main", changed: [], tracked, map, copies, skillDirs: [] });
    assert.equal(report.full, false);
    assert.deepEqual(report.tests, []);
    assert.equal(report.reason, "nothing changed");
  });
});

describe("map", () => {
  test("every path exists in the pack", () => {
    for (const row of map) assert.equal(existsSync(path.join(pack, row.path)), true, row.path);
  });
});

describe("main", () => {
  test("rejects a missing base", () => {
    assert.equal(main([]), 2);
  });

  test("help exits ok", () => {
    assert.equal(main(["--help"]), 0);
  });
});

describe("loadReport", () => {
  test("a source edit impacts a file that names it", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "activate-ai-"));
    try {
      git(dir, ["init", "-q", "-b", "main"]);
      mkdirSync(path.join(dir, "src"));
      writeFileSync(path.join(dir, "src/widget.py"), "x = 1\n");
      writeFileSync(path.join(dir, "notes.md"), "see widget.py\n");
      git(dir, ["add", "-A"]);
      git(dir, ["commit", "-q", "-m", "init"]);
      git(dir, ["checkout", "-q", "-b", "edit"]);
      writeFileSync(path.join(dir, "src/widget.py"), "x = 2\n");
      git(dir, ["add", "-A"]);
      git(dir, ["commit", "-q", "-m", "edit"]);
      const report = loadReport({
        root: dir,
        base: "main",
        mapPath: path.join(here, "activate-ai.map"),
        copiesPath: path.join(dir, "none"),
        print: "json",
      });
      assert.equal(report.full, false);
      assert.equal(report.impacted.includes("notes.md"), true);
      assert.equal(aiHas(report, "shared/clean-code.md"), true);
      assert.equal(main(["--root", dir, "--copies", path.join(dir, "none"), "no-such"]), 3);
      assert.equal(main(["--root", path.join(dir, "missing"), "main"]), 3);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("run-all --changed", () => {
  test("runs the edited test and skips the other", () => {
    const dir = tempSuite();
    try {
      const out = execFileSync("bash", [path.join(dir, "repo/run-all.sh"), "--changed", "main"], {
        cwd: dir, env: gitEnv, encoding: "utf8",
      });
      assert.match(out, /keep-2/);
      assert.equal(out.includes("drop"), false);
      assert.match(out, /activated/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("a runner edit runs every test", () => {
    const dir = tempSuite();
    try {
      writeFileSync(path.join(dir, "repo/run-all.sh"), readFileSync(path.join(dir, "repo/run-all.sh"), "utf8") + "\n");
      git(dir, ["add", "-A"]);
      git(dir, ["commit", "-q", "-m", "runner"]);
      const out = execFileSync("bash", [path.join(dir, "repo/run-all.sh"), "--changed", "main"], {
        cwd: dir, env: gitEnv, encoding: "utf8",
      });
      assert.match(out, /keep-2/);
      assert.match(out, /drop/);
      assert.match(out, /\(full\)/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

function tempSuite() {
  const dir = mkdtempSync(path.join(tmpdir(), "activate-run-"));
  const repo = path.join(dir, "repo");
  mkdirSync(repo, { recursive: true });
  for (const name of [
    "run-all.sh", "activate-ai.mjs", "activate-select.mjs", "activate-paths.mjs",
    "activate-copies.mjs", "activate-git.mjs", "activate-ai.map",
  ]) {
    cpSync(path.join(here, name), path.join(repo, name));
  }
  mkdirSync(path.join(dir, "shared"));
  writeFileSync(path.join(dir, "shared/keep.test.sh"), "#!/usr/bin/env bash\necho keep\n");
  writeFileSync(path.join(dir, "shared/drop.test.sh"), "#!/usr/bin/env bash\necho drop\n");
  git(dir, ["init", "-q", "-b", "main"]);
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-q", "-m", "init"]);
  git(dir, ["checkout", "-q", "-b", "edit"]);
  writeFileSync(path.join(dir, "shared/keep.test.sh"), "#!/usr/bin/env bash\necho keep-2\n");
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-q", "-m", "edit"]);
  return dir;
}

function git(cwd, args) {
  execFileSync("git", args, { cwd, env: gitEnv, encoding: "utf8" });
}
