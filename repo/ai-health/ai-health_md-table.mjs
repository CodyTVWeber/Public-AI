export const NONE = "_none_";

export function mdTable(job) {
  const rows = job.rows || [];
  if (!rows.length) return job.empty ?? "";
  const right = new Set(job.right || []);
  const head = `| ${job.headers.join(" | ")} |`;
  const sep = `| ${job.headers.map((name) => (right.has(name) ? "---:" : "---")).join(" | ")} |`;
  const body = rows.map((cols) => `| ${cols.join(" | ")} |`);
  return [head, sep, ...body].join("\n");
}
