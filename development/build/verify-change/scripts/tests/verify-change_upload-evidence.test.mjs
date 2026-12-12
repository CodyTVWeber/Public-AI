import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "..", "verify-change_upload-evidence.mjs");
const seen = [];
const github = { refs: {}, commits: {}, blobs: [], next: 1 };
let server;
let host;
let tmp;

before(async () => {
  server = createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => handle(req, res, Buffer.concat(chunks)));
  });
  await new Promise((resolve) => server.listen(0, "localhost", resolve));
  host = `http://localhost:${server.address().port}`;
  tmp = mkdtempSync(join(tmpdir(), "upload-"));
});

after(() => {
  server.close();
  rmSync(tmp, { recursive: true });
});

function handle(req, res, raw) {
  const body = raw.toString("latin1");
  seen.push([req.method, req.url, req.headers["private-token"], req.headers.authorization, body]);
  if (req.url.startsWith("/api/v4/projects/")) return gitlabUpload(res, body);
  return githubRoute(req, res, parsePayload(raw));
}

function gitlabUpload(res, body) {
  if (body.includes("fail.png")) {
    res.writeHead(500).end();
    return;
  }
  res.writeHead(201, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ markdown: "![x](/uploads/x)" }));
}

function githubRoute(req, res, payload) {
  const key = `${req.method} ${githubKind(req.url)}`;
  const reply = GITHUB_REPLIES[key];
  if (!reply) {
    res.writeHead(404).end();
    return;
  }
  reply(res, req.url, payload);
}

const GITHUB_REPLIES = {
  "GET ref": githubGetRef,
  "POST blobs": githubPostBlob,
  "POST trees": (res) => json(res, 201, { sha: nextSha() }),
  "POST commits": githubPostCommit,
  "GET commit": githubGetCommit,
  "POST refs": githubPostRef,
  "PATCH ref": githubPatchRef,
};

