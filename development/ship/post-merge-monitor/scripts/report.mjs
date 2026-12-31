export function stageSummaryMarkdown(stages) {
  const rows = (Array.isArray(stages) ? stages : [])
    .map((stage) => {
      const status = stage.ok ? "pass" : "fail";
      const seconds = formatSeconds(stage.durationMs);
      return `| ${stage.name} | ${status} | ${seconds} | ${escapeCell(stage.detail || "")} |`;
    })
    .join("\n");
  return [
    "## Post-merge monitor",
    "",
    "| Stage | Result | Duration | Detail |",
    "| --- | --- | --- | --- |",
    rows || "| (none) | — | — | — |",
    "",
  ].join("\n");
}

export function prCommentBody(input) {
  const ping = input.pingLogin ? `@${input.pingLogin} ` : "";
  const header = input.ok
    ? `### Post-merge monitor: pass`
    : `### Post-merge monitor: fail\n\n${ping}production monitor failed after merge \`${input.sha}\`.`;
  const signalLine = input.signal
    ? `\nSignal: \`${input.signal}\` appended to \`.ai/intake/signals.jsonl\`.`
    : "";
  const revertLine = input.revertUrl
    ? `\nOpened revert PR: ${input.revertUrl} (label \`monitor-revert\`; will not auto-merge).`
    : "";
  return `${header}\n\n${stageSummaryMarkdown(input.stages)}${signalLine}${revertLine}\n`;
}

function formatSeconds(durationMs) {
  if (durationMs == null || Number.isNaN(Number(durationMs))) return "—";
  return `${(Number(durationMs) / 1000).toFixed(1)}s`;
}

function escapeCell(text) {
  return String(text).replace(/\|/g, "\\|").replace(/\n/g, " ");
}
