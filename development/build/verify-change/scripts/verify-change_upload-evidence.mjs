#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { basename, extname } from "node:path";
import { parseArgs } from "node:util";
import { evidencePath, githubApiRoot, githubPut, githubRawUrl, UploadError } from "./verify-change_upload-github.mjs";

const MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".sh": "text/x-shellscript",
};
const FORGE_GITLAB = "gitlab";
const FORGE_GITHUB = "github";
const GH_BRANCH = "gh-evidence";
const FORBIDDEN_BRANCH = new Set(["main", "master", "develop", "trunk", "gh-pages"]);
const DEFAULT_MAX = String(100 * 1024 * 1024);
const DESCRIPTION = `Usage: verify-change_upload-evidence.mjs FILE... [--forge gitlab|github] [--project ID] [--repo owner/name]
       [--host HOST] [--branch gh-evidence] [--pr N] [--dry-run] [--max-bytes N]
Upload evidence so it renders inline in the PR/MR body. Stdout JSON {filename: markdown}.
GitLab: POST /api/v4/projects/:id/uploads (GL_TOKEN; host --host, GL_HOST, or origin). First positional may be project id.
GitHub: orphan --branch (default gh-evidence) via Git Data API (GH_TOKEN or GITHUB_TOKEN). Never the product branch or main.
Types: png jpg jpeg gif webp mp4 webm sh.
Exit: 0 ok, 2 usage or bad input, 3 missing token, host, or repo, 4 upload failure.
On failure stdout carries {"error": ..., "file": ...}; details go to stderr.`;

function fail(code, message, path = null) {
  process.stderr.write(`${message}\n`);
  console.log(JSON.stringify({ error: message, file: path }));
  process.exit(code);
}