function githubKind(url) {
  if (/\/git\/ref\/heads\/gh-evidence$/.test(url)) return "ref";
  if (/\/git\/blobs$/.test(url)) return "blobs";
  if (/\/git\/trees$/.test(url)) return "trees";
  if (/\/git\/commits$/.test(url)) return "commits";
  if (/\/git\/commits\//.test(url)) return "commit";
  if (/\/git\/refs$/.test(url)) return "refs";
  if (/\/git\/refs\/heads\//.test(url)) return "ref";
  return "other";
}

function githubGetRef(res) {
  const sha = github.refs["gh-evidence"];
  if (!sha) {
    res.writeHead(404).end();
    return;
  }
  json(res, 200, { object: { sha } });
}

function githubPostBlob(res, _url, payload) {
  github.blobs.push(payload);
  json(res, 201, { sha: nextSha() });
}

function githubPostCommit(res, _url, payload) {
  const sha = nextSha();
  github.commits[sha] = { tree: { sha: payload.tree } };
  json(res, 201, { sha, tree: { sha: payload.tree } });
}

function githubGetCommit(res, url) {
  json(res, 200, github.commits[url.split("/").pop()] || { tree: { sha: "tree0" } });
}

function githubPostRef(res, _url, payload) {
  github.refs[payload.ref.replace("refs/heads/", "")] = payload.sha;
  json(res, 201, { object: { sha: payload.sha } });
}

function githubPatchRef(res, url, payload) {
  github.refs[url.split("/").pop()] = payload.sha;
  json(res, 200, { object: { sha: payload.sha } });
}

function parsePayload(raw) {
  if (!raw.length) return {};
  try {
    return JSON.parse(raw.toString("utf8"));
  } catch {
    return {};
  }
}

function json(res, code, obj) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
}

function nextSha() {
  const sha = `sha${github.next}`;
  github.next += 1;
  return sha;
}

function run(args, env = {}) {
  const full = { ...process.env, GL_TOKEN: "stub", GH_TOKEN: "stub", ...env };
  for (const k of Object.keys(full)) if (full[k] === undefined) delete full[k];
  return new Promise((resolve) => {
    execFile(process.execPath, [SCRIPT, ...args], { env: full }, (err, stdout, stderr) => {
      resolve({ code: err ? err.code : 0, stdout, stderr });
    });
  });
}

function make(name, data = "x".repeat(64)) {
  const path = join(tmp, name);
  writeFileSync(path, data);
  return path;
}

function resetGithub() {
  github.refs = {};
  github.commits = {};
  github.blobs = [];
  github.next = 1;
}

test("mime by extension", async () => {
  const cases = [["a.png", "image/png"], ["b.mp4", "video/mp4"], ["c.webm", "video/webm"], ["d.jpg", "image/jpeg"], ["e.gif", "image/gif"], ["f.webp", "image/webp"]];
  for (const [name, mime] of cases) {
    seen.length = 0;
    const r = await run(["--forge", "gitlab", "42", make(name), "--host", host]);
    assert.equal(r.code, 0, r.stderr);
    assert.ok(seen[0][4].includes(`Content-Type: ${mime}`));
    assert.equal(seen[0][1], "/api/v4/projects/42/uploads");
    assert.equal(seen[0][2], "stub");
    assert.deepEqual(JSON.parse(r.stdout), { [name]: "![x](/uploads/x)" });
  }
});

test("host from env", async () => {
  const r = await run(["--forge", "gitlab", "1", make("env.png")], { GL_HOST: host });
  assert.equal(r.code, 0, r.stderr);
});

test("dry run makes no request", async () => {
  seen.length = 0;
  const r = await run(["--forge", "gitlab", "1", make("dry.mp4"), "--dry-run"]);
  assert.equal(r.code, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.dry_run, true);
  assert.equal(out.forge, "gitlab");
  assert.equal(out.files[0].mime, "video/mp4");
  assert.deepEqual(seen, []);
});

test("missing file", async () => {
  const r = await run(["--forge", "gitlab", "1", join(tmp, "nope.png"), "--host", host]);
  assert.equal(r.code, 2);
  assert.ok("error" in JSON.parse(r.stdout));
});

test("empty file", async () => {
  assert.equal((await run(["--forge", "gitlab", "1", make("empty.png", ""), "--host", host])).code, 2);
});

test("bad extension", async () => {
  assert.equal((await run(["--forge", "gitlab", "1", make("note.txt"), "--host", host])).code, 2);
});

test("too large", async () => {
  assert.equal((await run(["--forge", "gitlab", "1", make("big.png", "x".repeat(100)), "--host", host, "--max-bytes", "10"])).code, 2);
});

test("no token", async () => {
  const r = await run(["--forge", "gitlab", "1", make("t.png"), "--host", host], { GL_TOKEN: undefined });
  assert.equal(r.code, 3);
});

test("upload failure", async () => {
  const r = await run(["--forge", "gitlab", "1", make("fail.png"), "--host", host]);
  assert.equal(r.code, 4);
  assert.match(JSON.parse(r.stdout).error, /HTTP 500/);
});

test("usage", async () => {
  assert.equal((await run([])).code, 2);
});

test("github orphan then second file", async () => {
  resetGithub();
  seen.length = 0;
  const first = make("shot.png", "png-bytes");
  const r = await run([first, "--forge", "github", "--repo", "acme/app", "--host", host, "--pr", "9"]);
  assert.equal(r.code, 0, r.stderr);
  const hash = createHash("sha256").update("png-bytes").digest("hex").slice(0, 16);
  const md = JSON.parse(r.stdout)["shot.png"];
  assert.equal(md, `![shot.png](https://github.com/acme/app/raw/gh-evidence/pr-9/${hash}.png)`);
  assert.ok(seen.some((row) => row[0] === "POST" && row[1].endsWith("/git/refs")));
  assert.ok(seen.some((row) => row[3] === "Bearer stub"));
  const second = make("clip.mp4", "vid-bytes");
  const r2 = await run([second, "--forge", "github", "--repo", "acme/app", "--host", host, "--pr", "9"]);
  assert.equal(r2.code, 0, r2.stderr);
  assert.ok(seen.some((row) => row[0] === "PATCH" && /\/git\/refs\/heads\/gh-evidence$/.test(row[1])));
  assert.match(JSON.parse(r2.stdout)["clip.mp4"], /\.mp4\)$/);
});

test("github dry run prints markdown", async () => {
  seen.length = 0;
  const r = await run([make("dry.png", "abc"), "--forge", "github", "--repo", "acme/app", "--dry-run"]);
  assert.equal(r.code, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.forge, "github");
  assert.match(out.files[0].markdown, /!\[dry\.png\]\(https:\/\/github.com\/acme\/app\/raw\/gh-evidence\/misc\/.+\.png\)/);
  assert.deepEqual(seen, []);
});

test("github no token", async () => {
  const r = await run([make("t.png"), "--forge", "github", "--repo", "acme/app", "--host", host], {
    GH_TOKEN: undefined,
    GITHUB_TOKEN: undefined,
  });
  assert.equal(r.code, 3);
});

test("refuses product branch", async () => {
  const r = await run([make("t.png"), "--forge", "github", "--repo", "acme/app", "--branch", "main", "--dry-run"]);
  assert.equal(r.code, 2);
});
