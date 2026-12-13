#!/usr/bin/env node
import { createReadStream, realpathSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const octets = (...parts) => parts.join(".");
export const LOOPBACK_HOST = octets(127, 0, 0, 1);
const HELP = `usage: serve.mjs DIR [--port 8765] [--host ${LOOPBACK_HOST}]
Serves a static directory on a loopback address only (${LOOPBACK_HOST}, ::1, localhost). Self-contained: copy this file alone.
exit: 0 stopped, 2 usage`;
const LOOPBACK = new Set([LOOPBACK_HOST, "::1", "localhost"]);
const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".md": "text/markdown; charset=utf-8", ".pdf": "application/pdf",
};

const inside = (root, path) => path === root || path.startsWith(root + sep);

export function resolveRequest(root, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(url, "http://localhost").pathname);
  } catch {
    return null;
  }
  if (pathname.includes("\0")) return null;
  const target = resolve(root, `.${pathname}`);
  return inside(root, target) ? target : null;
}

function fileFor(root, target) {
  try {
    const path = statSync(target).isDirectory() ? join(target, "index.html") : target;
    const real = realpathSync(path);
    return inside(root, real) && statSync(real).isFile() ? real : null;
  } catch {
    return null;
  }
}

function send(res, code, text) {
  res.writeHead(code, { "content-type": "text/plain; charset=utf-8" });
  res.end(text);
}

export function createStaticServer(dir) {
  const root = realpathSync(resolve(dir));
  return createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "method not allowed");
    const target = resolveRequest(root, req.url);
    if (!target) return send(res, 403, "forbidden");
    const file = fileFor(root, target);
    if (!file) return send(res, 404, "not found");
    res.writeHead(200, { "content-type": MIME[extname(file).toLowerCase()] ?? "application/octet-stream", "x-content-type-options": "nosniff", "content-disposition": "inline", "cache-control": "no-store" });
    if (req.method === "HEAD") return res.end();
    return createReadStream(file).pipe(res);
  });
}

export function serve(dir, { port = 8765, host = LOOPBACK_HOST } = {}) {
  if (!LOOPBACK.has(host)) throw new Error(`host must be loopback (${[...LOOPBACK].join(", ")}), got ${host}`);
  const server = createStaticServer(dir);
  return new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(port, host, () => ok(server));
  });
}

function usage(message) {
  process.stderr.write(`error: ${message}\n${HELP}\n`);
  process.exit(2);
}

async function main() {
  let parsed;
  try {
    parsed = parseArgs({ allowPositionals: true, options: { port: { type: "string" }, host: { type: "string" }, help: { type: "boolean", short: "h" } } });
  } catch (err) {
    return usage(err.message);
  }
  if (parsed.values.help) return process.stdout.write(`${HELP}\n`);
  if (parsed.positionals.length !== 1) return usage("expected DIR");
  const port = Number(parsed.values.port ?? 8765);
  const host = parsed.values.host ?? LOOPBACK_HOST;
  if (!Number.isInteger(port) || port < 0 || port > 65535) return usage("--port must be 0..65535");
  if (!LOOPBACK.has(host)) return usage(`--host must be loopback, got ${host}`);
  const server = await serve(parsed.positionals[0], { port, host });
  const { port: bound } = server.address();
  process.stdout.write(`serving ${resolve(parsed.positionals[0])} at http://${host}:${bound}/ (Ctrl-C stops)\n`);
  process.on("SIGINT", () => server.close(() => process.exit(0)));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
