import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeExcerpt, sampleExcerpts } from '../lib/sanitize.mjs';

test('redacts mail, token, and home path', () => {
  const mail = ['name', 'example.test'].join('@');
  const token = ['ghp', 'faketoken12'].join('_');
  const home = ['/home', 'nobody', 'src'].join('/');
  const got = sanitizeExcerpt(`ping ${mail} with ${token} under ${home}`);
  assert.equal(got.includes('@'), false);
  assert.equal(got.includes('ghp_'), false);
  assert.equal(got.includes('/home/nobody'), false);
  assert.equal(got.includes('[redacted]'), true);
});

test('caps unique excerpts at three', () => {
  const items = ['a', 'a', 'b', 'c', 'd'].map((excerpt) => ({ excerpt }));
  assert.deepEqual(sampleExcerpts(items), ['a', 'b', 'c']);
});
