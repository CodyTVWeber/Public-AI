import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { THEME_FILE, loadTheme, themeLink } from "../lib/web/theme.mjs";
import { FULL_CSS, siteCss } from "../lib/web/style.mjs";

test("loadTheme inlines local url() assets and keeps remote ones", () => {
  const dir = mkdtempSync(join(tmpdir(), "theme-"));
  mkdirSync(join(dir, "fonts"));
  mkdirSync(join(dir, "css"));
  writeFileSync(join(dir, "fonts", "a.woff2"), "abc");
  writeFileSync(join(dir, "css", "skin.css"), '@font-face{src:url("../fonts/a.woff2")}b{background:url(https://x.test/i.png)}');
  const css = loadTheme(join(dir, "css", "skin.css"));
  assert.match(css, /url\("data:font\/woff2;base64,YWJj"\)/);
  assert.match(css, /url\(https:\/\/x\.test\/i\.png\)/);
  assert.equal(loadTheme(null), null);
});

test("themed site CSS drops the dark scheme; theme link is last-loaded markup", () => {
  assert.match(FULL_CSS, /prefers-color-scheme:dark/);
  assert.doesNotMatch(siteCss("x"), /prefers-color-scheme:dark/);
  assert.equal(siteCss(null), FULL_CSS);
  assert.equal(THEME_FILE, "theme.css");
  assert.equal(themeLink("../theme.css"), '<link rel="stylesheet" href="../theme.css">');
  assert.equal(themeLink(null), "");
});
