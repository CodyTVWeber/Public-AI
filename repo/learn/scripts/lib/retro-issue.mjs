import { RETRO_TITLE, reportMarkdown } from './findings.mjs';

export { RETRO_TITLE };
export const RETRO_LABEL = 'retro';

const PATTERN_RE = /^## Pattern:\s*(.+)$/gm;
const TRACKED_RE = /^## Tracked fingerprints\s*\n([\s\S]*?)(?=\n## |\n# |$)/m;

export function upsertRetroIssue({ api, report }) {
  const open = findRolling(api.listOpen());
  const tracked = trackedFingerprints(open?.body);
  const current = report.findings.map((row) => row.fingerprint);
  const newFingerprints = current.filter((fp) => !tracked.has(fp));
  for (const fp of current) tracked.add(fp);
  const body = withTracked(reportMarkdown(report), tracked);
  const delta = deltaComment(newFingerprints, report);
  const ship = { api, body, delta, newFingerprints };
  if (!open) return createRolling(ship);
  return updateRolling({ ...ship, number: open.number });
}

export function trackedFingerprints(body) {
  const found = new Set();
  for (const match of String(body || '').matchAll(PATTERN_RE)) found.add(match[1].trim());
  addTrackedBlock(found, body);
  return found;
}

function addTrackedBlock(found, body) {
  const block = String(body || '').match(TRACKED_RE);
  if (!block) return;
  for (const line of block[1].split('\n')) {
    const item = line.replace(/^-+\s*/, '').trim();
    if (item) found.add(item);
  }
}

function createRolling(ship) {
  const created = ship.api.create({ title: RETRO_TITLE, body: ship.body, labels: [RETRO_LABEL] });
  ship.api.comment({ number: created.number, body: ship.delta });
  return { action: 'create', number: created.number, newFingerprints: ship.newFingerprints };
}

function updateRolling(ship) {
  ship.api.edit({ number: ship.number, body: ship.body });
  ship.api.comment({ number: ship.number, body: ship.delta });
  return { action: 'update', number: ship.number, newFingerprints: ship.newFingerprints };
}

function findRolling(issues) {
  return issues.find((row) => row.title === RETRO_TITLE)
    || issues.find((row) => (row.labels || []).includes(RETRO_LABEL))
    || null;
}

function withTracked(markdown, tracked) {
  const base = markdown.replace(/\n## Tracked fingerprints[\s\S]*$/m, '\n').trimEnd();
  const lines = [...tracked].sort().map((fp) => `- ${fp}`);
  return `${base}\n\n## Tracked fingerprints\n${lines.join('\n')}\n`;
}

function deltaComment(newFingerprints, report) {
  const window = report.window_label || report.window || '';
  if (!newFingerprints.length) return `Delta: no new patterns. Window ${window}.`;
  return [
    `Delta: ${newFingerprints.length} new pattern(s). Window ${window}.`,
    '',
    ...newFingerprints.map((fp) => `- ${fp}`),
  ].join('\n');
}
