#!/usr/bin/env node
const cursor = process.argv.includes('--cursor')
  ? process.argv[process.argv.indexOf('--cursor') + 1]
  : process.env.INTAKE_CURSOR || '';
const row = {
  source: 'logs',
  source_id: 'demo-1',
  kind: 'bug',
  title: 'demo boom',
  greenfield: false,
  occurred_at: '2026-01-02T00:00:00Z',
  raw_ref: '',
  expected: '',
  actual: 'boom',
  desired: '',
  context: '',
};
if (cursor && !(row.occurred_at > cursor)) process.exit(0);
process.stdout.write(`${JSON.stringify(row)}\n`);
