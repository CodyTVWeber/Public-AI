import { classifySafety, shipMode } from './safety.mjs';
import { sampleExcerpts } from './sanitize.mjs';

const ISO_DATE_LEN = 10;

export const RETRO_TITLE = 'Retro findings (rolling)';

export const DESTINATIONS = {
  local: 'Install in the consuming repo or user setup (AGENTS.md, .ai/rules)',
  public_ai: 'Contribute to Public-AI as an issue (complex) or a PR (safe; draft if complex)',
};

export function buildReport(lookback, opts) {
  const range = opts.range;
  const items = lookback.clusters
    .filter((cluster) => cluster.proposal)
    .map((cluster) => findingOf(cluster, lookback.opportunities));
  return {
    title: RETRO_TITLE,
    window: range.spec,
    window_label: `${day(range.start)} to ${day(range.end)}`,
    cadence: opts.cadence,
    ship: shipMode(items),
    destinations: DESTINATIONS,
    findings: items,
  };
}

export function reportMarkdown(report) {
  const lines = [
    `# ${report.title}`,
    '',
    `Cadence: ${report.cadence}. Window: ${report.window_label || report.window}. Ship: ${report.ship}.`,
    '',
    `Local: ${report.destinations.local}`,
    `Public-AI: ${report.destinations.public_ai}`,
    '',
  ];
  for (const row of report.findings) lines.push(...section(row));
  if (!report.findings.length) lines.push('No recurring patterns in this window.');
  return `${lines.join('\n')}\n`;
}

function findingOf(cluster, opportunities) {
  const safety = classifySafety(cluster);
  const members = opportunities.filter((row) => cluster.ids.includes(row.id));
  return {
    fingerprint: cluster.fingerprint,
    count: cluster.count,
    kinds: cluster.kinds,
    sources: cluster.sources,
    excerpts: sampleExcerpts(members),
    proposal: cluster.proposal.hint,
    safety: safety.safety,
    reason: safety.reason,
    destinations: DESTINATIONS,
  };
}

function section(row) {
  return [
    `## Pattern: ${row.fingerprint}`,
    '',
    `| Field | Value |`,
    `| --- | --- |`,
    `| count | ${row.count} |`,
    `| kinds | ${row.kinds.join(', ')} |`,
    `| sources | ${row.sources.join(', ')} |`,
    `| safety | ${row.safety} (${row.reason}) |`,
    `| proposed change | ${row.proposal} |`,
    `| local | ${row.destinations.local} |`,
    `| Public-AI | ${row.destinations.public_ai} |`,
    '',
    'Excerpts:',
    ...row.excerpts.map((excerpt) => `- ${excerpt}`),
    '',
  ];
}

function day(iso) {
  return String(iso).slice(0, ISO_DATE_LEN);
}
