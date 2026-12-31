const FILES_PER_FOLDER = 25;
const SOURCE_LINES_PER_FOLDER = 1500;
const SINGLE_FILE_LINES = 300;
const DOC_WORDS = 1500;
const TEST_RATIO_MIN = 0.3;

export function flagFolders(rows, thresholds) {
  const limits = { ...defaultThresholds(), ...(thresholds || {}) };
  return rows.flatMap((row) => flagsFor(row, limits));
}

export function defaultThresholds() {
  return {
    files_per_folder: FILES_PER_FOLDER,
    source_lines_per_folder: SOURCE_LINES_PER_FOLDER,
    single_file_lines: SINGLE_FILE_LINES,
    doc_words: DOC_WORDS,
    test_ratio_min: TEST_RATIO_MIN,
  };
}

function flagsFor(row, limits) {
  return [
    ...maybeFlag({ row, reason: "files", value: row.files, limit: limits.files_per_folder, hit: row.files > limits.files_per_folder }),
    ...maybeFlag({ row, reason: "source_lines", value: row.source_lines, limit: limits.source_lines_per_folder, hit: row.source_lines > limits.source_lines_per_folder }),
    ...maybeFlag({ row, reason: "single_file", value: row.largest_lines, limit: limits.single_file_lines, hit: row.largest_lines > limits.single_file_lines }),
    ...maybeFlag({ row, reason: "doc_words", value: row.doc_words, limit: limits.doc_words, hit: row.doc_words > limits.doc_words }),
    ...maybeFlag({ row, reason: "test_ratio", value: row.test_ratio, limit: limits.test_ratio_min, hit: lowTestRatio(row, limits) }),
  ];
}

function lowTestRatio(row, limits) {
  return row.script_folder && row.source_lines > 0 && row.test_ratio < limits.test_ratio_min;
}

function maybeFlag(job) {
  if (!job.hit) return [];
  return [flagRow(job)];
}

function flagRow(job) {
  return {
    folder: job.row.folder,
    reason: job.reason,
    value: job.value,
    limit: job.limit,
    largest_file: job.row.largest_file,
  };
}
