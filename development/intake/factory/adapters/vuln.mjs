#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { advisoriesFromAudit } from '../../exporters/export-npm-audit.mjs';
import { adapterConfig } from './lib/config.mjs';
import { forgeGet, forgeTarget, forgeUrl } from './lib/forge.mjs';
import { optionalToken, writeLines } from './lib/io.mjs';

export async function collectAdvisories(job) {
  const fromAudit = advisoriesFromNpmAuditJson(job.auditText ?? runNpmAudit());
  if (fromAudit.length) return fromAudit;
  if (!job.token) return [];
  const alerts = await forgeGet({
    url: forgeUrl(job.target, ALERTS_PATH),
    token: job.token,
    fetchImpl: job.fetchImpl,
  });
  return advisoriesFromAlerts(alerts);
}

export function advisoriesFromNpmAuditJson(text, occurredAt = new Date().toISOString()) {
  try {
    return advisoriesFromAudit(JSON.parse(text || '{}'), occurredAt);
  } catch {
    return [];
  }
}

export function advisoriesFromAlerts(alerts, occurredAt = new Date().toISOString()) {
  return (Array.isArray(alerts) ? alerts : []).map((alert) => advisoryFromAlert(alert, occurredAt)).filter(Boolean);
}

function advisoryFromAlert(alert, occurredAt) {
  const pkg = packageNameOf(alert);
  const id = String(alert?.security_advisory?.ghsa_id || alert?.number || '');
  if (!pkg || !id) return null;
  const title = String(alert?.security_advisory?.summary || severityOf(alert) || 'advisory');
  return { id, package: pkg, advisory: title, occurred_at: occurredAt };
}

function packageNameOf(alert) {
  return packageFrom(alert?.dependency) || packageFrom(alert?.security_vulnerability);
}

function packageFrom(node) {
  const name = node?.package?.name;
  return name ? String(name) : '';
}

function severityOf(alert) {
  return alert?.security_vulnerability?.severity || '';
}

function runNpmAudit() {
  const got = spawnSync('npm', ['audit', '--json', '--package-lock-only'], {
    encoding: 'utf8',
    maxBuffer: AUDIT_MAX_BYTES,
  });
  return got.stdout || '{}';
}

function vulnJob(spec, env) {
  if (spec.provider !== FORGE) throw new Error('unsupported vuln provider');
  return { token: optionalToken('FORGE_TOKEN', env), target: forgeTarget(spec) };
}

async function main() {
  const spec = adapterConfig({ name: 'vuln' });
  writeLines(await collectAdvisories(vulnJob(spec, process.env)));
}

const FORGE = 'github';
const ALERTS_PATH = '/dependabot/alerts?state=open&per_page=100';
const AUDIT_MAX_BYTES = 16 * 1024 * 1024;
const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
