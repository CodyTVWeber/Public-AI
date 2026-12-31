import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const TICK = fileURLToPath(new URL('../factory_tick.mjs', import.meta.url));
const FINDINGS = [1, 2, 3, 4].map((id) => ({ source: 'tracker', kind: 'bug', title: `Broken page ${id}`, source_id: `task-${id}` }));

describe('tick in report mode', () => {
  it('records verdicts and spawns nothing', () => {
    const world = makeWorld();
    const got = world.tick({});
    assert.deepEqual(verdicts(got), ['launch', 'launch', 'launch', 'launch']);
    assert.deepEqual(got.lines.filter((line) => line.held).map((line) => line.held), ['repo-prs']);
    assert.equal(world.spawned(), '');
    assert.deepEqual(statuses(world), ['queued', 'queued', 'queued', 'queued']);
    assert.equal(world.state('caps.json'), null);
  });

  it('is the default for any mode other than live', () => {
    const world = makeWorld();
    world.tick({ FACTORY_MODE: 'Live ' });
    assert.equal(world.spawned(), '');
  });

  it('admits findings onto the intake queue', () => {
    const world = makeWorld();
    world.tick({});
    const queue = readFileSync(join(world.repo, '.ai', 'intake', 'signals.jsonl'), 'utf8');
    assert.equal(queue.trim().split('\n').length, 4);
  });

  it('skips a repo with no checklist', () => {
    const world = makeWorld({ checklist: null });
    assert.deepEqual(world.tick({}).lines.map((line) => line.note), ['no-checklist']);
  });
});

describe('tick in live mode', () => {
  it('spawns up to the pull request cap and keeps the rest queued', () => {
    const world = makeWorld();
    world.tick({ FACTORY_MODE: 'live' });
    assert.equal(world.spawned().trim().split('\n').length, 3);
    assert.deepEqual(statuses(world), ['in-flight', 'in-flight', 'in-flight', 'queued']);
  });

  it('sends the step zero prompt with only the agent token', () => {
    const world = makeWorld();
    world.tick({ FACTORY_MODE: 'live' });
    const first = JSON.parse(world.spawned().split('\n')[0]);
    assert.match(first.prompt, /Related prior work/);
    assert.match(first.prompt, /not-low/);
    assert.deepEqual(first.tokens, ['AGENT_TOKEN']);
  });

  it('keeps one live agent per fingerprint', () => {
    const world = makeWorld({ findings: FINDINGS.slice(0, 1) });
    world.tick({ FACTORY_MODE: 'live' });
    world.age();
    const second = world.tick({ FACTORY_MODE: 'live' });
    assert.deepEqual(verdicts(second), ['skip-active']);
    assert.equal(world.spawned().trim().split('\n').length, 1);
  });

  it('relaunches a dead agent', () => {
    const world = makeWorld({ findings: FINDINGS.slice(0, 1), run: 'errored' });
    world.tick({ FACTORY_MODE: 'live' });
    world.age();
    const second = world.tick({ FACTORY_MODE: 'live' });
    assert.deepEqual(verdicts(second), ['relaunch-dead']);
    assert.equal(rows(world)[0].attempts, 2);
  });
});

describe('recurrence after deploy', () => {
  it('relaunches once, escalates the next return, and clears', () => {
    const world = makeWorld({ findings: FINDINGS.slice(0, 1) });
    world.tick({ FACTORY_MODE: 'live' });
    assert.deepEqual(verdicts(world.redeploy()), ['relaunch-once']);
    assert.deepEqual(verdicts(world.redeploy()), ['escalate']);
    assert.deepEqual(statuses(world), ['escalated']);
    assert.equal(world.spawned().trim().split('\n').length, 2);
    world.tick({}, ['--clear', 'demo', rows(world)[0].fingerprint]);
    assert.deepEqual(statuses(world), ['queued']);
  });
});

describe('health', () => {
  it('passes after a tick', () => {
    const world = makeWorld();
    world.tick({});
    assert.equal(world.tick({}, ['--health']).lines[0].healthy, true);
  });
});

describe('kill switch', () => {
  it('stops on FACTORY_KILL before any check', () => {
    const world = makeWorld();
    const got = world.tick({ FACTORY_MODE: 'live', FACTORY_KILL: '1' });
    assert.deepEqual(got.lines.map((line) => line.note), ['killed']);
    assert.equal(existsSync(join(world.repo, '.ai', 'intake', 'signals.jsonl')), false);
  });

  it('stops on the kill file', () => {
    const world = makeWorld();
    writeFileSync(join(world.stateDir, 'kill'), '');
    assert.deepEqual(world.tick({ FACTORY_MODE: 'live' }).lines.map((line) => line.note), ['killed']);
    assert.equal(world.spawned(), '');
  });
});

