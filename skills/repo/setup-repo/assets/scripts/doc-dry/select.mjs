export function selectFocused(violations, changed) {
  return violations
    .filter((v) => changed.has(v.file) || changed.has(v.otherFile))
    .map((v) => orient(v, changed))
    .filter((v) => touchesChange(v, changed))
    .sort((x, y) => x.file.localeCompare(y.file) || x.line - y.line);
}

function orient(violation, changed) {
  const swap = violation.otherFile && !changed.has(violation.file) && changed.has(violation.otherFile);
  if (!swap) return violation;
  return {
    ...violation,
    file: violation.otherFile,
    line: violation.otherLine,
    endLine: violation.otherEndLine,
    otherFile: violation.file,
    otherLine: violation.line,
    otherEndLine: violation.endLine,
  };
}

function touchesChange(v, changed) {
  const mine = { file: v.file, from: v.line, to: v.endLine ?? v.line };
  const theirs = { file: v.otherFile, from: v.otherLine, to: v.otherEndLine ?? v.otherLine };
  return hits(changed, mine) || (Boolean(v.otherFile) && hits(changed, theirs));
}

function hits(changed, span) {
  if (!changed.has(span.file)) return false;
  const lines = changed.get(span.file);
  if (lines === null) return true;
  for (let n = span.from; n <= span.to; n++) if (lines.has(n)) return true;
  return false;
}
