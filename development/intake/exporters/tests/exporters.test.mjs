import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { advisoriesFromAudit } from '../export-npm-audit.mjs';
import { outdatedFromNpm } from '../export-npm-outdated.mjs';
import { outdatedFromPnpm } from '../export-pnpm-outdated.mjs';
import { outdatedFromYarn } from '../export-yarn-outdated.mjs';
import { outdatedFromPip } from '../export-pip-outdated.mjs';
import { outdatedFromUv } from '../export-uv-outdated.mjs';
import { cleanRowsFromQuality } from '../export-quality-findings.mjs';
import { detectEcosystem } from '../detect-ecosystem.mjs';

const STAMP = '2026-12-31T00:00:00.000Z';

describe('advisoriesFromAudit', () => {
  test('maps via objects into advisory rows', () => {
    const rows = advisoriesFromAudit(
      {
        vulnerabilities: {
          leftpad: {
            severity: 'high',
            via: [{ source: 123, title: 'Prototype pollution', severity: 'high', url: 'https://example.test/adv' }],
          },
        },
      },
      STAMP,
    );
    assert.deepEqual(rows, [
      { id: 'https://example.test/adv', package: 'leftpad', advisory: 'Prototype pollution', occurred_at: STAMP },
    ]);
  });
});

describe('outdated exporters', () => {
  test('npm skips locked wanted', () => {
    const rows = outdatedFromNpm(
      {
        chart: { current: 'old', wanted: 'newer', latest: 'newer' },
        locked: { current: 'same', wanted: 'same', latest: 'newer' },
      },
      STAMP,
    );
    assert.deepEqual(rows, [{ package: 'chart', current: 'old', wanted: 'newer', occurred_at: STAMP }]);
  });

  test('pnpm array form', () => {
    const rows = outdatedFromPnpm([{ name: 'x', current: 'old', latest: 'newer' }], STAMP);
    assert.equal(rows[0].package, 'x');
    assert.equal(rows[0].wanted, 'newer');
  });

  test('yarn table body', () => {
    const rows = outdatedFromYarn({ data: { body: [['x', 'old', 'newer', 'newer']] } }, STAMP);
    assert.deepEqual(rows[0], { package: 'x', current: 'old', wanted: 'newer', occurred_at: STAMP });
  });

  test('pip list outdated', () => {
    const rows = outdatedFromPip([{ name: 'x', version: 'old', latest_version: 'newer' }], STAMP);
    assert.equal(rows[0].wanted, 'newer');
  });

  test('uv packages wrapper', () => {
    const rows = outdatedFromUv({ packages: [{ name: 'x', version: 'old', latest_version: 'newer' }] }, STAMP);
    assert.equal(rows.length, 1);
  });
});

describe('cleanRowsFromQuality', () => {
  test('maps quality findings to clean-code rows', () => {
    const rows = cleanRowsFromQuality({
      findings: [{ file: 'src/a.mjs', rule: 'file-size', message: 'file too long' }],
    });
    assert.deepEqual(rows, [{ path: 'src/a.mjs', finding: 'file too long', rule: 'file-size' }]);
  });
});

describe('detectEcosystem', () => {
  test('prefers pnpm then yarn then npm', () => {
    const root = mkdtempSync(join(tmpdir(), 'eco-'));
    try {
      writeFileSync(join(root, 'package.json'), '{}');
      writeFileSync(join(root, 'package-lock.json'), '{}');
      assert.equal(detectEcosystem(root).ecosystem, 'npm');
      writeFileSync(join(root, 'pnpm-lock.yaml'), '');
      assert.equal(detectEcosystem(root).ecosystem, 'pnpm');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('none when empty', () => {
    const root = mkdtempSync(join(tmpdir(), 'eco-'));
    try {
      assert.equal(detectEcosystem(root).ecosystem, 'none');
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});
