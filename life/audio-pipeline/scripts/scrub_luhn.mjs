const CARD_CANDIDATE_RE = /(?<!\$)\b(?:\d[ -]*?){13,19}\b/g;
const CARD_MIN = 13;
const CARD_MAX = 19;
const LUHN_DOUBLE_CAP = 9;
const LUHN_MOD = 10;
const MONEY_BEFORE = 12;
const MONEY_AFTER = 16;

export function scrubCards(text) {
  return text.replace(CARD_CANDIDATE_RE, (match, offset) =>
    redactCard({ text, match, offset }),
  );
}

function redactCard({ text, match, offset }) {
  if (moneyNearby({ text, offset, length: match.length })) return match;
  const digits = match.replace(/\D/g, "");
  if (digits.length < CARD_MIN || digits.length > CARD_MAX) return match;
  return luhnOk(digits) ? "[REDACTED-CARD]" : match;
}

function moneyNearby({ text, offset, length }) {
  const before = text.slice(Math.max(0, offset - MONEY_BEFORE), offset).toLowerCase();
  const after = text.slice(offset + length, offset + length + MONEY_AFTER).toLowerCase();
  return /\$\s*$/.test(before) || /\b(dollars?|usd|cents?)\b/.test(after);
}

export function luhnOk(digits) {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (double) {
      n *= 2;
      if (n > LUHN_DOUBLE_CAP) n -= LUHN_DOUBLE_CAP;
    }
    sum += n;
    double = !double;
  }
  return sum % LUHN_MOD === 0;
}
