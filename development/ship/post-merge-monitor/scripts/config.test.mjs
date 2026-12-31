import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MONITOR_REVERT_LABEL, loadConfig, parseRoutes } from './config.mjs';

test('loadConfig reads generic env without vendor defaults', () => {
  const cfg = loadConfig({
    PRODUCTION_APP_URL: 'https://example.test',
    SMOKE_ROUTES: '/,/login',
    SKIP_SMOKE: 'true',
  });
  assert.equal(cfg.productionAppUrl, 'https://example.test');
  assert.equal(cfg.skipSmoke, true);
  assert.deepEqual(cfg.smokeRoutes.map((row) => row.path), ['/', '/login']);
  assert.equal(MONITOR_REVERT_LABEL, 'monitor-revert');
});

test('parseRoutes accepts a JSON array', () => {
  assert.deepEqual(parseRoutes('[{"id":"home","path":"/"}]'), [{ id: 'home', path: '/', mapsFrom: undefined }]);
});
