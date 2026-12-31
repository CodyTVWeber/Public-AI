const TYPE_STRING = "string";
const BOT_LOGIN = /\[bot\]$/i;
const PATH_TOKEN = /\b([a-z0-9._-]+(?:\/[a-z0-9._-]+)+)\b/gi;

export function normalizeMany(rows, meta = {}) {
  const issues = [];
  const malformed = [];
  const skipped = [];
  for (const raw of rows || []) {
    routeRaw({ raw, meta, issues, malformed, skipped });
  }
  return { issues, malformed, skipped };
}

export function normalizeIssue(raw, meta = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const number = issueNumber(raw);
  const title = text(raw.title);
  if (!number || !title) return null;
  return buildIssue({ raw, meta, number, title });
}

export function areasOf(raw) {
  const textBlob = `${text(raw.title)}\n${text(raw.body)}`;
  const found = new Set();
  for (const match of textBlob.matchAll(PATH_TOKEN)) found.add(match[1].replace(/^\.\//, ""));
  return [...found].sort();
}

function routeRaw(bags) {
  const row = normalizeIssue(bags.raw, bags.meta);
  if (!row) {
    bags.malformed.push(bags.raw);
    return;
  }
  if (row.skip) {
    bags.skipped.push(row);
    return;
  }
  bags.issues.push(row);
}

function buildIssue(parts) {
  const kind = prKind(parts.raw);
  if (kind === "pr" && parts.meta.include_prs !== true) return { skip: "pr", number: parts.number };
  return issueFields({ ...parts, is_pr: kind === "pr" });
}

function prKind(raw) {
  if (raw.pull_request || raw.merge_request || raw.is_pr === true) return "pr";
  return "issue";
}

function issueFields(parts) {
  return {
    host: text(parts.meta.host) || "github",
    owner: text(parts.meta.owner),
    repo: text(parts.meta.repo),
    number: parts.number,
    title: parts.title,
    body: text(parts.raw.body),
    state: stateOf(parts.raw),
    labels: labelsOf(parts.raw),
    author_type: authorType(parts.raw),
    created_at: timeOf(parts.raw.created_at),
    updated_at: timeOf(parts.raw.updated_at) || timeOf(parts.raw.created_at),
    closed_at: timeOf(parts.raw.closed_at),
    url: text(parts.raw.html_url || parts.raw.web_url || parts.raw.url),
    is_pr: parts.is_pr,
    areas: areasOf(parts.raw),
  };
}

function issueNumber(raw) {
  const value = raw.number ?? raw.iid;
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return value;
  if (typeof value === TYPE_STRING && /^\d+$/.test(value)) return Number(value);
  return 0;
}

function stateOf(raw) {
  const state = text(raw.state).toLowerCase();
  if (state === "closed" || raw.closed_at) return "closed";
  return "open";
}

function labelsOf(raw) {
  if (!Array.isArray(raw.labels)) return [];
  return sortedLabels(raw.labels);
}

function sortedLabels(labels) {
  return labels.map(labelName).filter(Boolean).sort();
}

function labelName(item) {
  if (typeof item === TYPE_STRING) return item;
  return text(item && item.name);
}

function authorType(raw) {
  const user = raw.user || raw.author || {};
  if (user.type === "Bot" || user.bot === true) return "bot";
  const login = text(user.login || user.username);
  if (BOT_LOGIN.test(login)) return "bot";
  return "human";
}

function timeOf(value) {
  const textValue = text(value);
  if (!textValue) return "";
  const ms = Date.parse(textValue);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : "";
}

function text(value) {
  return typeof value === TYPE_STRING ? value.trim() : "";
}
