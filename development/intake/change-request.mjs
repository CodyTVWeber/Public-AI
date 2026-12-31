import { append } from './signal.mjs';

export const YES = 'yes';
export const NO = 'no';
export const UNKNOWN = 'unknown';

export function emitChangeRequest(args) {
  const fields = args.fields || {};
  const options = args.options || {};
  const decision = isChangeRequest(textOf(fields, options));
  if (decision.verdict === NO) return skipped(decision);
  if (decision.verdict === UNKNOWN && options.ai !== true) {
    return { ...skipped(decision), needs_ai: true };
  }
  return store({ path: args.path, fields, decision, options });
}

export function isChangeRequest(text) {
  const body = normalize(text);
  if (!body) return decide(NO, 'empty');
  if (personalOnly(body)) return decide(NO, 'personal');
  if (codeAsk(body)) return decide(YES, 'code-or-ai-setup');
  return decide(UNKNOWN, 'no deterministic rule');
}

function store(args) {
  const tier = tierFor(args.decision, args.fields);
  const why = args.options.why_no_script || args.decision.reason;
  const stored = append(args.path, withAiWhy({ fields: args.fields, tier, why }));
  return { ...stored, emitted: stored.ok, decision: args.decision };
}

function tierFor(decision, fields) {
  if (decision.verdict === YES) return fields.tier || 'parse';
  return 'ai';
}

function withAiWhy(args) {
  const fields = { ...args.fields, tier: args.tier };
  if (args.tier !== 'ai') return fields;
  const payload = { ...(fields.payload || {}) };
  if (!payload.why_no_script) payload.why_no_script = args.why;
  return { ...fields, payload };
}

function skipped(decision) {
  return { ok: true, emitted: false, decision };
}

function textOf(fields, options) {
  if (isText(options.text)) return options.text;
  return [fields.title, fields.summary, fields.desired, fields.actual]
    .filter(isText)
    .join('\n');
}

function personalOnly(body) {
  return PERSONAL.test(body) && !SETUP.test(body);
}

function codeAsk(body) {
  return SETUP.test(body) && CHANGE.test(body);
}

function normalize(text) {
  if (!isText(text)) return '';
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

function decide(verdict, reason) {
  return { verdict, reason };
}

function isText(value) {
  return typeof value === 'string';
}

const SETUP =
  /\b(skill|skills|script|scripts|hook|hooks|agents\.md|skill\.md|pipeline|intake|repo|adapter|adapters|test|tests|schema|rule|rules)\b|\.mjs\b|\.ai\/|\b(shared|development|life|repo|writing|engineering)\/[\w./-]+/i;

const CHANGE =
  /\b(should|must|needs? to|please|add|fix|update|change|implement|improve|refactor|rename|delete|remove|support|handle|require|block)\b/i;

const PERSONAL =
  /\b(reply to|unflag|dentist|grocery|invoice|lunch invite|rsvp|appointment|calendar invite|pay the)\b/i;
