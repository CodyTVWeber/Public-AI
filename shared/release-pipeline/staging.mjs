import { pathToFileURL } from "node:url";
import { loadConfig } from "./lib/load-config.mjs";
import { promote } from "./lib/promote.mjs";
import { stagingDeploy } from "./lib/staging-deploy.mjs";
import { runSuites } from "./lib/suites.mjs";
import { evidencePassing, writeEvidence } from "./lib/evidence.mjs";
import { git, gitOut } from "./lib/git-run.mjs";
import { runChecks } from "./lib/checks-run.mjs";

export function dispatch(root, command, args) {
  const config = loadConfig(root);
  const execute = args.includes("--execute");
  if (command === "promote") return promoteRun({ root, config, args, execute });
  if (command === "staging-deploy") return deployMain(root, config, execute);
  if (command === "staging-tests") return testsMain(root, config);
  process.stderr.write("unknown staging command\n");
  return 2;
}

function promoteRun(job) {
  const { root, config, args, execute } = job;
  const checks = runChecks(root);
  if (!checks.ok) {
    process.stderr.write("checks failed; nothing promoted\n");
    return 1;
  }
  const commit = args.find((item) => item !== "--execute") || "HEAD";
  const result = promote({ root, config, commit, execute });
  if (!result.ok) {
    process.stderr.write(`${result.reason}\n`);
    return 1;
  }
  process.stdout.write(result.plan ? `plan promote ${result.commit}\n` : `promoted ${result.commit}\n`);
  return 0;
}

function deployMain(root, config, execute) {
  const result = stagingDeploy(root, config, execute);
  if (!result.ok) {
    process.stderr.write(`${result.reason}\n`);
    return 1;
  }
  process.stdout.write(result.plan ? "plan staging deploy\n" : "staging deploy pass\n");
  return 0;
}

function testsMain(root, config) {
  const suites = runSuites(root, config.staging.suites);
  const record = evidenceRecord(root, config, suites);
  writeEvidence(root, config, record);
  if (!suites.ok || !evidencePassing(record)) {
    process.stderr.write("staging marked failed; gate stays closed\n");
    return 1;
  }
  process.stdout.write("staging evidence written\n");
  return 0;
}

function evidenceRecord(root, config, suites) {
  const commit = gitOut(root, ["rev-parse", "HEAD"]);
  const stagingHead = gitOut(root, ["rev-parse", config.branches.staging]) || commit;
  return {
    commit,
    staging_head: stagingHead,
    contained: containedFlag(root, commit, stagingHead),
    deploy: suites.ok ? "pass" : "fail",
    suites: suites.results,
  };
}

function containedFlag(root, commit, stagingHead) {
  return git(root, ["merge-base", "--is-ancestor", commit, stagingHead]).status === 0 ? "true" : "false";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] || process.cwd();
  process.exit(dispatch(root, process.argv[3], process.argv.slice(4)));
}
