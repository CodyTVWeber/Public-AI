import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { applyDefaults } from "./defaults.mjs";
import { configPath } from "./config-path.mjs";
import { bindSchema, schemaErrors } from "./schema-check.mjs";
import { secretErrors } from "./secrets-check.mjs";

export function loadConfig(root) {
  const path = configPath(root);
  if (!existsSync(path)) throw new Error(`missing config ${path}`);
  return parseConfig(readFileSync(path, "utf8"), path);
}

export function parseConfig(text, path = "config") {
  const raw = parseJson(text, path);
  const errors = validateRaw(raw);
  if (errors.length) throw new Error(errors.join("; "));
  return applyDefaults(raw);
}

export function validateRaw(raw) {
  const schema = bindSchema(readSchema());
  return [...schemaErrors(schema, raw), ...secretErrors(raw), ...commandErrors(raw)];
}

export function readSchema() {
  const here = dirname(fileURLToPath(import.meta.url));
  return JSON.parse(readFileSync(join(here, "..", "schema", "release-pipeline.schema.json"), "utf8"));
}

function parseJson(text, path) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${path} is not valid JSON`);
  }
}

function commandErrors(raw) {
  return collectCommands(raw).flatMap((command) => secretErrors(command, "command"));
}

function collectCommands(raw) {
  if (!raw || typeof raw !== "object") return [];
  const checks = Array.isArray(raw.checks) ? raw.checks.map((row) => row && row.run) : [];
  return [
    ...checks,
    raw.staging && raw.staging.deploy_command,
    raw.production && raw.production.deploy_command,
    raw.pre_deploy_report && raw.pre_deploy_report.command,
  ].filter((item) => typeof item === "string");
}
