import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename, extname } from "node:path";

const HASH_LEN = 16;

export class UploadError extends Error {
  constructor(code, message, file = null) {
    super(message);
    this.code = code;
    this.file = file;
  }
}

export function githubApiRoot(host) {
  const base = (host.includes("://") ? host : `https://${host}`).replace(/\/+$/, "");
  const url = new URL(base);
  if (url.hostname === "github.com") return `${url.protocol}//api.github.com`;
  return base;
}

export function evidencePath(pr, file, bytes) {
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, HASH_LEN);
  const folder = pr ? `pr-${pr}` : "misc";
  return `${folder}/${hash}${extname(file.path).toLowerCase()}`;
}

export function githubRawUrl(target, path) {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  const [owner, repo] = target.repo.split("/");
  return `https://github.com/${owner}/${repo}/raw/${encodeURIComponent(target.branch)}/${encoded}`;
}

export async function githubPut(target, file) {
  const ctx = { ...target, currentFile: file.path };
  const bytes = readFileSync(file.path);
  const path = evidencePath(ctx.pr, file, bytes);
  const blob = (await githubJson({
    target: ctx,
    method: "POST",
    path: `/repos/${ctx.repo}/git/blobs`,
    payload: { content: bytes.toString("base64"), encoding: "base64" },
  })).sha;
  const tip = await githubTip(ctx);
  const sha = tip
    ? await githubCommitOn({ target: ctx, parent: tip, path, blob, file })
    : await githubOrphan({ target: ctx, path, blob, file });
  await githubPoint(ctx, sha, Boolean(tip));
  return `![${basename(file.path)}](${githubRawUrl(ctx, path)})`;
}

function boom(message, file) {
  throw new UploadError(4, message, file);
}

function githubHeaders(token, extra) {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "X-GitHub-Api-Version": "2022-11-28",
    ...extra,
  };
}

async function githubReq(call) {
  const headers = githubHeaders(call.target.token, call.payload ? { "Content-Type": "application/json" } : {});
  try {
    return await fetch(`${call.target.root}${call.path}`, {
      method: call.method,
      headers,
      body: call.payload ? JSON.stringify(call.payload) : undefined,
      signal: AbortSignal.timeout(120000),
    });
  } catch (err) {
    boom(`upload failed: ${err.name}`, call.target.currentFile);
  }
}

async function readJson(resp, path) {
  try {
    return await resp.json();
  } catch {
    boom("upload failed: ValueError", path);
  }
}

async function githubJson(call) {
  const resp = await githubReq(call);
  if (!resp.ok) boom(`upload failed: HTTP ${resp.status}`, call.target.currentFile);
  return readJson(resp, call.target.currentFile);
}

async function githubTip(target) {
  const resp = await githubReq({
    target,
    method: "GET",
    path: `/repos/${target.repo}/git/ref/heads/${target.branch}`,
  });
  if (resp.status === 404) return null;
  const body = await readJson(resp, target.currentFile);
  if (!resp.ok) boom(`upload failed: HTTP ${resp.status}`, target.currentFile);
  return body.object.sha;
}

function treeEntry(path, sha) {
  return { path, mode: "100644", type: "blob", sha };
}

function evidenceMessage(file) {
  return `evidence: ${basename(file.path)}`;
}

async function githubOrphan(step) {
  const tree = await githubJson({
    target: step.target,
    method: "POST",
    path: `/repos/${step.target.repo}/git/trees`,
    payload: { tree: [treeEntry(step.path, step.blob)] },
  });
  const commit = await githubJson({
    target: step.target,
    method: "POST",
    path: `/repos/${step.target.repo}/git/commits`,
    payload: { message: evidenceMessage(step.file), tree: tree.sha, parents: [] },
  });
  return commit.sha;
}

async function githubCommitOn(step) {
  const head = await githubJson({
    target: step.target,
    method: "GET",
    path: `/repos/${step.target.repo}/git/commits/${step.parent}`,
  });
  const tree = await githubJson({
    target: step.target,
    method: "POST",
    path: `/repos/${step.target.repo}/git/trees`,
    payload: { base_tree: head.tree.sha, tree: [treeEntry(step.path, step.blob)] },
  });
  const commit = await githubJson({
    target: step.target,
    method: "POST",
    path: `/repos/${step.target.repo}/git/commits`,
    payload: { message: evidenceMessage(step.file), tree: tree.sha, parents: [step.parent] },
  });
  return commit.sha;
}

async function githubPoint(target, sha, exists) {
  if (!exists) {
    await githubJson({
      target,
      method: "POST",
      path: `/repos/${target.repo}/git/refs`,
      payload: { ref: `refs/heads/${target.branch}`, sha },
    });
    return;
  }
  await githubJson({
    target,
    method: "PATCH",
    path: `/repos/${target.repo}/git/refs/heads/${target.branch}`,
    payload: { sha, force: false },
  });
}
