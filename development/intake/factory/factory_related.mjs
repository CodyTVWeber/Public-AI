export function updateRelatedLinks({ index, fingerprint, stackPaths }) {
  const row = index[fingerprint];
  for (const other of Object.values(index)) {
    if (other.fingerprint === fingerprint || !relate([row, other], stackPaths)) continue;
    row.related = withOne(row.related, other.fingerprint);
    other.related = withOne(other.related, fingerprint);
  }
}

export function relatedRows({ ledger, fingerprint, stackPaths }) {
  const row = ledger.index[fingerprint];
  const linked = [...(row.related || []), ...(ledger.summary[fingerprint]?.related || [])];
  const names = [...new Set([fingerprint, ...linked])];
  const history = names.flatMap((name) => historyOf({ ledger, name, row }));
  return history.map((other) => ({ ...other, rule: other.rule || relate([row, other], stackPaths) || 'linked' }));
}

export function relate([left, right], stackPaths) {
  if (left.signature && left.signature === right.signature) return 'signature';
  if (left.tracker_id && left.tracker_id === right.tracker_id) return 'tracker';
  const leftPaths = left.paths || [];
  const rightPaths = right.paths || [];
  if (leftPaths.some((path) => rightPaths.includes(path))) return 'path';
  const areas = areasOf(stackPaths);
  return areas.some((area) => leftPaths.some(area) && rightPaths.some(area)) ? 'area' : '';
}

function historyOf({ ledger, name, row }) {
  const self = name === row.fingerprint;
  const live = ledger.index[name];
  if (live && !self) return [live];
  const past = ledger.summary[name];
  return past ? [{ ...past, rule: self ? 'same-fingerprint' : 'linked' }] : [];
}

function withOne(list, value) {
  return [...new Set([...(list || []), value])];
}

function areasOf(stackPaths) {
  const dirs = stackPaths.migrationDirs.map((dir) => (path) => path.startsWith(`${dir}/`));
  const globs = [...stackPaths.edgeGlobs, ...stackPaths.supportPathGlobs].map(globMatcher);
  return [...dirs, ...globs];
}

function globMatcher(glob) {
  const escaped = glob.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`^${escaped.join('.*')}$`);
  return (path) => pattern.test(path);
}
