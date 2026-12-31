import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { advisoriesFromAlerts, advisoriesFromNpmAuditJson, collectAdvisories } from '../adapters/vuln.mjs';

describe('vuln adapter', () => {
  it('maps npm audit JSON into advisory rows', () => {
    const rows = advisoriesFromNpmAuditJson(
      JSON.stringify({
        vulnerabilities: {
          leftpad: { severity: 'high', via: [{ url: 'https://example/adv', title: 'Prototype pollution', severity: 'high' }] },
        },
      }),
      '2026-12-31T00:00:00.000Z',
    );
    assert.deepEqual(rows, [
      { id: 'https://example/adv', package: 'leftpad', advisory: 'Prototype pollution', occurred_at: '2026-12-31T00:00:00.000Z' },
    ]);
  });

  it('maps forge alerts into advisory rows', () => {
    assert.deepEqual(
      advisoriesFromAlerts(
        [
          {
            number: 9,
            dependency: { package: { name: 'lodash' } },
            security_advisory: { ghsa_id: 'GHSA-x', summary: 'ReDoS' },
            security_vulnerability: { severity: 'high' },
          },
        ],
        '2026-12-31T00:00:00.000Z',
      ),
      [{ id: 'GHSA-x', package: 'lodash', advisory: 'ReDoS', occurred_at: '2026-12-31T00:00:00.000Z' }],
    );
  });

  it('falls back to a forge alerts GET when audit is empty', async () => {
    const urls = [];
    const fetchImpl = async (input, init) => {
      urls.push(String(input));
      assert.equal(init.method, 'GET');
      return {
        ok: true,
        status: 200,
        json: async () => [
          { number: 1, dependency: { package: { name: 'qs' } }, security_advisory: { ghsa_id: 'GHSA-q', summary: 'DoS' } },
        ],
      };
    };
    const rows = await collectAdvisories({
      token: 'forge',
      auditText: '{}',
      target: { apiBase: 'https://forge.example', owner: 'example-owner', repo: 'example-repo' },
      fetchImpl,
    });
    assert.match(urls[0], /\/repos\/example-owner\/example-repo\/dependabot\/alerts/);
    assert.equal(rows[0].id, 'GHSA-q');
    assert.equal(rows[0].package, 'qs');
  });
});
