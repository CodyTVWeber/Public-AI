import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { coversCommit } from "./coverage.mjs";
import { readKv } from "./kv-record.mjs";

export function findApproval(job) {
  const dir = join(job.root, job.config.gate.approvals_dir);
  if (!existsSync(dir)) return { ok: false, reason: "no approval" };
  const files = readdirSync(dir).filter((name) => name.endsWith(".record"));
  for (const name of files) {
    const checked = validateRecord({ ...job, path: join(dir, name) });
    if (checked.ok) return checked;
  }
  return { ok: false, reason: "no valid covering approval" };
}

export function validateRecord(job) {
  const record = readKv(job.path);
  const fieldError = fieldErrors(record, job.config);
  if (fieldError) return { ok: false, reason: fieldError };
  const roleError = roleErrors(record, job.config);
  if (roleError) return { ok: false, reason: roleError };
  const timeError = timeErrors(record, job.now);
  if (timeError) return { ok: false, reason: timeError };
  const docError = docErrors(job, record);
  if (docError) return { ok: false, reason: docError };
  const unitError = unitErrors(job, record);
  if (unitError) return { ok: false, reason: unitError };
  const cover = coversCommit({
    root: job.root,
    approved: record.approved_commit,
    release: job.commit,
    patterns: job.config.gate.covered_paths,
  });
  if (!cover.ok) return cover;
  return { ok: true, record };
}

function fieldErrors(record, config) {
  for (const field of config.gate.required_fields) {
    if (!record[field]) return `missing field ${field}`;
    if (placeholder(record[field])) return `placeholder field ${field}`;
  }
  if (record.environment !== TARGET_ENV) return "wrong environment";
  return "";
}

function roleErrors(record, config) {
  if (!config.gate.approver_roles.includes(record.approver_role)) return "wrong role";
  if (config.approver_names.length && !config.approver_names.includes(record.approved_by)) {
    return "approver not listed";
  }
  const denied = config.gate.denied_approver_patterns.some((pattern) => record.approved_by.includes(pattern));
  if (denied) return "denied approver";
  return "";
}

function timeErrors(record, now) {
  if (!utc(record.approved_at) || !utc(record.window_start) || !utc(record.window_end)) {
    return "bad time format";
  }
  if (record.window_start >= record.window_end) return "inverted window";
  if (now && (now < record.window_start || now > record.window_end)) return "outside window";
  return "";
}

function docErrors(job, record) {
  const approvals = resolve(job.root, job.config.gate.approvals_dir);
  const doc = resolve(approvals, record.approval_doc);
  const rel = relative(approvals, doc);
  if (rel.startsWith("..") || rel.includes("..")) return "document outside folder";
  if (!existsSync(doc)) return "document missing";
  const hash = createHash("sha256").update(readFileSync(doc)).digest("hex");
  if (hash !== record.approval_doc_sha256) return "document hash mismatch";
  return "";
}

function unitErrors(job, record) {
  if (!job.config.release_units) return "";
  const path = join(job.root, job.config.release_units);
  if (!existsSync(path)) return "release units missing";
  const rows = readFileSync(path, "utf8").trim().split("\n").slice(1);
  const hit = rows.some((row) => row.split("\t")[0] === record.release_unit);
  return hit ? "" : "release unit not registered";
}

function placeholder(value) {
  return PLACEHOLDERS.has(value.toLowerCase()) || value.includes("<") || value.includes(">");
}

function utc(value) {
  return UTC.test(value);
}

const TARGET_ENV = "production";
const PLACEHOLDERS = new Set(["todo", "changeme", "placeholder", "tbd", "xxx"]);
const UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
