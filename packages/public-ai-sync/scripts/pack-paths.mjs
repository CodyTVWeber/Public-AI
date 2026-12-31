import { spawnSync } from "node:child_process";
import { versionsFromTagNames, maxVersion, realReleaseVersions } from "../../release-version.mjs";

export const PACK_PATHS = [
  "rules",
  "skills",
  "AI-setup",
  "AGENTS.md",
  "shared",
  "repo",
  "understand",
  "CLAUDE.md",
  "GEMINI.md",
  "PRIVACY.md",
  "scripts",
  ".ai",
  ".claude",
  ".func-size",
  ".mr-size",
  "packages",
];

export const PACK_EXCLUDES = [
  "packages/public-ai-sync/package.json",
  "packages/public-ai-python/pyproject.toml",
  "packages/public-ai-cargo/Cargo.toml",
  "packages/public-ai-gem/public-ai-install.gemspec",
  "packages/public-ai-dotnet/PublicAiInstall.csproj",
  "packages/public-ai-dotnet/PublicAiInstall.nuspec",
  "packages/public-ai-maven/pom.xml",
  "packages/public-ai-sync/test",
];

export function lastReleaseTag(root) {
  const versions = realReleaseVersions(versionsFromTagNames(listVersionTags(root)));
  if (versions.length === 0) return "";
  return `v${maxVersion(versions)}`;
}

export function packChangedSinceLastTag(root) {
  const tag = lastReleaseTag(root);
  if (!tag) return true;
  return changedPackFiles(root, tag).length > 0;
}

function changedPackFiles(root, tag) {
  const names = git(root, ["diff", "--name-only", `${tag}..HEAD`, "--", ...pathspecs()]);
  return names ? names.split("\n").filter(Boolean) : [];
}

function pathspecs() {
  return [...PACK_PATHS, ...PACK_EXCLUDES.map((rel) => `:!${rel}`), ":!packages/public-ai-sync/test/**"];
}

function listVersionTags(root) {
  const text = git(root, ["tag", "--list", "v*", "public-ai-sync-v*"]);
  return text ? text.split("\n") : [];
}

function git(root, args) {
  const result = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error((result.stderr || result.stdout || "git failed").trim());
  return result.stdout.trim();
}
