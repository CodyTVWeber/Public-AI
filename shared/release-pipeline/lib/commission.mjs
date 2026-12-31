import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readKv } from "./kv-record.mjs";

export function checkCommission(job) {
  const records = job.config.commissioning.records.map((spec) => readRecord(job, spec));
  const failed = records.find((row) => !row.ok);
  if (failed) return failed;
  const matrix = readMatrix(job);
  if (!matrix.ok) return matrix;
  if (!job.apply) return { ok: true, changed: false };
  writeMatrix(job, matrix.lines);
  return { ok: true, changed: true };
}

function readRecord(job, spec) {
  const path = join(job.root, spec.path.replace("{unit}", job.unit));
  if (!existsSync(path)) return { ok: false, reason: `missing record ${spec.name}` };
  const record = readKv(path);
  if (record.status !== spec.status) return { ok: false, reason: `${spec.name} status` };
  if (record.environment === "staging" && spec.name.includes("production")) {
    return { ok: false, reason: "staging verification rejected" };
  }
  const duty = dutyError(record, spec.distinct || []);
  if (duty) return { ok: false, reason: duty };
  return { ok: true };
}

function dutyError(record, distinct) {
  if (distinct.length < 2) return "";
  const left = record[distinct[0]];
  const right = record[distinct[1]];
  if (left && right && left === right) return "separation-of-duties violation";
  if (right && right.split(",").includes(left)) return "separation-of-duties violation";
  return "";
}

function readMatrix(job) {
  const path = join(job.root, job.config.commissioning.matrix_file);
  if (!existsSync(path)) return { ok: false, reason: "matrix missing" };
  const lines = readFileSync(path, "utf8").split("\n");
  const row = lines.find((line) => cell(line, job.config.commissioning.row_column) === job.unit);
  if (!row) return { ok: false, reason: "row missing" };
  const status = cell(row, job.config.commissioning.status_column);
  if (status !== job.config.commissioning.required_status) {
    return { ok: false, reason: "row not in required status" };
  }
  return { ok: true, lines };
}

function writeMatrix(job, lines) {
  const next = lines.map((line) => markRow(job, line));
  writeFileSync(join(job.root, job.config.commissioning.matrix_file), next.join("\n"));
}

function markRow(job, line) {
  if (cell(line, job.config.commissioning.row_column) !== job.unit) return line;
  const cols = line.split("|");
  cols[job.config.commissioning.status_column] = ` ${job.config.commissioning.done_status} `;
  return cols.join("|");
}

function cell(line, index) {
  return (line.split("|")[index] || "").trim();
}
