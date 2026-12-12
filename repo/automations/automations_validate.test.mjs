import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unsupportedKeywords, validateAgainst } from './automations_check-schema.mjs';
import { EXIT, jobNames, loadSchema, resolveConfig, run } from './automations_validate.mjs';

const EXAMPLE = new URL('./example.automation.yml', import.meta.url);
const README = new URL('./README.md', import.meta.url);
const HEAD = 'version: 1\ntimezone: America/Chicago\nowner_ref: owner-primary\n';
const CHECKS = 'checks:\n  test:\n    run: npm test\n  lint:\n    run: npm run lint\n';
const DEPS_ON = 'jobs:\n  deps:\n    enabled: true\n    schedule: "0 8 * * *"\n    ecosystems:\n      - ecosystem: npm\n    gate_checks: [test]\n';

function errorsOf(text) {
  return resolveConfig(text).errors ?? [];
}

function configFile(text) {
  const file = join(mkdtempSync(join(tmpdir(), 'automation-')), '.automation.yml');
  writeFileSync(file, text);
  return file;
}

function runCli(argv) {
  const out = [];
  const err = [];
  const code = run(argv, { stdout: (text) => out.push(text), stderr: (text) => err.push(text) });
  return { code, out: out.join(''), err: err.join('') };
}

describe('schema file', () => {
  it('uses only keywords the validator implements', () => {
    assert.deepEqual(unsupportedKeywords(loadSchema()), []);
  });

  it('declares draft 2020-12', () => {
    assert.equal(loadSchema().$schema, 'https://json-schema.org/draft/2020-12/schema');
  });

  it('names the six jobs', () => {
    assert.deepEqual(jobNames(), ['deps', 'clean_code', 'speed', 'health_sweep', 'retro', 'fix_from_logs']);
  });
});

describe('resolveConfig', () => {
  it('accepts the example file and every README yaml block', () => {
    const blocks = yamlBlocks(readFileSync(README, 'utf8'));
    assert.ok(blocks.length > 0);
    for (const text of [readFileSync(EXAMPLE, 'utf8'), ...blocks]) {
      assert.equal(resolveConfig(text).errors, undefined);
    }
  });

  it('accepts a minimal file with no jobs', () => {
    assert.equal(resolveConfig(`${HEAD}jobs: {}\n`).errors, undefined);
  });

  it('fills conservative defaults', () => {
    const { config } = resolveConfig(`${HEAD}${CHECKS}${DEPS_ON}`);
    assert.equal(config.visibility, 'public');
    assert.equal(config.production_read, false);
    assert.deepEqual(config.rules, ['AGENTS.md']);
    assert.equal(config.jobs.deps.mode, 'report');
    assert.equal(config.jobs.deps.auto_merge, false);
    assert.deepEqual(config.jobs.deps.levels, { patch: true, minor: true, major: true });
    assert.equal(config.jobs.deps.ecosystems[0].path, '.');
    assert.equal(config.checks.test.timeout_seconds, 600);
  });

  it('produces output the schema accepts again', () => {
    const { config } = resolveConfig(readFileSync(EXAMPLE, 'utf8'));
    assert.deepEqual(validateAgainst(loadSchema(), config), []);
  });

  it('reports a YAML error', () => {
    assert.match(errorsOf('a: 1\na: 2\n')[0], /duplicate key/);
  });
});

describe('resolveConfig rejects', () => {
  it('a missing owner_ref', () => assert.match(errorsOf('version: 1\ntimezone: UTC\njobs: {}\n')[0], /owner_ref/));
  it('an unknown top-level key', () => assert.match(errorsOf(`${HEAD}jobs: {}\nextra: 1\n`)[0], /unknown key extra/));
  it('an unknown job', () => assert.match(errorsOf(`${HEAD}jobs:\n  nightly:\n    enabled: true\n`)[0], /unknown key nightly/));
  it('a job named like an inherited property', () => assert.match(errorsOf(`${HEAD}jobs:\n  toString:\n    enabled: true\n`)[0], /unknown key toString/));
  it('an unknown timezone', () => assert.match(errorsOf('version: 1\ntimezone: Mars/Base\nowner_ref: owner-primary\njobs: {}\n')[0], /unknown IANA zone/));
  it('a person-like owner_ref', () => assert.match(errorsOf('version: 1\ntimezone: UTC\nowner_ref: not a handle\njobs: {}\n')[0], /owner_ref/));
  it('a colon in owner_ref', () => assert.match(errorsOf('version: 1\ntimezone: UTC\nowner_ref: owner:primary\njobs: {}\n')[0], /owner_ref/));
  it('a bad cron', () => assert.match(errorsOf(`${HEAD}${CHECKS}${DEPS_ON.replace('0 8 * * *', 'daily')}`)[0], /schedule/));
  it('an enabled job without a schedule', () => assert.match(errorsOf(`${HEAD}jobs:\n  retro:\n    enabled: true\n`)[0], /schedule/));
  it('an enabled deps job without ecosystems', () => {
    const text = `${HEAD}${CHECKS}jobs:\n  deps:\n    enabled: true\n    schedule: "0 8 * * *"\n    gate_checks: [test]\n`;
    assert.match(errorsOf(text)[0], /ecosystems/);
  });
  it('fix mode without gate checks', () => {
    const text = `${HEAD}jobs:\n  clean_code:\n    enabled: true\n    schedule: "0 8 * * 3"\n    mode: fix\n`;
    assert.match(errorsOf(text)[0], /gate_checks/);
  });
  it('a gate check that is not defined', () => assert.match(errorsOf(`${HEAD}${DEPS_ON}`)[0], /no check named test/));
  it('a key outside the check shape', () => assert.match(errorsOf(`${HEAD}checks:\n  test:\n    run: x\n    env: A=1\njobs: {}\n`)[0], /unknown key env/));
  it('a path that climbs out of the repo', () => assert.match(errorsOf(`${HEAD}exclusions:\n  - "../x"\njobs: {}\n`)[0], /exclusions/));
  it('a log source that is a URL', () => {
    const text = `${HEAD}jobs:\n  fix_from_logs:\n    enabled: true\n    schedule: "0 8 * * *"\n    log_sources:\n      - ref: "https://json-schema.org/draft/2020-12/schema"\n        kind: database\n`;
    assert.match(errorsOf(text)[0], /ref/);
  });
  it('complex ticket without a ticket block', () => {
    const text = `${HEAD}jobs:\n  fix_from_logs:\n    enabled: false\n    complex: ticket\n`;
    assert.match(errorsOf(text)[0], /ticket/);
  });
  it('a version other than 1', () => assert.match(errorsOf('version: 2\ntimezone: UTC\nowner_ref: owner-primary\njobs: {}\n')[0], /version/));
});