function makeWorld(options = {}) {
  const base = mkdtempSync(join(tmpdir(), 'factory-tick-'));
  const world = { repo: join(base, 'repo'), stateDir: join(base, 'state'), log: join(base, 'spawned.jsonl') };
  mkdirSync(join(world.repo, '.ai', 'factory'), { recursive: true });
  mkdirSync(world.stateDir);
  writeAdapters(base, options);
  writeConsumer({ repo: world.repo, base, options });
  const config = join(base, 'repos.json');
  const secrets = join(base, 'demo.env');
  writeFileSync(secrets, 'TRACKER_TOKEN=fake-tracker\nAGENT_TOKEN=fake-agent\n');
  writeFileSync(config, JSON.stringify({ repos: [{ id: 'demo', root: world.repo, env_file: secrets }] }));
  world.tick = (extra, args) => runTick({ FACTORY_CONFIG: config, FACTORY_STATE_DIR: world.stateDir, ...extra }, args);
  world.redeploy = () => {
    const deployedAt = new Date(Date.now() - 3600000).toISOString();
    const live = { run: { status: 'finished' }, pr: { number: 1, state: 'merged' }, deployed_at: deployedAt };
    writeFileSync(join(base, 'status.mjs'), `process.stdout.write('${JSON.stringify(live)}');\n`);
    world.age();
    return runTick({ FACTORY_CONFIG: config, FACTORY_STATE_DIR: world.stateDir, FACTORY_MODE: 'live' });
  };
  world.spawned = () => (existsSync(world.log) ? readFileSync(world.log, 'utf8') : '');
  world.state = (name) => readJson(join(world.stateDir, name));
  world.age = () => rm(join(world.stateDir, 'last-run', 'demo.json'));
  return world;
}

function writeConsumer({ repo, base, options }) {
  const adapters = Object.fromEntries(['tracker', 'spawn', 'status'].map((name) => [name, ['node', join(base, `${name}.mjs`)]]));
  writeFileSync(join(repo, '.ai', 'factory', 'overrides.json'), JSON.stringify({ adapters }));
  if (options.checklist === null) return;
  const checklist = { items: [{ id: 'tasks', check: 'tracker', tag: 'hourly' }] };
  writeFileSync(join(repo, '.ai', 'factory', 'checklist.json'), JSON.stringify(checklist));
}

function writeAdapters(base, options) {
  const lines = (options.findings || FINDINGS).map((row) => JSON.stringify(row)).join('\n');
  writeFileSync(join(base, 'tracker.mjs'), `process.stdout.write(${JSON.stringify(lines)});\n`);
  writeFileSync(join(base, 'spawn.mjs'), spawnScript(join(base, 'spawned.jsonl')));
  const run = JSON.stringify({ run: { status: options.run || 'running' } });
  writeFileSync(join(base, 'status.mjs'), `process.stdout.write('${run}');\n`);
}

function spawnScript(log) {
  return `import { appendFileSync, readFileSync } from 'node:fs';
const job = JSON.parse(readFileSync(0, 'utf8'));
const tokens = Object.keys(process.env).filter((key) => key.endsWith('_TOKEN'));
appendFileSync(${JSON.stringify(log)}, JSON.stringify({ ...job, tokens }) + '\\n');
process.stdout.write(JSON.stringify({ agent_id: 'agent-' + job.fingerprint.slice(0, 6) }));
`;
}

function runTick(extra, args = []) {
  const base = { PATH: process.env.PATH, FORGE_TOKEN: 'fake' };
  const got = spawnSync(process.execPath, [TICK, ...args], { encoding: 'utf8', env: { ...base, ...extra } });
  assert.equal(got.status, 0, got.stderr);
  return { lines: got.stdout.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)) };
}

function verdicts(got) {
  return got.lines.map((line) => line.verdict).filter(Boolean);
}

function statuses(world) {
  return rows(world).map((row) => row.status).sort();
}

function rows(world) {
  return Object.values(world.state('ledger/demo.index.json').rows);
}

function readJson(path) {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
}

function rm(path) {
  writeFileSync(path, '{"items":{}}');
}
