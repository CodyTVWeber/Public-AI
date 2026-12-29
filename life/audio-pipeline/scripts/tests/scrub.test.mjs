import assert from "node:assert/strict";
import { test } from "node:test";
import { scrubText } from "../scrub_text.mjs";

const FAKE_CARD = "4111111111111111";
const FAKE_CARD_SPACED = "4111 1111 1111 1111";
const FAKE_SSN = "123-45-6789";
const SPOKEN_CARD =
  "four one one one double one double one one one one one one one one one";

test("luhn card digits become REDACTED-CARD", () => {
  assert.equal(scrubText(`card ${FAKE_CARD}`), "card [REDACTED-CARD]");
  assert.equal(scrubText(`card ${FAKE_CARD_SPACED}`), "card [REDACTED-CARD]");
});

test("non-luhn long digit run stays", () => {
  assert.equal(scrubText("card 4111111111111112"), "card 4111111111111112");
});

test("spoken and split digit runs redact", () => {
  assert.equal(scrubText(`card ${SPOKEN_CARD}`), "card [REDACTED-CARD]");
  assert.equal(scrubText("pin is one two three four"), "pin is [REDACTED-PIN]");
});

test("passwords pins ssns combos and bank numbers redact", () => {
  assert.equal(scrubText("password is hunter2"), "[REDACTED-PASSWORD]");
  assert.equal(scrubText("PIN is 4321"), "[REDACTED-PIN]");
  assert.equal(scrubText(`ssn ${FAKE_SSN}`), "ssn [REDACTED-SSN]");
  assert.equal(scrubText("combo 1-2-3-4"), "combo [REDACTED-COMBO]");
  assert.equal(
    scrubText("account number is 1234567890"),
    "[REDACTED-BANK]",
  );
});

test("money amounts are not redacted", () => {
  assert.equal(scrubText("paid $12.34 today"), "paid $12.34 today");
  assert.equal(scrubText("cost 12 dollars even"), "cost 12 dollars even");
  assert.equal(
    scrubText("total four five six seven dollars"),
    "total four five six seven dollars",
  );
});

test("line-start timestamps stay", () => {
  const line = "[0:01:23] hello there friend";
  assert.equal(scrubText(line), line);
  assert.equal(scrubText("[1:02] pin is 9999"), "[1:02] [REDACTED-PIN]");
});

test("already redacted tags stay and scrub is idempotent", () => {
  const once = scrubText(
    `card ${FAKE_CARD} and password is x and ssn ${FAKE_SSN}`,
  );
  assert.equal(once, "card [REDACTED-CARD] and [REDACTED-PASSWORD] and ssn [REDACTED-SSN]");
  assert.equal(scrubText(once), once);
  assert.equal(scrubText("[REDACTED-CARD] [REDACTED-PIN]"), "[REDACTED-CARD] [REDACTED-PIN]");
});
