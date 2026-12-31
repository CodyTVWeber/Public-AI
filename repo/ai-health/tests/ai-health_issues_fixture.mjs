export const NOW = Date.parse("2026-12-31T12:00:00Z");

export function fixtureIssues() {
  return [
    issue({
      number: 1,
      title: "feat: improve align skill docs",
      body: "Touch development/plan/align and skills/align.",
      state: "open",
      labels: ["docs"],
      user: { login: "alice", type: "User" },
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    }),
    issue({
      number: 2,
      title: "feat: improve Align skill documentation",
      body: "Also see shared/ and .cursor/skills/align.",
      state: "open",
      labels: ["docs", "cleanup"],
      user: { login: "bob", type: "User" },
      created_at: "2026-12-28T00:00:00Z",
      updated_at: "2026-12-28T00:00:00Z",
    }),
    issue({
      number: 3,
      title: "chore: weekly repo-health sweep",
      body: "Automation note for repo/ai-health.",
      state: "closed",
      labels: ["repo-health"],
      user: { login: "github-actions[bot]", type: "Bot" },
      created_at: "2026-12-20T00:00:00Z",
      updated_at: "2026-12-29T00:00:00Z",
      closed_at: "2026-12-29T00:00:00Z",
    }),
    issue({
      number: 4,
      title: "fix: shared parse-json edge",
      body: "Bug in shared/parse-json.mjs under shared/.",
      state: "open",
      labels: ["bug"],
      user: { login: "carol", type: "User" },
      created_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-11-10T00:00:00Z",
    }),
    {
      number: 99,
      title: "PR should be ignored",
      body: "pull request body",
      state: "open",
      labels: [{ name: "pr" }],
      user: { login: "dave", type: "User" },
      created_at: "2026-12-30T00:00:00Z",
      updated_at: "2026-12-30T00:00:00Z",
      pull_request: { url: "https://example.test/pr/99" },
    },
  ];
}

export function fixtureFiles() {
  return [
    "shared/parse-json.mjs",
    "shared/git-root.mjs",
    "development/plan/align/SKILL.md",
    ".cursor/skills/align/SKILL.md",
    "development/chains/apirvwdm/SKILL.md",
    "repo/ai-health/ai-health.mjs",
  ];
}

function issue(row) {
  return {
    ...row,
    labels: (row.labels || []).map((name) => ({ name })),
  };
}
