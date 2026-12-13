import { test } from "node:test";
import assert from "node:assert/strict";
import { FULL_CSS } from "../lib/web/style.mjs";

test("rfp target highlight outlines the whole block, not the empty anchor span", () => {
  assert.match(FULL_CSS, /\.req-anchor:target\{outline:none\}/);
  assert.match(FULL_CSS, /:is\(p,li,h2,h3\):has\(> \.req-anchor:target\)\{outline:3px solid/);
  assert.match(FULL_CSS, /\.req-anchor\{scroll-margin-top:/);
});
