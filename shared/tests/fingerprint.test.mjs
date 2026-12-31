import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  ALNUM,
  SPACE,
  WORDS,
  contentFingerprint,
  hashParts,
  hashText,
  normalizeText,
  signalFingerprint,
} from "../fingerprint.mjs";

describe("hashParts", () => {
  test("joins parts with newlines then sha256", () => {
    const expect = createHash("sha256").update(["a", "b"].join("\n")).digest("hex");
    assert.equal(hashParts(["a", "b"]), expect);
    assert.equal(hashText(["a", "b"].join("\n")), expect);
  });
});

describe("normalizeText modes", () => {
  test("space keeps punctuation and collapses case and gaps", () => {
    assert.equal(normalizeText("  Save   Fails!  ", SPACE), "save fails!");
    assert.equal(normalizeText("Save fails!", SPACE), "save fails!");
  });

  test("alnum strips non ascii letters and digits", () => {
    assert.equal(normalizeText("  Book   ROOM!! ", ALNUM), "book room");
    assert.equal(normalizeText("call_vendor", ALNUM), "call vendor");
    assert.equal(normalizeText("Café", ALNUM), "caf");
  });

  test("words keeps unicode letters digits and underscore", () => {
    assert.equal(normalizeText("  Book   ROOM!! ", WORDS), "book room");
    assert.equal(normalizeText("call_vendor", WORDS), "call_vendor");
    assert.equal(normalizeText("Café", WORDS), "café");
  });
});

describe("signalFingerprint", () => {
  test("hashes source source_id and space-normalized title", () => {
    const expect = createHash("sha256")
      .update(["bug-form", "abc", "save fails!"].join("\n"))
      .digest("hex");
    assert.equal(
      signalFingerprint({ source: "bug-form", source_id: "abc", title: "Save fails!" }),
      expect,
    );
  });

  test("reads source_id from payload when present", () => {
    const expect = createHash("sha256")
      .update(["ci", "check-1", "lint"].join("\n"))
      .digest("hex");
    assert.equal(
      signalFingerprint({ source: "ci", title: "Lint", payload: { source_id: "check-1" } }),
      expect,
    );
  });
});

describe("contentFingerprint", () => {
  test("short correction stays readable after stopword drop", () => {
    assert.equal(contentFingerprint("No, use the other branch.", "correction"), "use other branch");
  });

  test("empty tokens fall back to kind", () => {
    assert.equal(contentFingerprint("!!!", "frustration"), "frustration");
  });

  test("long bodies hash to twenty four hex chars", () => {
    const body = `${"alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega again ".repeat(2)}`;
    const got = contentFingerprint(body, "correction");
    assert.match(got, /^[a-f0-9]{24}$/);
    assert.equal(got, "99087d0dcaaaf29deb120638");
  });

  test("same correction text shares one key", () => {
    const a = contentFingerprint("No, use the other branch.", "correction");
    const b = contentFingerprint("No, use the other branch.", "correction");
    assert.equal(a, b);
  });
});
