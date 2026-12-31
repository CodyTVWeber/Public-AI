export function selectProductionDeploy(deploys, sha) {
  const list = Array.isArray(deploys) ? deploys : [];
  const matches = list.filter(
    (deploy) => isProductionDeploy(deploy) && matchesCommitRef(deploy, sha),
  );
  matches.sort((left, right) =>
    String(right.created_at || "").localeCompare(String(left.created_at || "")),
  );
  return matches[0] ?? null;
}

export function deployStageState(deploy) {
  if (!deploy) return "pending";
  const state = String(deploy.state || "").toLowerCase();
  if (state === "ready") return "ready";
  if (state === "error") return "error";
  return "pending";
}

function isProductionDeploy(deploy) {
  return Boolean(deploy) && String(deploy.context) === "production";
}

function matchesCommitRef(deploy, sha) {
  if (!deploy || !sha) return false;
  return String(deploy.commit_ref) === String(sha);
}
