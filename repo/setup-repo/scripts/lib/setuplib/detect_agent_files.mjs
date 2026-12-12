import { splitlines } from "./util.mjs";
const GITLAB_CI_YML = ".gitlab-ci.yml";
const CLAUDE_SETTINGS_JSON = ".claude/settings.json";
const CLAUDE_MD = "CLAUDE.md";

const COMMENT_RULE = /\b(always|must|should|every)\b[^.\n]*\b(comments?|javadoc|docstrings?|jsdoc)\b/i;
const POINTER_LINE = /^\s*@AGENTS\.md\s*$/;
const CI_FILES = [["gitlab", GITLAB_CI_YML], ["jenkins", "Jenkinsfile"], ["azure", "azure-pipelines.yml"],
  ["circleci", ".circleci/config.yml"]];
const INCLUDE_ITEM = /^\s*-\s*(?:local|project|remote|template)\s*:\s*(\S+)/;
const INCLUDE_BARE = /^\s*-\s+(\S+\.ya?ml)\s*$/;
const POINTER_MAX_LINES = 3;

export function isPointer(text) {
  const lines = splitlines(text).filter((line) => line.trim());
  return lines.some((line) => POINTER_LINE.test(line)) && lines.length <= POINTER_MAX_LINES;
}

function docCommentRules(repo, names) {
  const hits = [];
  for (const name of names.filter((item) => repo.has(item))) {
    splitlines(repo.read(name)).forEach((line, index) => {
      if (COMMENT_RULE.test(line)) hits.push({ path: name, line: index + 1, text: line.trim().slice(0, 120) });
    });
  }
  return hits;
}

function hookEvents(repo) {
  const settings = repo.has(CLAUDE_SETTINGS_JSON) ? repo.json(CLAUDE_SETTINGS_JSON) : {};
  const hooks = settings.hooks;
  return hooks && typeof hooks === "object" && !Array.isArray(hooks) ? Object.keys(hooks).sort() : [];
}

export function detectAgentFiles(repo) {
  const claudeMd = repo.has(CLAUDE_MD) ? repo.read(CLAUDE_MD) : "";
  return {
    settings: { present: repo.has(CLAUDE_SETTINGS_JSON), hook_events: hookEvents(repo) },
    claude_md: { present: repo.has(CLAUDE_MD), pointer_to_agents: Boolean(claudeMd) && isPointer(claudeMd) },
    agents_md: repo.has("AGENTS.md"),
    rules: [...repo.match(".ai/rules/*.md"), ...repo.match(".claude/rules/*.md")].sort(),
    skills_dir: repo.has(".ai/skills") || repo.has(".claude/skills") || repo.has(".agents/skills") || repo.has(".cursor/skills"),
    skills_linked: repo.files.filter((name) => name.startsWith(".ai/skills/") || name.startsWith(".claude/skills/") || name.startsWith(".agents/skills/") || name.startsWith(".cursor/skills/")).sort(),
    comment_rules: docCommentRules(repo, ["AGENTS.md", CLAUDE_MD]),
  };
}

function gitlabIncludes(repo) {
  if (!repo.has(GITLAB_CI_YML)) return [];
  const found = [];
  for (const line of splitlines(repo.read(GITLAB_CI_YML))) {
    const match = INCLUDE_ITEM.exec(line) || INCLUDE_BARE.exec(line);
    if (match) found.push(match[1]);
  }
  return found;
}

export function detectCi(repo) {
  const files = CI_FILES.map(([, file]) => file).filter((file) => repo.has(file));
  files.push(...repo.match(".github/workflows/*.yml"), ...repo.match(".github/workflows/*.yaml"));
  let provider;
  if (repo.has(GITLAB_CI_YML)) provider = "gitlab";
  else if (files.some((name) => name.startsWith(".github/workflows/"))) provider = "github";
  else provider = (CI_FILES.find(([, file]) => repo.has(file)) ?? ["none"])[0];
  return { provider, files, gitlab_includes: gitlabIncludes(repo) };
}

export function detectTemplates(repo) {
  return {
    gitlab_mr: repo.match(".gitlab/merge_request_templates/*").sort(),
    github_pr: repo.has(".github/pull_request_template.md") || repo.has(".github/PULL_REQUEST_TEMPLATE.md"),
  };
}
