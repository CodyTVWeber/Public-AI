import { folderMetrics, sizeDelta, TOP_FOLDERS } from "./ai-health_sweep_folders.mjs";

export function sizeReport(root, opts = {}) {
  const metrics = folderMetrics(root, opts);
  return {
    depth: metrics.depth,
    thresholds: metrics.thresholds,
    totals: metrics.totals,
    folders: metrics.folders,
    scrutinize: metrics.scrutinize,
  };
}

export function sizeHeadline(current, prior) {
  const delta = sizeDelta(current, priorSize(prior));
  return `Net lines removed: ${delta.lines.removed}`;
}

export function sizeBodyParts(size, prior) {
  const current = size || { folders: [], scrutinize: [], totals: {} };
  const delta = sizeDelta(current, priorSize(prior));
  return [
    `## ${sizeHeadline(current, prior)}`,
    "",
    totalsTable(delta),
    "",
    "## Folders (top 15 by lines)",
    "",
    foldersTable(current.folders || []),
    "",
    "## Scrutinize",
    "",
    scrutinizeTable(current.scrutinize || []),
  ];
}

export function slimSize(size) {
  return {
    totals: size?.totals || {},
    folders: size?.folders || [],
    scrutinize: size?.scrutinize || [],
  };
}

export function foldersTable(folders) {
  const rows = (folders || []).slice(0, TOP_FOLDERS);
  const head = "| folder | files | source | test | ratio | doc words | largest | lines |";
  const sep = "| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |";
  const body = rows.map((row) =>
    `| ${row.folder} | ${row.files} | ${row.source_lines} | ${row.test_lines} | ${row.test_ratio} | ${row.doc_words} | ${row.largest_file || "-"} (${row.largest_lines}) | ${row.total_lines} |`);
  return [head, sep, ...body].join("\n");
}

export function scrutinizeTable(rows) {
  if (!rows?.length) return "_none_";
  const head = "| folder | reason | value | limit | largest |";
  const sep = "| --- | --- | ---: | ---: | --- |";
  const body = rows.map((row) =>
    `| ${row.folder} | ${row.reason} | ${row.value} | ${row.limit} | ${row.largest_file || "-"} |`);
  return [head, sep, ...body].join("\n");
}

export function totalsTable(delta) {
  const head = "| metric | prior | current | removed |";
  const sep = "| --- | ---: | ---: | ---: |";
  return [
    head,
    sep,
    `| lines | ${delta.lines.prior} | ${delta.lines.current} | ${delta.lines.removed} |`,
    `| source_lines | ${delta.source_lines.prior} | ${delta.source_lines.current} | ${delta.source_lines.removed} |`,
    `| words | ${delta.words.prior} | ${delta.words.current} | ${delta.words.removed} |`,
  ].join("\n");
}

function priorSize(prior) {
  if (prior?.size) return prior.size;
  if (prior?.totals) return { totals: prior.totals };
  return { totals: { lines: 0, words: 0, source_lines: 0 } };
}

export { sizeDelta };
