import { luhnOk } from "./scrub_luhn.mjs";

const DIGIT_WORDS = {
  zero: "0",
  oh: "0",
  o: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
};
const WORD = Object.keys(DIGIT_WORDS).join("|");
const SPOKEN_RUN_RE = new RegExp(
  `\\b(?:(?:double|triple)\\s+)?(?:${WORD})(?:\\s+(?:(?:double|triple)\\s+)?(?:${WORD})){3,}\\b`,
  "gi",
);
const CARD_MIN = 13;
const CARD_MAX = 19;
const SSN_LEN = 9;
const PIN_MIN = 4;
const PIN_MAX = 8;
const NUMBER_MIN = 6;
const MONEY_AFTER = 16;

export function scrubSpokenDigits(text) {
  return text.replace(SPOKEN_RUN_RE, (match, offset) =>
    tagSpoken({ text, match, offset }),
  );
}

function tagSpoken({ text, match, offset }) {
  if (moneyAfter({ text, offset, length: match.length })) return match;
  if (/\b(dollars?|usd|cents?)\b/i.test(match)) return match;
  const digits = spokenToDigits(match);
  if (digits.length >= CARD_MIN && digits.length <= CARD_MAX && luhnOk(digits)) {
    return "[REDACTED-CARD]";
  }
  if (digits.length === SSN_LEN) return "[REDACTED-SSN]";
  if (digits.length >= PIN_MIN && digits.length <= PIN_MAX) return "[REDACTED-PIN]";
  if (digits.length >= NUMBER_MIN) return "[REDACTED-NUMBER]";
  return match;
}

function moneyAfter({ text, offset, length }) {
  const after = text.slice(offset + length, offset + length + MONEY_AFTER).toLowerCase();
  return /^\s*\b(dollars?|usd|cents?)\b/.test(after);
}

function spokenToDigits(phrase) {
  const parts = phrase.toLowerCase().trim().split(/\s+/);
  const digits = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (part === "double" || part === "triple") {
      i = pushRepeated({ digits, parts, index: i });
      continue;
    }
    const digit = DIGIT_WORDS[part];
    if (digit) digits.push(digit);
  }
  return digits.join("");
}

function pushRepeated({ digits, parts, index }) {
  const part = parts[index];
  const digit = DIGIT_WORDS[parts[index + 1]];
  if (!digit) return index;
  const times = part === "double" ? 2 : 3;
  for (let n = 0; n < times; n += 1) digits.push(digit);
  return index + 1;
}
