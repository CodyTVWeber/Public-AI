import { expandCopies, isCopiesList, parseCopies } from "./activate-copies.mjs";
import { aiKind, classesFor, isTestPath, pairTests, skillOf, subjectsOf, suiteTest } from "./activate-paths.mjs";

const FULL_WORD = "full";
const CHECK_KIND = "check";
const SKILL_KIND = "skill";
const COPIES_CLASS = "copies";
const REASON_CHANGED = "changed";
const REASON_IMPACTED = "impacted";
const REASON_DIRECTORY = "skill directory";
const MAP_FIELDS = 3;
const RUNNABLE_TEST = /\.test\.(?:sh|mjs)$/;

export function select(spec) {
  const changed = unique(spec.changed);
  const bucket = { tracked: spec.tracked || null, impacted: new Set(changed) };
  fillImpact({ spec, changed, bucket });
  const classes = classNames(changed, spec);
  const ai = gatherAi(spec, { changed, impacted: bucket.impacted, classes });
  const full = isFullSuite(changed, spec.map);
  if (!full) activateCheckTests(ai, bucket);
  const tests = full ? [] : testsOf(bucket.impacted);
  return reportOf(spec, { full, changed, impacted: bucket.impacted, ai, tests });
}

export function parseMap(text) {
  const rows = [];
  for (const line of text.split("\n")) pushMapRow(rows, line.trim());
  return rows;
}

function fillImpact(scope) {
  const copies = scope.spec.copies || parseCopies("");
  for (const hit of expandCopies(scope.changed, copies)) keepAdd(scope.bucket, hit);
  for (const file of scope.changed) addSubjects(scope.bucket, file);
  for (const dep of scope.spec.dependents || []) keepAdd(scope.bucket, dep);
  addListedTests(scope.bucket);
}

function classNames(changed, spec) {
  const classes = new Set();
  for (const file of changed) for (const name of classesFor(file)) classes.add(name);
  if (copyTouched(changed, spec)) classes.add(COPIES_CLASS);
  return classes;
}

function gatherAi(spec, scope) {
  const list = { ai: [], seen: new Set(), classes: scope.classes };
  const changed = new Set(scope.changed);
  const skillDirs = spec.skillDirs || [];
  for (const file of scope.impacted) addFileAi(list, { file, changed, skillDirs });
  for (const row of spec.map || []) addMapAi(list, row);
  list.ai.sort(byPath);
  return list.ai;
}

function activateCheckTests(ai, bucket) {
  for (const row of ai) if (row.kind === CHECK_KIND) addPairedTests(bucket, row.path);
}

function testsOf(impacted) {
  return [...impacted].filter((file) => RUNNABLE_TEST.test(file) && suiteTest(file)).sort();
}

function reportOf(spec, body) {
  return {
    base: spec.base || "",
    full: body.full,
    reason: reportReason(body),
    dependentsCapped: Boolean(spec.dependentsCapped),
    changed: [...body.changed].sort(),
    impacted: [...body.impacted].sort(),
    ai: body.ai,
    tests: body.tests,
  };
}

function copyTouched(changed, spec) {
  if (expandCopies(changed, spec.copies || parseCopies("")).length) return true;
  return changed.some(isCopiesList);
}

function addListedTests(bucket) {
  for (const file of [...bucket.impacted]) addPairedTests(bucket, file);
}

function addPairedTests(bucket, file) {
  for (const candidate of pairTests(file)) if (suiteTest(candidate)) keepAdd(bucket, candidate);
}

function addSubjects(bucket, file) {
  if (!isTestPath(file)) return;
  for (const subject of subjectsOf(file)) keepAdd(bucket, subject);
}

function addFileAi(list, item) {
  const kind = aiKind(item.file);
  const reason = item.changed.has(item.file) ? REASON_CHANGED : REASON_IMPACTED;
  if (kind) pushAi(list, { kind, path: item.file, reason });
  const skill = skillOf(item.file, item.skillDirs);
  if (skill) pushAi(list, { kind: SKILL_KIND, path: skill, reason: REASON_DIRECTORY });
}

function addMapAi(list, row) {
  if (row.kind === FULL_WORD || !list.classes.has(row.class)) return;
  pushAi(list, { kind: row.kind, path: row.path, reason: row.class });
}

function pushMapRow(rows, trimmed) {
  if (!trimmed || trimmed.startsWith("#")) return;
  const parts = trimmed.split("\t");
  if (parts.length !== MAP_FIELDS || parts[0] === "class") return;
  if (!parts[0] || !parts[1] || !parts[2]) return;
  rows.push({ class: parts[0], kind: parts[1], path: parts[2] });
}

function pushAi(list, row) {
  if (!row.path || list.seen.has(row.path)) return;
  list.seen.add(row.path);
  list.ai.push({ kind: row.kind, path: row.path, reason: row.reason });
}

function keepAdd(bucket, file) {
  if (!file || (bucket.tracked && !bucket.tracked.has(file))) return;
  bucket.impacted.add(file);
}

function reportReason(body) {
  if (body.full) return "suite machinery changed";
  if (!body.changed.length) return "nothing changed";
  if (body.tests.length) return "paired tests";
  return "no paired tests";
}

function isFullSuite(changed, rows) {
  const paths = new Set();
  for (const row of rows || []) if (row.kind === FULL_WORD) paths.add(row.path);
  return changed.some((file) => paths.has(file));
}

function unique(values) {
  return [...new Set(values || [])];
}

function byPath(left, right) {
  if (left.path === right.path) return 0;
  return left.path < right.path ? -1 : 1;
}
