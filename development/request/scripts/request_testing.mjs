const UI = /\b(screens?|pages?|modal|dialog|components?|layout|figma|button|css|ui|ux|responsive|gallery|form)\b/i;
const API = /\b(api|endpoints?|graphql|webhook)\b/i;
const AUTH = /\b(auth|login|tokens?|permissions?|sessions?|sign-in|signin)\b/i;
const DATA = /\b(databases?|migrations?|schemas?|persist|sql)\b/i;
const UNIT = /\b(invariants?|boundar(?:y|ies)|validat\w*|calculat\w*|logic|transforms?|parse)\b/i;
const SECURITY = /\b(security|privacy|secrets?|pii|permissions?|auth)\b/i;
const PERF = /\b(performance|load|latency|scale|throughput)\b/i;
const DEVICE = /\b(browsers?|devices?|mobile|responsive)\b/i;
const OPS = /\b(rollback|deploys?|migrations?|feature flag|ops)\b/i;
const CRITERION_CAP = 2;
const CHILD = 1;
const NEST = 2;
const LEAF = 3;

export function uiLines(text, taskLine) {
  if (!hit(UI, text)) return [];
  const screen = taskLine || 'the screen named in the source';
  return ['## UI', '', '- Screens', `  - ${screen}`, '- States', '  - empty, loading, error, success', ''];
}

export function strategyLines(text, criteria) {
  return [
    ...group('Deployed / External-Facing', deployed(text, criteria)),
    ...group('Unit Testing', unit(text)),
    ...group('Manual & Other', manual(text)),
  ];
}

function group(label, lines) {
  return lines.length ? [`- ${label}`, ...lines] : [];
}

function deployed(text, criteria) {
  return [...uiBranch(text, criteria), ...apiBranch(text, criteria), ...dataBranch(text)];
}

function unit(text) {
  if (!hit(UNIT, text)) return [];
  return [
    item(CHILD, 'Domain invariants and boundaries'),
    item(NEST, 'code does not exist yet; name the rule and the boundary values, not a file or function'),
  ];
}

function manual(text) {
  const lines = [];
  if (hit(UI, text)) lines.push(...childPair('Exploratory UX', 'walk the screens off the written flows'));
  if (hit(SECURITY, text)) lines.push(...childPair('Security & privacy', 'auth, secrets, and private data stay unexposed'));
  if (hit(PERF, text)) lines.push(...childPair('Performance & load', 'the named budget under the expected load'));
  if (hit(DEVICE, text)) lines.push(...childPair('Cross-browser or device', 'the named browsers or devices'));
  if (hit(OPS, text)) lines.push(...childPair('Rollback & ops', 'the change reverses without a second product change'));
  return lines;
}

function childPair(label, detail) {
  return [item(CHILD, label), item(NEST, detail)];
}

function uiBranch(text, criteria) {
  if (!hit(UI, text)) return [];
  const fact = clip(criteria);
  return [
    item(CHILD, 'UI'),
    ...pair('Flows', fact),
    ...pair('Visual / UI-grader', 'layout and states against the named design source'),
    ...pair('Accessibility', 'keyboard, contrast, and names on those screens'),
    ...pair('Responsive & dark mode', 'narrow and wide, both color schemes'),
  ];
}

function apiBranch(text, criteria) {
  if (!hit(API, text)) return [];
  const lines = [item(CHILD, 'API'), ...pair('Contract', clip(criteria))];
  if (hit(AUTH, text)) lines.push(...pair('Auth', 'allowed and denied callers'));
  lines.push(...pair('Error states', 'rejected and failed calls return the documented error'));
  return lines;
}

function dataBranch(text) {
  if (!hit(DATA, text)) return [];
  return [
    item(CHILD, 'Data / Persistence'),
    ...pair('DB migrations', 'schema change applies and reverses on a throwaway database'),
    ...pair('Outcome tests', 'the stored result matches the acceptance criteria'),
  ];
}

function pair(label, detail) {
  return [item(NEST, label), item(LEAF, detail)];
}

function clip(criteria) {
  const picked = criteria.map((c) => c.replace(/\.$/, '')).filter(Boolean).slice(0, CRITERION_CAP);
  return picked.join('; ') || 'the acceptance criteria';
}

function item(depth, label) {
  return `${'  '.repeat(depth)}- ${label}`;
}

function hit(re, text) {
  return re.test(text);
}
