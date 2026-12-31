import { bearer, getJson } from './http.mjs';
import { requireText } from './config.mjs';

export function forgeTarget(spec) {
  const forge = spec.forge && typeof spec.forge === 'object' ? spec.forge : spec;
  return {
    apiBase: trimSlash(requireText(forge, 'api_base')),
    owner: requireText(forge, 'owner'),
    repo: requireText(forge, 'repo'),
  };
}

export function forgeUrl(target, path) {
  return `${target.apiBase}/repos/${target.owner}/${target.repo}${path}`;
}

export async function forgeGet(job) {
  return getJson({ url: job.url, headers: forgeHeaders(job.token), fetchImpl: job.fetchImpl });
}

function forgeHeaders(token) {
  return { ...bearer(token), Accept: FORGE_ACCEPT, 'X-GitHub-Api-Version': FORGE_API_VERSION };
}

function trimSlash(value) {
  return value.replace(/\/+$/, '');
}

const FORGE_ACCEPT = 'application/vnd.github+json';
const FORGE_API_VERSION = '2022-11-28';