function originUrl() {
  try {
    return execFileSync("git", ["config", "--get", "remote.origin.url"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

function forgeOf(url) {
  if (/github/i.test(url)) return FORGE_GITHUB;
  if (/gitlab/i.test(url)) return FORGE_GITLAB;
  return null;
}

function hostFromRemote(url) {
  const match = /^(?:[a-z+]+:\/\/)?(?:[^@/]+@)?([^:/]+)/i.exec(url);
  return match ? match[1] : null;
}

function githubRepoOf(url) {
  const trimmed = url.trim().replace(/\.git$/, "");
  const match = /github\.com[:/]([^/]+)\/([^/]+)$/i.exec(trimmed);
  return match ? `${match[1]}/${match[2]}` : null;
}

function fileSize(path) {
  try {
    const st = statSync(path);
    return st.isFile() ? st.size : null;
  } catch {
    return null;
  }
}

function checkFile(path, maxBytes) {
  const ext = extname(path).toLowerCase();
  if (!MIME[ext]) fail(2, `unsupported extension: ${ext || "(none)"}`, path);
  const size = fileSize(path);
  if (size === null) fail(2, "file not found", path);
  if (size === 0) fail(2, "file is empty", path);
  if (size > maxBytes) fail(2, `file is ${size} bytes, over the ${maxBytes} byte limit`, path);
  return { path, mime: MIME[ext], size };
}

function absHost(host) {
  return (host.includes("://") ? host : `https://${host}`).replace(/\/+$/, "");
}

function bangMarkdown(name, url) {
  return `![${name}](${url})`;
}

function multipart(file) {
  const boundary = randomBytes(16).toString("hex");
  const name = basename(file.path).replaceAll('"', "_");
  const head = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${file.mime}\r\n\r\n`;
  const body = Buffer.concat([Buffer.from(head), readFileSync(file.path), Buffer.from(`\r\n--${boundary}--\r\n`)]);
  return { body, type: `multipart/form-data; boundary=${boundary}` };
}

async function readJson(resp, path) {
  try {
    return await resp.json();
  } catch {
    return fail(4, "upload failed: ValueError", path);
  }
}

async function uploadGitlab(target, file) {
  const { body, type } = multipart(file);
  let resp;
  try {
    resp = await fetch(`${target.root}/api/v4/projects/${target.projectId}/uploads`, {
      method: "POST",
      body,
      headers: { "PRIVATE-TOKEN": target.token, "Content-Type": type },
      signal: AbortSignal.timeout(120000),
    });
  } catch (err) {
    fail(4, `upload failed: ${err.name}`, file.path);
  }
  if (!resp.ok) fail(4, `upload failed: HTTP ${resp.status}`, file.path);
  const json = await readJson(resp, file.path);
  return json.markdown ?? fail(4, "upload failed: KeyError", file.path);
}

function parse() {
  const options = {
    forge: { type: "string" },
    host: { type: "string" },
    project: { type: "string" },
    repo: { type: "string" },
    branch: { type: "string", default: GH_BRANCH },
    pr: { type: "string" },
    "dry-run": { type: "boolean" },
    "max-bytes": { type: "string", default: DEFAULT_MAX },
    help: { type: "boolean", short: "h" },
  };
  let parsed;
  try {
    parsed = parseArgs({ options, allowPositionals: true });
  } catch (err) {
    fail(2, `${DESCRIPTION}\n${err.message}`);
  }
  if (parsed.values.help) {
    console.log(DESCRIPTION);
    process.exit(0);
  }
  if (!/^\d+$/.test(parsed.values["max-bytes"])) fail(2, "--max-bytes needs an integer");
  if (parsed.values.pr && !/^\d+$/.test(parsed.values.pr)) fail(2, "--pr needs digits");
  if (FORBIDDEN_BRANCH.has(parsed.values.branch)) fail(2, `refusing branch ${parsed.values.branch}`);
  return parsed;
}

function splitGitlab(positionals, projectFlag) {
  if (projectFlag) return { projectId: projectFlag, paths: positionals };
  if (positionals.length >= 2 && /^\d+$/.test(positionals[0])) {
    return { projectId: positionals[0], paths: positionals.slice(1) };
  }
  fail(2, DESCRIPTION);
}

function dryEntry(job) {
  const base = { file: basename(job.file.path), mime: job.file.mime, bytes: job.file.size };
  if (job.forge !== FORGE_GITHUB) return base;
  const bytes = readFileSync(job.file.path);
  const path = evidencePath(job.values.pr, job.file, bytes);
  const repo = job.values.repo || githubRepoOf(job.origin) || "owner/repo";
  return { ...base, path, markdown: bangMarkdown(base.file, githubRawUrl({ repo, branch: job.values.branch }, path)) };
}

async function runGitlab(job) {
  const host = job.values.host || process.env.GL_HOST || hostFromRemote(job.origin);
  if (!host) fail(3, "no host: pass --host, set GL_HOST, or run inside a repo with an origin remote");
  const token = process.env.GL_TOKEN;
  if (!token) fail(3, "GL_TOKEN is not set");
  const target = { root: absHost(host), projectId: job.split.projectId, token };
  const result = {};
  for (const file of job.checked) result[basename(file.path)] = await uploadGitlab(target, file);
  console.log(JSON.stringify(result));
}

async function runGithub(values, checked, origin) {
  const repo = values.repo || githubRepoOf(origin);
  if (!repo || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
    fail(3, "no repo: pass --repo owner/name or run inside a GitHub origin");
  }
  const host = values.host || process.env.GH_HOST || "api.github.com";
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) fail(3, "GH_TOKEN or GITHUB_TOKEN is not set");
  const target = { root: githubApiRoot(host), repo, token, branch: values.branch, pr: values.pr || "", currentFile: null };
  console.log(JSON.stringify(await githubResultsOrFail(target, checked)));
}

async function githubResultsOrFail(target, checked) {
  try {
    const result = {};
    for (const file of checked) result[basename(file.path)] = await githubPut(target, file);
    return result;
  } catch (err) {
    if (err instanceof UploadError) fail(err.code, err.message, err.file);
    throw err;
  }
}

async function main() {
  const { values, positionals } = parse();
  const origin = originUrl();
  const forge = values.forge || forgeOf(origin) || FORGE_GITLAB;
  if (forge !== FORGE_GITLAB && forge !== FORGE_GITHUB) fail(2, DESCRIPTION);
  const split = forge === FORGE_GITLAB ? splitGitlab(positionals, values.project) : { projectId: null, paths: positionals };
  if (!split.paths.length) fail(2, DESCRIPTION);
  const checked = split.paths.map((p) => checkFile(p, Number(values["max-bytes"])));
  if (values["dry-run"]) {
    console.log(JSON.stringify({
      dry_run: true,
      forge,
      files: checked.map((file) => dryEntry({ forge, values, file, origin })),
    }));
    return;
  }
  if (forge === FORGE_GITLAB) await runGitlab({ values, split, checked, origin });
  else await runGithub(values, checked, origin);
}

main();
