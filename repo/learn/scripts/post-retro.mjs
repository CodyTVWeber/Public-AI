#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { parseFileArgs } from '../../../shared/parse-file-args.mjs';
import { parseJson } from '../../../shared/parse-json.mjs';
import { readFileOrStdin } from '../../../shared/read-file-or-stdin.mjs';
import { RETRO_LABEL, RETRO_TITLE, upsertRetroIssue } from './lib/retro-issue.mjs';

const HELP = `Usage: post-retro.mjs [FILE]
Reads lookback JSON (stdin or FILE) and upserts the rolling retro issue.
Uses gh. Exit: 0 ok, 1 post failed, 2 usage, 3 bad input`;
const BODY = '--body';

function main() {
  const opts = parseFileArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const payload = parseJson(readFileOrStdin(opts));
  const report = payload?.report || payload;
  if (!report?.title || !Array.isArray(report.findings)) process.exit(3);
  const result = upsertRetroIssue({ api: ghApi(), report });
  if (!result.number) process.exit(1);
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

function ghApi() {
  return {
    listOpen: listOpenIssues,
    create: createIssue,
    edit: editIssue,
    comment: commentIssue,
  };
}

function listOpenIssues() {
  const byLabel = parseIssues(runGh(['issue', 'list', '--label', RETRO_LABEL, '--state', 'open', '--json', 'number,title,body,labels']).stdout);
  if (byLabel.length) return byLabel;
  return parseIssues(runGh(['issue', 'list', '--state', 'open', '--search', `in:title "${RETRO_TITLE}"`, '--json', 'number,title,body,labels']).stdout);
}

function createIssue(job) {
  const args = ['issue', 'create', '--title', job.title, BODY, job.body];
  for (const label of job.labels || []) args.push('--label', label);
  return { number: issueNumber(runGh(args).stdout), title: job.title, body: job.body, labels: job.labels };
}

function editIssue(job) {
  runGh(['issue', 'edit', String(job.number), BODY, job.body]);
  return { number: job.number, body: job.body };
}

function commentIssue(job) {
  runGh(['issue', 'comment', String(job.number), BODY, job.body]);
  return { number: job.number, body: job.body };
}

function issueNumber(stdout) {
  return Number((String(stdout).match(/\/issues\/(\d+)/) || [])[1] || 0);
}

function parseIssues(stdout) {
  try {
    return JSON.parse(stdout || '[]').map(normalizeIssue);
  } catch {
    return [];
  }
}

function normalizeIssue(row) {
  const labels = (row.labels || []).map((label) => (typeof label === 'string' ? label : label.name));
  return { number: row.number, title: row.title, body: row.body || '', labels, state: 'open' };
}

function runGh(args) {
  const ran = spawnSync('gh', args, { encoding: 'utf8' });
  return { status: ran.status == null ? 1 : ran.status, stdout: ran.stdout || '', stderr: ran.stderr || '' };
}

main();
