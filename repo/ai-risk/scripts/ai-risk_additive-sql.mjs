import { statementsOf, tableKey } from "./ai-risk_sql-scan.mjs";

export { sqlFromDiff } from "./ai-risk_sql-scan.mjs";

export function additiveChangeState(sqlTexts) {
  const created = new Set();
  const rls = new Set();
  const functions = new Set();
  for (const text of sqlTexts) {
    for (const stmt of statementsOf(text)) {
      noteCreated(stmt, created);
      noteFunction(stmt, functions);
      noteRls(stmt, rls);
    }
  }
  return { created, rls, functions };
}

export function additiveSqlShape(sqlText, state) {
  const statements = statementsOf(sqlText);
  if (statements.length === 0) return high(UNKNOWN);
  for (const stmt of statements) {
    const hit = statementVerdict(stmt, state);
    if (hit) return hit;
  }
  if (missingRls(state)) return high("row level security");
  return { tier: "low", why: "additive sql" };
}

function statementVerdict(stmt, state) {
  const sql = stmt.replace(/\s+/g, " ").trim();
  if (!sql || sql === "UNPARSED") return high(UNKNOWN);
  const blocked = blockedVerdict(sql);
  if (blocked) return blocked;
  if (CREATE_TABLE.test(sql)) return null;
  if (CREATE_OTHER.test(sql)) return null;
  if (ADD_COLUMN.test(sql)) return addColumnVerdict(sql);
  if (RLS_TOGGLE.test(sql)) return createdOnly(sql, RLS_TOGGLE, state);
  if (CREATE_POLICY.test(sql)) return policyVerdict(sql, state);
  if (GRANT_FUNCTION.test(sql)) return functionGrantVerdict(sql, state);
  if (GRANT.test(sql)) return grantVerdict(sql, state);
  if (REVOKE.test(sql) || COMMENT.test(sql)) return null;
  if (INSERT.test(sql)) return insertVerdict(sql, state);
  if (/\bALTER\b/i.test(sql)) return high("alter");
  return high(UNKNOWN);
}

function blockedVerdict(sql) {
  if (/\bDROP\b/i.test(sql)) return high("drop");
  if (/\bRENAME\b/i.test(sql)) return high("rename");
  if (DATA_REWRITE.test(sql)) return high("data rewrite");
  if (/\bSECURITY\s+DEFINER\b/i.test(sql)) return high("security definer");
  if (/\bCREATE\s+OR\s+REPLACE\b/i.test(sql)) return high("replace");
  if (targetsLockedSchema(sql) || /\bCREATE\s+TRIGGER\b/i.test(sql)) return high(UNKNOWN);
  return null;
}

function addColumnVerdict(sql) {
  if (/\bNOT\s+NULL\b/i.test(sql)) return high("NOT NULL");
  if (/\bDEFAULT\b/i.test(sql) && !CONSTANT_DEFAULT.test(sql)) return high("alter");
  return null;
}

function createdOnly(sql, pattern, state) {
  const table = tableKey(pattern.exec(sql));
  if (!table || !state.created.has(table)) return high("alter");
  return null;
}

function policyVerdict(sql, state) {
  const blocked = createdOnly(sql, CREATE_POLICY, state);
  if (blocked) return blocked;
  if (OPEN_ROLE.test(sql)) return high("grant");
  if (TRUE_POLICY.test(sql)) return high("true");
  return null;
}

function grantVerdict(sql, state) {
  if (OPEN_ROLE.test(sql)) return high("grant");
  const table = tableKey(GRANT.exec(sql));
  if (!table || !state.rls.has(table)) return high("grant");
  return null;
}

function functionGrantVerdict(sql, state) {
  if (OPEN_ROLE.test(sql)) return high("grant");
  const fn = tableKey(GRANT_FUNCTION.exec(sql));
  if (!fn || !state.functions.has(fn)) return high("grant");
  return null;
}

