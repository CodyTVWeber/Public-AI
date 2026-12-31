#!/usr/bin/env node
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { handlePush } from './intake-push.mjs';

const HELP = 'Usage: intake-webhook.mjs --secret-env VAR [--port N] [--root DIR] [--host HOST]';
const DEFAULT_PORT = 8787;
const DEFAULT_HOST = 'localhost';
const PATH = '/intake/push';
const SIG_HEADERS = ['x-intake-signature', 'x-hub-signature-256'];
const STATUS_OK = 200;
const STATUS_BAD_REQUEST = 400;
const STATUS_NOT_FOUND = 404;
const STATUS_METHOD = 405;

export function startWebhook(job) {
  const server = createWebhookServer(job);
  return new Promise((resolve) => {
    server.listen(job.port, job.host, () => resolve(server));
  });
}

export function createWebhookServer(job) {
  return createServer((req, res) => onRequest({ req, res, job }));
}

function onRequest(ctx) {
  if (ctx.req.method === 'GET' && ctx.req.url === '/health') {
    writeJson(ctx.res, STATUS_OK, { ok: true });
    return;
  }
  if (ctx.req.method !== 'POST') {
    writeJson(ctx.res, STATUS_METHOD, { ok: false, error: 'method' });
    return;
  }
  routePush(ctx);
}

function routePush(ctx) {
  const url = new URL(ctx.req.url || '/', `http://${ctx.job.host}`);
  if (url.pathname !== PATH) {
    writeJson(ctx.res, STATUS_NOT_FOUND, { ok: false, error: 'path' });
    return;
  }
  const source = text(url.searchParams.get('source'));
  if (!source) {
    writeJson(ctx.res, STATUS_BAD_REQUEST, { ok: false, error: 'source' });
    return;
  }
  readBody(ctx.req).then((body) => respondPush({ ...ctx, source, body }));
}

function respondPush(ctx) {
  const result = handlePush({
    source: ctx.source,
    secretEnv: ctx.job.secretEnv,
    signature: signatureOf(ctx.req),
    root: ctx.job.root,
    body: ctx.body,
  });
  writeJson(ctx.res, result.status, { ok: result.ok });
}

function signatureOf(req) {
  for (const name of SIG_HEADERS) {
    const value = req.headers[name];
    if (typeof value === 'string' && value) return value;
  }
  return '';
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function writeJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(`${JSON.stringify(body)}\n`);
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad || !opts.secretEnv) process.exit(2);
  startWebhook({
    secretEnv: opts.secretEnv,
    root: opts.root,
    port: opts.port || DEFAULT_PORT,
    host: opts.host || DEFAULT_HOST,
  }).then(announce);
}

function announce(server) {
  const addr = server.address();
  process.stdout.write(`intake-webhook: listening ${addr.address}:${addr.port}${PATH}\n`);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--secret-env' && argv[i + 1]) opts.secretEnv = argv[++i];
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--host' && argv[i + 1]) opts.host = argv[++i];
    else if (arg === '--port' && argv[i + 1]) opts.port = Number(argv[++i]);
    else opts.bad = true;
  }
  return opts;
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
