import { pathToFileURL } from "node:url";
import { loadConfig } from "./lib/load-config.mjs";
import { formatChecks, runChecks } from "./lib/checks-run.mjs";
import { formatLint, lintShell } from "./lib/lint-shell.mjs";
import {
  lintArchitecture,
  lintCleanCode,
  lintComplexity,
  lintDocs,
  lintImportCycles,
  lintNpmAudit,
  lintReleaseAge,
  lintStability,
} from "./lib/lint-tools.mjs";
import { startEphemeral, stopEphemeral } from "./lib/ephemeral-db.mjs";

export function dispatch(root, command, args) {
  if (command === "checks") return checksMain(root);
  if (command === "lint-shell") return lintShellMain(root, args);
  if (command === "lint-clean-code") return lintCleanMain(root, args);
  if (command === "lint-docs") return lintDocsMain(root, args);
  if (command === "import-cycles") return importCyclesMain(root, args);
  if (command === "complexity") return complexityMain(root, args);
  if (command === "architecture") return architectureMain(root, args);
  if (command === "stability") return stabilityMain(root, args);
  if (command === "release-age") return releaseAgeMain(root, args);
  if (command === "npm-audit") return npmAuditMain(root, args);
  if (command === "db-ephemeral") return ephemeralMain(root, args);
  return usage();
}

function checksMain(root) {
  const report = runChecks(root);
  process.stdout.write(formatChecks(report));
  return report.ok ? 0 : 1;
}

function lintShellMain(root, args) {
  const report = lintShell(root, args);
  const text = formatLint(report);
  if (report.ok) process.stdout.write(text);
  else process.stderr.write(text);
  return report.ok ? 0 : 1;
}

function lintCleanMain(root, args) {
  const ran = lintCleanCode(root, args[0]);
  writeRan(ran);
  return ran.status === 0 ? 0 : 1;
}

function lintDocsMain(root, args) {
  const ran = lintDocs(root, args[0]);
  writeRan(ran);
  return ran.status === 0 ? 0 : 1;
}

function importCyclesMain(root, args) {
  const ran = lintImportCycles(root, args);
  writeRan(ran);
  return ran.status === 0 ? 0 : ran.status || 1;
}

function complexityMain(root, args) {
  const ran = lintComplexity(root, args);
  writeRan(ran);
  return ran.status === 0 ? 0 : ran.status || 1;
}

function architectureMain(root, args) {
  const ran = lintArchitecture(root, args);
  writeRan(ran);
  return ran.status === 0 ? 0 : ran.status || 1;
}

function stabilityMain(root, args) {
  const ran = lintStability(root, args);
  writeRan(ran);
  return ran.status === 0 ? 0 : ran.status || 1;
}

function releaseAgeMain(root, args) {
  const ran = lintReleaseAge(root, args);
  writeRan(ran);
  return ran.status === 0 ? 0 : ran.status || 1;
}

function npmAuditMain(root, args) {
  const ran = lintNpmAudit(root, args);
  writeRan(ran);
  return ran.status === 0 ? 0 : ran.status || 1;
}

function ephemeralMain(root, args) {
  const config = loadConfig(root);
  const action = args[0] || "start";
  if (action === "stop") {
    stopEphemeral(root);
    process.stdout.write("ephemeral stopped\n");
    return 0;
  }
  const started = startEphemeral(root, config.database.ephemeral_image);
  if (!started.ok) {
    process.stderr.write(`${started.reason}\n`);
    return 1;
  }
  process.stdout.write(`ephemeral ${started.name} ${started.host} ${started.port}\n`);
  return 0;
}

function writeRan(ran) {
  if (ran.stdout) process.stdout.write(ran.stdout);
  if (ran.stderr) process.stderr.write(ran.stderr);
}

function usage() {
  process.stderr.write("unknown checks command\n");
  return 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] || process.env.RELEASE_PIPELINE_ROOT || process.cwd();
  process.exit(dispatch(root, process.argv[3], process.argv.slice(4)));
}
