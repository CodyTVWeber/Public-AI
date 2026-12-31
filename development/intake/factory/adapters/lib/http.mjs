export async function getJson(job) {
  return requestJson({ ...job, method: 'GET' });
}

export async function postJson(job) {
  return requestJson({ ...job, method: 'POST' });
}

export function bearer(token) {
  return { Authorization: `Bearer ${token}` };
}

export function basic(token) {
  const encoded = Buffer.from(`${token}:`, 'utf8').toString('base64');
  return { Authorization: `Basic ${encoded}` };
}

async function requestJson(job) {
  const { url, method, headers = {}, body, fetchImpl = globalThis.fetch } = job;
  const response = await fetchImpl(url, requestInit({ method, headers, body }));
  if (!response.ok) throw httpError({ method, url, status: response.status });
  return response.json();
}

function requestInit({ method, headers, body }) {
  const init = {
    method,
    headers: { Accept: JSON_ACCEPT, ...headers },
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
  };
  if (method === 'POST') {
    init.headers['Content-Type'] = JSON_ACCEPT;
    init.body = JSON.stringify(body);
  }
  return init;
}

function httpError({ method, url, status }) {
  const error = new Error(`${method} ${url} failed: ${status}`);
  error.status = status;
  return error;
}

const HTTP_TIMEOUT_MS = 30000;
const JSON_ACCEPT = 'application/json';