function targetsLockedSchema(sql) {
  return LOCKED_TARGET.test(sql) || LOCKED_SCHEMA.test(sql);
}

function insertVerdict(sql, state) {
  const table = tableKey(INSERT.exec(sql));
  if (!table || !state.created.has(table)) return high(UNKNOWN);
  return null;
}

function noteCreated(stmt, created) {
  const table = tableKey(CREATE_TABLE.exec(stmt.replace(/\s+/g, " ")));
  if (table) created.add(table);
}

function noteFunction(stmt, functions) {
  const fn = tableKey(CREATE_FUNCTION.exec(stmt.replace(/\s+/g, " ")));
  if (fn) functions.add(fn);
}

function noteRls(stmt, rls) {
  const table = tableKey(RLS_TOGGLE.exec(stmt.replace(/\s+/g, " ")));
  if (table) rls.add(table);
}

function missingRls(state) {
  for (const table of state.created) {
    if (!state.rls.has(table)) return true;
  }
  return false;
}

function high(why) {
  return { tier: "high", why };
}

const UNKNOWN = "unknown sql";
const IDENT = String.raw`(?:"[^"]+"|[A-Za-z_][\w$]*)`;
const QUALIFIED = String.raw`(?:(${IDENT})\.)?(${IDENT})`;
const CREATE_TABLE = new RegExp(String.raw`\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?${QUALIFIED}`, "i");
const CREATE_FUNCTION = new RegExp(String.raw`\bCREATE\s+FUNCTION\s+(?:IF\s+NOT\s+EXISTS\s+)?${QUALIFIED}`, "i");
const CREATE_OTHER = /\bCREATE\s+(?:UNIQUE\s+)?(?:INDEX(?:\s+CONCURRENTLY)?|VIEW|FUNCTION|TYPE|SCHEMA)\b/i;
const ADD_COLUMN = /\bALTER\s+TABLE\b[\s\S]*\bADD\s+COLUMN\b/i;
const RLS_TOGGLE = new RegExp(
  String.raw`\bALTER\s+TABLE\s+(?:ONLY\s+)?${QUALIFIED}\s+(?:ENABLE|FORCE)\s+ROW\s+LEVEL\s+SECURITY\b`,
  "i",
);
const CREATE_POLICY = new RegExp(String.raw`\bCREATE\s+POLICY\s+${IDENT}\s+ON\s+${QUALIFIED}`, "i");
const GRANT_FUNCTION = new RegExp(String.raw`\bGRANT\b[\s\S]*?\bON\s+FUNCTION\s+${QUALIFIED}`, "i");
const GRANT = new RegExp(String.raw`\bGRANT\b[\s\S]*\bON\s+(?:TABLE\s+)?${QUALIFIED}\s+TO\b`, "i");
const REVOKE = /\bREVOKE\b/i;
const COMMENT = /\bCOMMENT\s+ON\b/i;
const INSERT = new RegExp(String.raw`\bINSERT\s+INTO\s+${QUALIFIED}`, "i");
const CONSTANT_DEFAULT = /\bDEFAULT\s+(?:NULL|TRUE|FALSE|-?\d+(?:\.\d+)?|'(?:[^']|'')*')\b/i;
const OPEN_ROLE = /\b(?:TO|FROM)\s+(?:anon|anonymous|public)(?!\s*\.)\b/i;
const TRUE_POLICY = /\b(?:USING|WITH\s+CHECK)\s*\(\s*true\s*\)/i;
const DATA_REWRITE = /^(?:UPDATE\b|DELETE\s+FROM\b|TRUNCATE\b)/i;
const LOCKED_TARGET = /\b(?:ON|INTO|FROM|TABLE|VIEW|INDEX|FUNCTION|TYPE)\s+(?:ONLY\s+)?(?:auth|storage)\s*\./i;
const LOCKED_SCHEMA = /\b(?:CREATE|ALTER|DROP)\s+SCHEMA\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?(?:auth|storage)\b/i;
