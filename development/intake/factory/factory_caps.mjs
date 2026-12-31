export function reserve(job) {
  const caps = job.caps?.day === job.day ? structuredClone(job.caps) : emptyCaps(job.day);
  const used = caps.repos[job.repo] || { runs: 0, prs: [] };
  const { fingerprint, pr } = job.row;
  const needsPr = !pr && !used.prs.includes(fingerprint);
  const reason = blocker({ caps, used, needsPr, limits: job.limits || REPO_CAPS });
  if (reason) return { ok: false, reason, caps };
  const prs = needsPr ? [...used.prs, fingerprint] : used.prs;
  caps.repos[job.repo] = { runs: used.runs + 1, prs };
  return { ok: true, caps };
}

export function emptyCaps(day) {
  return { day, repos: {} };
}

export function capsFor(overrides) {
  return { ...REPO_CAPS, ...overrides?.caps };
}

function blocker(job) {
  const { used, limits, caps } = job;
  if (used.runs >= limits.runs) return 'repo-runs';
  if (totalOf(caps, (repo) => repo.runs) >= TOTAL_CAPS.runs) return 'total-runs';
  if (!job.needsPr) return '';
  if (used.prs.length >= limits.prs) return 'repo-prs';
  return totalOf(caps, (repo) => repo.prs.length) >= TOTAL_CAPS.prs ? 'total-prs' : '';
}

function totalOf(caps, count) {
  return Object.values(caps.repos).reduce((sum, used) => sum + count(used), 0);
}

const REPO_CAPS = { prs: 3, runs: 6 };
const TOTAL_CAPS = { prs: 5, runs: 10 };
