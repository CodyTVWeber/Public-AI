import { readDiff } from "./ai-risk_shape-diff.mjs";

const APPROVAL_TRAILER = /^Repair-Approved-By:\s*\S+/im;
const BACKUP_TRAILER = /^Backup:\s*\S+/im;
const MIGRATION_REPAIR_CMD = /\bmigration\s+repair\b/i;
const NEW_FILE = /^new file/m;
const DELETED_FILE = /^deleted file/m;
const RENAME = /\brename (?:from|to)\b/i;
const DIFF_META = /^(diff |index |new file|deleted file|--- |\+\+\+ |@@ |similarity |rename )/i;
const DEFAULT_HISTORY = "schema_migrations";
const DEFAULT_MIGRATION_DIRS = ["db/migrations", "db/migrate", "prisma/migrations"];
const MIGRATION_PATH = /(^|\/)(migrations|migrate|alembic|prisma)\/|(^|\/)(db|database)\/.+\.sql$/;

export function evaluateRepair(opts) {
  const reasons = repairHits(opts);
  if (reasons.length === 0) return cleanSkip();
  const missing = repairMissing(opts.declare);
  const approved = missing.length === 0;
  return { ok: approved, repair: true, approved, missing, reasons };
}

export function repairShape(ctx) {
  if (isCommittedMigrationChange(ctx)) return repairHigh();
  if (hasRepairCommand(ctx.text, historyTable(ctx))) return repairHigh();
  return null;
}

export function hasRepairApproval(text) {
  const body = String(text || "");
  return APPROVAL_TRAILER.test(body) && BACKUP_TRAILER.test(body);
}

export function repairMissing(text) {
  const body = String(text || "");
  const missing = [];
  if (!APPROVAL_TRAILER.test(body)) missing.push("Repair-Approved-By");
  if (!BACKUP_TRAILER.test(body)) missing.push("Backup");
  return missing;
}

function repairHits(opts) {
  return (opts.files || []).map((path) => repairHit(opts, path)).filter(Boolean);
}

function repairHit(opts, path) {
  const diff = readDiff({ ...opts, path });
  if (!String(diff.text || "").trim()) return null;
  const shape = repairShape({
    ...opts,
    path,
    text: diff.text,
    deleted: diff.deleted,
    untracked: diff.untracked,
    stack: opts.stack,
  });
  return shape ? { path, ...shape } : null;
}

function cleanSkip() {
  return {
    ok: true,
    skipped: "no migration history repair",
    repair: false,
    approved: false,
    missing: [],
    reasons: [],
  };
}

function repairHigh() {
  return { tier: "high", why: "migration history repair" };
}

function isCommittedMigrationChange(ctx) {
  if (!isMigration(ctx.path, ctx.stack?.migrationDirs)) return false;
  return !isNewMigrationOnly(ctx.text);
}

function isNewMigrationOnly(text) {
  const body = String(text || "");
  if (DELETED_FILE.test(body) || RENAME.test(body)) return false;
  return NEW_FILE.test(body);
}

function hasRepairCommand(text, table) {
  const body = joinedAdded(text);
  if (!body.trim()) return false;
  if (MIGRATION_REPAIR_CMD.test(body)) return true;
  return historyWriteRe(table).test(body);
}

function joinedAdded(text) {
  return addedLines(text).join("\n");
}

function addedLines(text) {
  const rows = [];
  for (const line of String(text || "").split("\n")) {
    if (isAddedContent(line)) rows.push(stripPlus(line));
  }
  return rows;
}

function isAddedContent(line) {
  return line.startsWith("+") && !line.startsWith("+++") && !DIFF_META.test(line);
}

function stripPlus(line) {
  return line.slice(1);
}

function historyTable(ctx) {
  const name = ctx.stack?.migrationHistoryTable;
  return (typeof name === "string" && name.trim()) ? name.trim() : DEFAULT_HISTORY;
}

function historyWriteRe(table) {
  const ident = escapeReg(table);
  return new RegExp(
    String.raw`\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+(?:ONLY\s+)?(?:(?:"?[\w$]+"?)\.)?"?${ident}"?\b`,
    "i",
  );
}

function isMigration(path, dirs) {
  const norm = String(path || "").replaceAll("\\", "/").toLowerCase();
  const list = Array.isArray(dirs) && dirs.length ? dirs : DEFAULT_MIGRATION_DIRS;
  if (list.some((dir) => underDir(norm, dir))) return true;
  return MIGRATION_PATH.test(norm);
}

function underDir(norm, dir) {
  const prefix = String(dir).toLowerCase();
  return norm === prefix || norm.startsWith(`${prefix}/`);
}

function escapeReg(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
