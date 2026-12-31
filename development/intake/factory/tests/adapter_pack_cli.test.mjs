import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const TRACKER = fileURLToPath(new URL('../adapters/tracker.mjs', import.meta.url));

describe('pack adapter cli', () => {
  it('runs the tracker pack adapter from FACTORY_ADAPTER', async () => {
    const server = createServer((req, res) => {
      assert.equal(req.method, 'GET');
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ data: [{ gid: 't1', name: 'Pack task', modified_at: '2026-12-31T00:00:00.000Z' }] }));
    });
    await listen(server);
    const { port } = server.address();
    const spec = {
      pack: 'tracker',
      provider: 'workspace',
      api_base: `http://localhost:${port}`,
      workspace: 'ws-1',
      projects: ['p-1'],
    };
    const got = await runCli(TRACKER, {
      FACTORY_ADAPTER: JSON.stringify(spec),
      TRACKER_TOKEN: 'pat',
      FACTORY_SINCE: '2026-12-30T00:00:00.000Z',
    });
    server.close();
    assert.equal(got.status, 0, got.stderr);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source_id, 't1');
    assert.equal(row.title, 'Pack task');
  });
});

function listen(server) {
  return new Promise((resolve) => server.listen(0, 'localhost', resolve));
}

function runCli(script, env) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script], { env: { PATH: process.env.PATH, ...env } });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}
