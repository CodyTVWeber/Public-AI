import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createWebhookServer } from '../intake-webhook.mjs';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'intake-webhook.mjs');
const envName = 'INTAKE_PUSH_HMAC';
const hmacKey = 'fixture-hmac-key';
const body = '{"title":"Save fails","actual":"row missing"}\n';

test('help exits 0 and missing secret exits 2', () => {
  assert.equal(run(['--help']).status, 0);
  assert.equal(run([]).status, 2);
});

test('POST with matching signature spools and returns 200', async () => {
  const root = mkdtempSync(join(tmpdir(), 'hook-'));
  const server = createWebhookServer({ secretEnv: envName, root, host: 'localhost' });
  process.env[envName] = hmacKey;
  try {
    const port = await listen(server);
    const signature = `sha256=${createHmac('sha256', hmacKey).update(body).digest('hex')}`;
    const got = await request({
      port,
      method: 'POST',
      path: '/intake/push?source=bug-form',
      body,
      headers: { 'x-intake-signature': signature },
    });
    assert.equal(got.status, 200);
    assert.equal(JSON.parse(got.body).ok, true);
    assert.match(readFileSync(join(root, '.ai/intake/spool/bug-form.jsonl'), 'utf8'), /Save fails/);
  } finally {
    delete process.env[envName];
    await close(server);
    rmSync(root, { recursive: true });
  }
});

test('POST with bad signature returns 401', async () => {
  const root = mkdtempSync(join(tmpdir(), 'hook-'));
  const server = createWebhookServer({ secretEnv: envName, root, host: 'localhost' });
  process.env[envName] = hmacKey;
  try {
    const port = await listen(server);
    const got = await request({
      port,
      method: 'POST',
      path: '/intake/push?source=bug-form',
      body,
      headers: { 'x-intake-signature': '00'.repeat(32) },
    });
    assert.equal(got.status, 401);
    assert.equal(JSON.parse(got.body).ok, false);
  } finally {
    delete process.env[envName];
    await close(server);
    rmSync(root, { recursive: true });
  }
});

test('health returns 200', async () => {
  const server = createWebhookServer({ secretEnv: envName, host: 'localhost' });
  try {
    const port = await listen(server);
    const got = await request({ port, method: 'GET', path: '/health', body: '' });
    assert.equal(got.status, 200);
    assert.equal(JSON.parse(got.body).ok, true);
  } finally {
    await close(server);
  }
});

function run(args) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8' });
}

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, 'localhost', () => resolve(server.address().port));
  });
}

function close(server) {
  return new Promise((resolve) => server.close(resolve));
}

function request(job) {
  return new Promise((resolve, reject) => {
    const url = new URL(job.path, `http://localhost:${job.port}`);
    const req = http.request(
      {
        hostname: 'localhost',
        port: job.port,
        path: `${url.pathname}${url.search}`,
        method: job.method,
        headers: job.headers || {},
      },
      (res) => collect(res, resolve),
    );
    req.on('error', reject);
    req.write(job.body || '');
    req.end();
  });
}

function collect(res, resolve) {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(chunk));
  res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
}
