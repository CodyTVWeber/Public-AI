import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { findRoots, needsSummary } from '../find-roots.mjs';
import { detectEcosystem } from '../detect-ecosystem.mjs';
import { advisoriesFromComposer } from '../export-composer-audit.mjs';
import { outdatedFromComposer } from '../export-composer-outdated.mjs';

const STAMP = '2026-12-31T00:00:00.000Z';

function scratch() {
  return mkdtempSync(join(tmpdir(), 'roots-'));
}

function write(path, body = '') {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
}

describe('detectEcosystem', () => {
  test('requires package.json with a lockfile for npm', () => {
    const root = scratch();
    try {
      writeFileSync(join(root, 'package.json'), '{}');
      assert.equal(detectEcosystem(root).ecosystem, 'none');
      writeFileSync(join(root, 'package-lock.json'), '{}');
      assert.equal(detectEcosystem(root).ecosystem, 'npm');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('detects composer and requirements globs', () => {
    const root = scratch();
    try {
      writeFileSync(join(root, 'composer.json'), '{}');
      assert.equal(detectEcosystem(root).ecosystem, 'composer');
      const pip = scratch();
      try {
        writeFileSync(join(pip, 'requirements-browser.txt'), 'x==1\n');
        assert.equal(detectEcosystem(pip).ecosystem, 'pip');
      } finally {
        rmSync(pip, { recursive: true });
      }
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});

describe('findRoots fixtures', () => {
  test('nested npm roots skip node_modules', () => {
    const root = scratch();
    try {
      write(join(root, 'package.json'), '{}');
      write(join(root, 'package-lock.json'), '{}');
      write(join(root, 'apps', 'web', 'package.json'), '{}');
      write(join(root, 'apps', 'web', 'package-lock.json'), '{}');
      write(join(root, 'node_modules', 'leftpad', 'package.json'), '{}');
      write(join(root, 'node_modules', 'leftpad', 'package-lock.json'), '{}');
      const roots = findRoots(root).map((row) => row.root).sort();
      assert.deepEqual(roots, ['.', 'apps/web']);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('composer root', () => {
    const root = scratch();
    try {
      write(join(root, 'composer.json'), '{}');
      write(join(root, 'composer.lock'), '{}');
      assert.deepEqual(findRoots(root), [{ ecosystem: 'composer', root: '.' }]);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('mixed npm composer and uv with roots filter', () => {
    const root = scratch();
    try {
      write(join(root, 'tools', 'web', 'package.json'), '{}');
      write(join(root, 'tools', 'web', 'package-lock.json'), '{}');
      write(join(root, 'composer.json'), '{}');
      write(join(root, 'voice', 'uv.lock'), '');
      write(join(root, 'voice', 'pyproject.toml'), '[project]\nname="voice"\n');
      const all = findRoots(root).map((row) => `${row.ecosystem}:${row.root}`).sort();
      assert.deepEqual(all, ['composer:.', 'npm:tools/web', 'uv:voice']);
      const limited = findRoots(root, { roots: 'tools/web,voice' });
      assert.deepEqual(
        limited.map((row) => row.root).sort(),
        ['tools/web', 'voice'],
      );
      assert.deepEqual(needsSummary(findRoots(root)), {
        node: true,
        python: true,
        composer: true,
      });
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});

describe('composer exporters', () => {
  test('audit map and outdated installed list', () => {
    const adv = advisoriesFromComposer(
      {
        advisories: {
          'acme/lib': [{ advisoryId: 'adv-1', title: 'XSS', link: 'https://example.test/a' }],
        },
      },
      STAMP,
    );
    assert.deepEqual(adv, [
      {
        id: 'https://example.test/a',
        package: 'acme/lib',
        advisory: 'XSS',
        occurred_at: STAMP,
      },
    ]);
    const out = outdatedFromComposer(
      { installed: [{ name: 'acme/lib', version: 'old', latest: 'newer' }] },
      STAMP,
    );
    assert.deepEqual(out, [
      { package: 'acme/lib', current: 'old', wanted: 'newer', occurred_at: STAMP },
    ]);
  });
});
