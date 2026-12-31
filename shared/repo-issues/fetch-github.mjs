const API_VERSION = "2022-11-28";
const USER_AGENT = "public-ai-repo-issues";
const PER_PAGE = 100;

export async function fetchGithubIssues(job) {
  const token = resolveToken(job);
  if (!token) throw new Error("github token missing");
  const since = job.since ? `&since=${encodeURIComponent(job.since)}` : "";
  const state = job.state || "all";
  const base = `https://api.github.com/repos/${job.owner}/${job.repo}/issues?state=${state}&per_page=${PER_PAGE}${since}`;
  return listPages({ url: base, token, fetchImpl: job.fetch || fetch });
}

async function listPages(job) {
  const rows = [];
  let url = job.url;
  while (url) {
    const response = await job.fetchImpl(url, { headers: githubHeaders(job.token) });
    if (!response.ok) throw new Error(`github issues ${response.status}`);
    const page = await response.json();
    if (!Array.isArray(page)) throw new Error("github issues shape");
    rows.push(...page);
    url = nextLink(response.headers.get("link"));
  }
  return rows;
}

export function githubHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": API_VERSION,
    "User-Agent": USER_AGENT,
  };
}

function resolveToken(job) {
  if (typeof job.token === "string" && job.token !== "") return job.token;
  if (typeof job.tokenEnv === "string" && job.tokenEnv !== "") {
    return process.env[job.tokenEnv] || "";
  }
  return process.env.GITHUB_TOKEN || "";
}

function nextLink(header) {
  if (!header) return "";
  for (const part of header.split(",")) {
    const match = part.match(/<([^>]+)>;\s*rel="next"/);
    if (match) return match[1];
  }
  return "";
}
