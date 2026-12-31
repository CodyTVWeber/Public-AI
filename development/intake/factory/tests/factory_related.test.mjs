import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_STACK_PATHS } from '../../../../shared/stack-paths.mjs';
import { relate } from '../factory_related.mjs';

describe('relate', () => {
  it('matches the same signature', () => {
    assert.equal(rule({ signature: 'logs api: boom' }, { signature: 'logs api: boom' }), 'signature');
  });

  it('matches the same tracker item', () => {
    assert.equal(rule({ tracker_id: 't-1' }, { tracker_id: 't-1' }), 'tracker');
  });

  it('matches the same file', () => {
    assert.equal(rule({ paths: ['src/a.js'] }, { paths: ['src/a.js'] }), 'path');
  });

  it('matches two paths in one stack area', () => {
    assert.equal(rule({ paths: ['edge-functions/a/index.js'] }, { paths: ['edge-functions/b/index.js'] }), 'area');
  });

  it('matches nothing for unrelated rows', () => {
    assert.equal(rule({ signature: 'a', paths: ['src/a.js'] }, { signature: 'b', paths: ['web/b.js'] }), '');
  });
});

function rule(left, right) {
  return relate([left, right], DEFAULT_STACK_PATHS);
}