describe('automations_validate CLI', () => {
  it('exits 0 for a valid file', () => {
    assert.equal(runCli(['--config', configFile(`${HEAD}jobs: {}\n`)]).code, EXIT.OK);
  });

  it('exits 1 when the file is missing', () => {
    const result = runCli(['--config', join(tmpdir(), 'no-such-dir', '.automation.yml')]);
    assert.equal(result.code, EXIT.INVALID);
    assert.match(result.err, /missing or unreadable/);
  });

  it('exits 1 for an invalid file', () => {
    assert.equal(runCli(['--config', configFile('version: 1\n')]).code, EXIT.INVALID);
  });

  it('does not read a JSON config', () => {
    assert.equal(runCli(['--config', join(tmpdir(), 'no-such-dir', '.automation.json')]).code, EXIT.INVALID);
  });

  it('exits 3 when the job is absent', () => {
    assert.equal(runCli(['--job', 'deps', '--config', configFile(`${HEAD}jobs: {}\n`)]).code, EXIT.JOB_OFF);
  });

  it('exits 3 when the job is disabled', () => {
    const file = configFile(`${HEAD}jobs:\n  retro:\n    enabled: false\n`);
    assert.equal(runCli(['--job', 'retro', '--config', file]).code, EXIT.JOB_OFF);
  });

  it('exits 0 when the job is enabled', () => {
    const file = configFile(`${HEAD}jobs:\n  retro:\n    enabled: true\n    schedule: "15 6 * * 1"\n`);
    assert.equal(runCli(['--job', 'retro', '--config', file]).code, EXIT.OK);
  });

  it('exits 2 for an unknown job name', () => {
    assert.equal(runCli(['--job', 'nightly', '--config', configFile(`${HEAD}jobs: {}\n`)]).code, EXIT.USAGE);
  });

  it('exits 2 for an unknown flag', () => {
    assert.equal(runCli(['--bogus']).code, EXIT.USAGE);
  });

  it('prints the resolved config as JSON', () => {
    const result = runCli(['--print', '--config', configFile(`${HEAD}jobs: {}\n`)]);
    assert.equal(JSON.parse(result.out).visibility, 'public');
  });
});

describe('deps levels', () => {
  const deps = (levels) => `${HEAD}${CHECKS}jobs:\n  deps:\n    enabled: true\n    schedule: "0 8 * * *"\n    ecosystems:\n      - ecosystem: npm\n    gate_checks: [test]\n${levels}`;

  it('rejects major false', () => {
    assert.match(errorsOf(deps('    levels:\n      major: false\n'))[0], /major/);
  });

  it('accepts patch false with major true', () => {
    assert.deepEqual(errorsOf(deps('    levels:\n      patch: false\n      major: true\n')), []);
  });

  it('fills major true when levels are omitted', () => {
    assert.deepEqual(resolveConfig(deps('')).config.jobs.deps.levels, { patch: true, minor: true, major: true });
  });

  it('fills major true when only patch is listed', () => {
    assert.equal(resolveConfig(deps('    levels:\n      patch: false\n')).config.jobs.deps.levels.major, true);
  });
});

describe('deps ignore levels', () => {
  const ignore = (levels) => `${HEAD}${CHECKS}jobs:\n  deps:\n    enabled: true\n    schedule: "0 8 * * *"\n    ecosystems:\n      - ecosystem: npm\n    gate_checks: [test]\n    ignore:\n      - package: example-pkg\n        levels: [${levels}]\n`;

  it('rejects major', () => assert.match(errorsOf(ignore('major'))[0], /levels/));
  it('accepts minor', () => assert.deepEqual(errorsOf(ignore('minor')), []));
});

function yamlBlocks(markdown) {
  return [...markdown.matchAll(/```ya?ml\n([\s\S]*?)```/g)].map((match) => match[1]);
}
