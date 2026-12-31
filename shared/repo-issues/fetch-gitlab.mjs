export async function fetchGitlabIssues(_job) {
  throw new Error("gitlab repo-issues fetch is not implemented");
}

export function gitlabIssueShape() {
  return {
    host: "gitlab",
    owner: "group",
    repo: "project",
    tokenEnv: "GITLAB_TOKEN",
    api: "GET /api/v4/projects/:id/issues",
  };
}
