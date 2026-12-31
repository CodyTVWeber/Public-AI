import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bindAdapter } from '../factory_resolve.mjs';

const REPO = { id: 'demo', root: '/repos/demo', vars: { TRACKER_TOKEN: 't' } };

describe('bindAdapter', () => {
  it('keeps a legacy argv array', () => {
    const bound = bindAdapter(['node', '.ai/factory/adapters/tracker.mjs'], REPO);
    assert.deepEqual(bound.command, ['node', '.ai/factory/adapters/tracker.mjs']);
    assert.equal(bound.repo.vars.FACTORY_ADAPTER, undefined);
  });

  it('resolves a pack adapter and passes the spec', () => {
    const spec = { pack: 'tracker', provider: 'workspace', api_base: 'https://tracker.example', workspace: 'ws', projects: ['p1'] };
    const bound = bindAdapter(spec, REPO);
    assert.equal(bound.command[0], process.execPath);
    assert.match(bound.command[1], /factory\/adapters\/tracker\.mjs$/);
    assert.deepEqual(JSON.parse(bound.repo.vars.FACTORY_ADAPTER), spec);
    assert.equal(bound.repo.vars.TRACKER_TOKEN, 't');
  });

  it('rejects an unknown pack name', () => {
    assert.equal(bindAdapter({ pack: 'other', provider: 'workspace' }, REPO), null);
  });
});
