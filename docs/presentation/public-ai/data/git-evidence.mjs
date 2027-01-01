import { execFileSync } from "node:child_process";

export function gitHistory(root) {
  const rows = commitRows(root);
  const days = rows.map(([day]) => day).sort();
  return {
    commit: runGit(root, "rev-parse", "HEAD").trim(),
    commits: rows.length,
    firstDay: days[0],
    lastDay: days[days.length - 1],
    activeDays: new Set(days).size,
    byType: countByType(rows),
    reverts: rows.filter(([, subject]) => /^revert/i.test(subject)).length,
    changePaths: countChangePaths(commitBodies(root)),
  };
}

export function countChangePaths(bodies) {
  const counts = { fast: 0, full: 0 };
  for (const body of bodies) {
    const hit = String(body).match(/^Change-Path:\s*(fast|full)\s*$/im);
    if (!hit) continue;
    counts[hit[1].toLowerCase()] += 1;
  }
  return counts;
}

function commitRows(root) {
  return splitLogLines(runGit(root, "log", "--format=%cs%x09%s")).map(splitDaySubject);
}

function commitBodies(root) {
  return runGit(root, "log", "--format=%B%x00").split("\0").filter(Boolean);
}

function countByType(rows) {
  const byType = rows.reduce((acc, [, subject]) => {
    const key = commitType(subject);
    return { ...acc, [key]: (acc[key] || 0) + 1 };
  }, {});
  return Object.fromEntries(Object.entries(byType).sort(([a], [b]) => a.localeCompare(b)));
}

function commitType(subject) {
  return (subject.match(/^([a-z]+)(\([^)]*\))?!?:/) || [])[1] || (/^Merge/.test(subject) ? "merge" : "other");
}

function splitLogLines(text) {
  return String(text).split("\n").filter(Boolean);
}

function splitDaySubject(line) {
  return line.split("\t");
}

function runGit(root, ...args) {
  return execFileSync("git", ["-C", root, ...args], { encoding: "utf8" });
}
