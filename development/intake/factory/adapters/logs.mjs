#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { adapterConfig, requireText } from './lib/config.mjs';
import { bearer, getJson } from './lib/http.mjs';
import { optionalToken, writeLines } from './lib/io.mjs';
import { EDGE_ERROR_SQL, FUNCTION_WARN_SQL, POSTGRES_ERROR_SQL } from './lib/log_queries.mjs';
import { logRowsFromGroups } from './lib/log_rows.mjs';

export async function collectLogRows(job) {
  const groups = await loadGroups(job);
  return logRowsFromGroups(groups);
}

async function loadGroups(job) {
  const edge = await logsQuery({ ...job, sql: EDGE_ERROR_SQL });
  const functions = await logsQuery({ ...job, sql: FUNCTION_WARN_SQL });
  const postgres = await logsQuery({ ...job, sql: POSTGRES_ERROR_SQL });
  const app = await fetchAppLogRows(job);
  return { app, functions, edge, postgres };
}

async function logsQuery(job) {
  const url = new URL(`${job.apiBase}/projects/${job.project}/analytics/endpoints/logs`);
  url.searchParams.set('iso_timestamp_start', job.window.start);
  url.searchParams.set('iso_timestamp_end', job.window.end);
  url.searchParams.set('sql', job.sql);
  const body = await getJson({ url, headers: bearer(job.token), fetchImpl: job.fetchImpl });
  if (body.error) throw new Error(`logs query failed: ${String(body.error).slice(0, ERROR_MAX)}`);
  return body.result ?? [];
}

async function fetchAppLogRows(job) {
  try {
    const serviceKey = await readServiceRoleKey(job);
    return await readPublicLogs({ ...job, serviceKey });
  } catch (error) {
    if (isAuthFailure(error)) return [];
    throw error;
  }
}

async function readServiceRoleKey(job) {
  const keys = await getJson({
    url: `${job.apiBase}/projects/${job.project}/api-keys`,
    headers: bearer(job.token),
    fetchImpl: job.fetchImpl,
  });
  return serviceRoleFromKeys(keys);
}

function serviceRoleFromKeys(keys) {
  const list = Array.isArray(keys) ? keys : [];
  const legacy = list.find((row) => row?.name === 'service_role' && text(row.api_key));
  if (legacy) return String(legacy.api_key);
  const secret = list.find((row) => row?.type === 'secret' && text(row.api_key) && ROLE_NAMES.includes(row.name));
  if (secret) return String(secret.api_key);
  throw new Error('service role key not found');
}

async function readPublicLogs(job) {
  const body = await getJson({
    url: publicLogsUrl(job),
    headers: { apikey: job.serviceKey, ...bearer(job.serviceKey) },
    fetchImpl: job.fetchImpl,
  });
  return Array.isArray(body) ? body : [];
}

function publicLogsUrl(job) {
  const url = new URL(`${job.restBase}/logs`);
  url.searchParams.set('select', 'level,message,created_at');
  url.searchParams.set('level', 'in.(warn,error)');
  url.searchParams.set('created_at', `gte.${job.window.start}`);
  url.searchParams.append('created_at', `lt.${job.window.end}`);
  url.searchParams.set('order', 'created_at.desc');
  url.searchParams.set('limit', String(APP_LOG_LIMIT));
  return url;
}

function logsJob(spec, env) {
  if (spec.provider !== PROJECT) throw new Error('unsupported logs provider');
  return {
    token: logToken(env),
    apiBase: trimSlash(requireText(spec, 'api_base')),
    restBase: trimSlash(requireText(spec, 'rest_base')),
    project: requireText(spec, 'project'),
    window: windowOf(spec, env),
  };
}

function logToken(env) {
  return optionalToken('LOG_TOKEN', env) || optionalToken('HEALTH_TOKEN', env) || missingLogToken();
}

function missingLogToken() {
  throw new Error('LOG_TOKEN is required');
}

function windowOf(spec, env) {
  const end = new Date();
  const since = Date.parse(env.FACTORY_SINCE || '');
  if (!Number.isNaN(since)) return { start: new Date(since).toISOString(), end: end.toISOString() };
  const hours = Number(spec.hours || DEFAULT_HOURS);
  const start = new Date(end.getTime() - hours * MS_PER_HOUR);
  return { start: start.toISOString(), end: end.toISOString() };
}

function isAuthFailure(error) {
  return AUTH_STATUSES.includes(Number(error?.status) || 0);
}

function trimSlash(value) {
  return value.replace(/\/+$/, '');
}

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

async function main() {
  const spec = adapterConfig({ name: 'logs' });
  writeLines(await collectLogRows(logsJob(spec, process.env)));
}

const PROJECT = 'project';
const DEFAULT_HOURS = 24;
const MS_PER_HOUR = 3600000;
const APP_LOG_LIMIT = 200;
const ERROR_MAX = 180;
const AUTH_STATUSES = [401, 403];
const ROLE_NAMES = ['service_role', 'default'];
const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
