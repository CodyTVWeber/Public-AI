import { git, gitOut } from "./git-run.mjs";

export function promote(job) {
  const staging = job.config.branches.staging;
  const sha = gitOut(job.root, ["rev-parse", job.commit || "HEAD"]);
  if (!sha) return { ok: false, reason: "commit missing" };
  if (!job.execute) return { ok: true, plan: true, commit: sha, staging };
  return applyPromote(job.root, staging, sha);
}

function applyPromote(root, staging, sha) {
  const current = gitOut(root, ["rev-parse", "--abbrev-ref", "HEAD"]);
  const exists = git(root, ["rev-parse", "--verify", staging]);
  if (exists.status !== 0) git(root, ["branch", staging, sha]);
  const checkout = git(root, ["checkout", staging]);
  if (checkout.status !== 0) return failRestore(root, current, "cannot checkout staging");
  const merge = git(root, ["merge", "--no-edit", sha]);
  if (merge.status !== 0) {
    git(root, ["merge", "--abort"]);
    git(root, ["checkout", current]);
    return { ok: false, reason: "conflict stops; nothing pushed" };
  }
  git(root, ["checkout", current]);
  return { ok: true, plan: false, commit: sha, staging, head: gitOut(root, ["rev-parse", staging]) };
}

function failRestore(root, current, reason) {
  if (current) git(root, ["checkout", current]);
  return { ok: false, reason };
}
