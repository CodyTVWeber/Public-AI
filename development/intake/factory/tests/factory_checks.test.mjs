import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { adapterVars } from '../factory_adapters.mjs';
import { runCheck } from '../factory_checks.mjs';

const ADVISORY = { id: 'adv-example', package: 'example-lib', advisory: 'fixed upstream' };
const ERROR_LINE = { level: 'error', message: 'request failed', service: 'api', occurred_at: '2026-01-10T00:00:00Z' };

describe('runCheck', () => {
  it('admits advisories through the vuln detector', () => {
    const got = check({ name: 'vuln', command: printing(ADVISORY) });
    assert.deepEqual([got.ok, got.rows.map((row) => row.title)], [true, ['adv-example']]);
  });

  it('admits log errors inside the window', () => {
    const got = check({ name: 'logs', command: printing(ERROR_LINE), since: '2026-01-09T00:00:00Z' });
    assert.deepEqual(got.rows.map((row) => row.source), ['logs']);
  });

  it('drops log errors before the last run', () => {
    const got = check({ name: 'logs', command: printing(ERROR_LINE), since: '2026-01-11T00:00:00Z' });
    assert.deepEqual(got.rows, []);
  });

  it('runs the consumer feeds config', () => {
    const repo = makeRepo();
    const detector = new URL('../../intake-vuln/scripts/detect-advisories.mjs', import.meta.url).pathname;
    writeFileSync(join(repo.root, 'advisories.jsonl'), `${JSON.stringify(ADVISORY)}\n`);
    const source = { name: 'vuln', command: ['node', detector, '--input', 'advisories.jsonl'] };
    writeFileSync(join(repo.root, '.ai', 'intake', 'config.json'), JSON.stringify({ sources: [source] }));
    const got = runCheck({ item: { check: 'feeds' }, adapters: {}, repo });
    assert.deepEqual([got.ok, got.rows.map((row) => row.title)], [true, ['adv-example']]);
  });

  it('gates feeds rows that intake-run only counts', () => {
    const repo = makeRepo();
    const row = { source: 'tracker', kind: 'bug', title: 'Broken page', source_id: 'task-1' };
    const source = { name: 'tasks', via: 'check-signal', command: printing(row) };
    writeFileSync(join(repo.root, '.ai', 'intake', 'config.json'), JSON.stringify({ sources: [source] }));
    const got = runCheck({ item: { check: 'feeds' }, adapters: {}, repo });
    assert.deepEqual(got.rows.map((found) => found.title), ['Broken page']);
  });

  it('tells the adapter the last run', () => {
    const script = 'process.stdout.write(JSON.stringify({source:"tracker",kind:"bug",title:process.env.FACTORY_SINCE,source_id:"1"}))';
    const got = check({ name: 'tracker', command: ['node', '-e', script], since: '2026-01-09T00:00:00Z' });
    assert.equal(got.rows[0].title, '2026-01-09T00:00:00Z');
  });

  it('parks a tracker row the signal contract rejects', () => {
    const repo = makeRepo();
    const got = runCheck({ item: { check: 'tracker' }, adapters: { tracker: printing({ title: 'no source' }) }, repo });
    assert.deepEqual(got.rows, []);
    assert.ok(existsSync(join(repo.root, '.ai', 'intake', 'unparsed', 'tracker.jsonl')));
  });

  it('fails a failing adapter so the last run is kept', () => {
    const got = check({ name: 'tracker', command: ['node', '-e', 'process.exit(1)'] });
    assert.deepEqual([got.ok, got.note], [false, 'adapter-failed']);
  });

  it('fails a check with no adapter', () => {
    assert.equal(runCheck({ item: { check: 'vuln' }, adapters: {}, repo: makeRepo() }).note, 'no-adapter');
  });
});

describe('adapterVars', () => {
  it('passes an adapter only its own tokens', () => {
    const vars = { LOG_TOKEN: 'l', AGENT_TOKEN: 'a', LOG_URL: 'u' };
    const got = adapterVars('logs', vars);
    assert.deepEqual([got.LOG_TOKEN, got.LOG_URL, got.AGENT_TOKEN], ['l', 'u', undefined]);
  });
});

function check({ name, command, since }) {
  return runCheck({ item: { check: name }, since, adapters: { [name]: command }, repo: makeRepo() });
}

function printing(row) {
  return ['node', '-e', `process.stdout.write(${JSON.stringify(JSON.stringify(row))})`];
}

function makeRepo() {
  const root = mkdtempSync(join(tmpdir(), 'factory-checks-'));
  mkdirSync(join(root, '.ai', 'intake'), { recursive: true });
  return { id: 'demo', root, vars: {} };
}
