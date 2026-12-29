const SSN_RE = /\b\d{3}-\d{2}-\d{4}\b/g;
const PASSWORD_RE =
  /\b(?:password|passwd|passphrase)\s*(?:is|:|=)\s*(?:"[^"]+"|'[^']+'|\S+)/gi;
const PIN_RE = /\b(?:pin|passcode)\s*(?:is|:|=)\s*\d{4,8}\b/gi;
const COMBO_MAX_GAPS = 5;
const COMBO_LABELED_RE = new RegExp(
  String.raw`\b(?:combination|combo|lock\s*code)\s*(?:is|:|=)\s*[\d]+(?:\s*[-–]\s*[\d]+){1,${COMBO_MAX_GAPS}}\b`,
  "gi",
);
const COMBO_PATTERN_RE = /\b\d(?:\s*[-–]\s*\d){2,5}\b/g;
const BANK_MIN_DIGITS = 6;
const BANK_MAX_DIGITS = 17;
const BANK_RE = new RegExp(
  String.raw`\b(?:account|routing)\s*(?:number|#|no\.?)?\s*(?:is|:|=)?\s*\d{${BANK_MIN_DIGITS},${BANK_MAX_DIGITS}}\b`,
  "gi",
);

export function scrubSecrets(text) {
  return scrubBank(scrubCombos(scrubPins(scrubPasswords(scrubSsns(text)))));
}

function scrubSsns(text) {
  return text.replace(SSN_RE, "[REDACTED-SSN]");
}

function scrubPasswords(text) {
  return text.replace(PASSWORD_RE, "[REDACTED-PASSWORD]");
}

function scrubPins(text) {
  return text.replace(PIN_RE, "[REDACTED-PIN]");
}

function scrubCombos(text) {
  return text
    .replace(COMBO_LABELED_RE, "[REDACTED-COMBO]")
    .replace(COMBO_PATTERN_RE, "[REDACTED-COMBO]");
}

function scrubBank(text) {
  return text.replace(BANK_RE, "[REDACTED-BANK]");
}
