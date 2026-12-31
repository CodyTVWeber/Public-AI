import { git, gitOut } from "./git-run.mjs";

export function coversCommit(job) {
  const approved = resolveId(job.root, job.approved);
  const release = resolveId(job.root, job.release);
  if (!approved || !release) return { ok: false, reason: "commit unresolved" };
  if (approved === release) return { ok: true };
  if (!isAncestor(job.root, approved, release)) return { ok: false, reason: "approved commit is not an ancestor" };
  const changed = changedFiles(job.root, approved, release);
  const uncovered = changed.filter((file) => !covered(file, job.patterns));
  if (uncovered.length) return { ok: false, reason: "later code change" };
  return { ok: true };
}

function resolveId(root, value) {
  if (!value || value.length < MIN_PREFIX) return "";
  return gitOut(root, ["rev-parse", value]);
}

function isAncestor(root, approved, release) {
  return git(root, ["merge-base", "--is-ancestor", approved, release]).status === 0;
}

function changedFiles(root, approved, release) {
  const text = gitOut(root, ["diff", "--name-only", `${approved}..${release}`]);
  return text ? text.split("\n") : [];
}

function covered(file, patterns) {
  return patterns.some((pattern) => new RegExp(pattern).test(file));
}

const MIN_PREFIX = 7;
