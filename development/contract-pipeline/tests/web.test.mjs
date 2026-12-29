import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkSite } from "../lib/web/check.mjs";
import { LOOPBACK_HOST, createStaticServer } from "../scripts/serve.mjs";
import { EXAMPLES, SYNTHETIC_RFP, dissected, readJson, run, tempDir, writeJson } from "./support.mjs";

const SOFT_ID = "RFP-S02.2-002";
const DOCS = `A=${join(EXAMPLES, "docs", "a.md")},B=${join(EXAMPLES, "docs", "b.md")}`;
const read = (dir, path) => readFileSync(join(dir, path), "utf8");

const sharedSites = new Map();
function readSite(score = 6) {
  const key = JSON.stringify([score]);
  if (!sharedSites.has(key)) sharedSites.set(key, buildSite(score));
  return sharedSites.get(key);
}

function buildSite(score, extra = [], docs = DOCS) {
  const { requirementsPath, doc } = dissected();
  const xref = readJson(join(EXAMPLES, "xref.json"));
  const soft = doc.requirements.find((r) => r.id === SOFT_ID);
  xref.entries.push({ rfp_id: SOFT_ID, rfp_hash: soft.hash, acceptance: { criterion: "soft", evidence: null }, waiver: null, links: [{ doc: "A", address: "§2", commentary: "Optional phases priced separately.", status: "partial" }], score });
  const dir = tempDir();
  const xrefPath = join(dir, "xref.json");
  writeJson(xrefPath, xref);
  const out = join(dir, "site");
  const result = run("web", "--requirements", requirementsPath, "--xref", xrefPath, "--docs", docs, "--addresses", join(EXAMPLES, "addresses.json"), "--rfp", SYNTHETIC_RFP, "--out", out, ...extra);
  return { out, result, doc };
}

const tokens = (text) => text.split(/\s+/).filter(Boolean);
const legal = (html) => html.slice(html.indexOf('<div class="legal'), html.indexOf("</main>")).replace(/<script>[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replaceAll("&amp;", "&").replaceAll("&#x27;", "'").replaceAll("&quot;", '"');

function inOrder(source, page) {
  let at = 0;
  return source.every((t) => (at = page.indexOf(t, at) + 1) > 0);
}

test("web builds one continuous page per document plus xref and matrix pages", () => {
  const { out, result, doc } = readSite();
  assert.equal(result.code, 0, result.stderr + result.stdout);
  for (const path of ["index.html", "matrix.html", "rfp.html", "style.css", "contracts/a.html", "contracts/b.html"]) assert.ok(existsSync(join(out, path)), path);
  assert.equal(readdirSync(join(out, "xref")).length, doc.requirements.length);
  assert.deepEqual(readdirSync(join(out, "contracts")).sort(), ["a.html", "b.html"]);
  assert.equal(existsSync(join(out, "rfp")), false);
  const rfp = read(out, "rfp.html");
  for (const section of new Set(doc.requirements.map((r) => r.section.toLowerCase()))) assert.ok(rfp.includes(`id="sec-${section}"`), section);
  for (const r of doc.requirements) assert.ok(rfp.includes(`id="${r.id}"`), r.id);
  const a = read(out, "contracts/a.html");
  for (const anchor of ["s1", "s2", "s2-1", "s3", "s4"]) assert.ok(a.includes(`id="${anchor}"`), anchor);
  const index = read(out, "index.html");
  for (const href of ["rfp.html", "contracts/a.html", "contracts/b.html", "matrix.html"]) assert.ok(index.includes(`href="${href}"`), href);
  assert.doesNotMatch(index, /PASS|class="stat"|Hard requirements|Soft requirements|verdict/);
  assert.match(index, /class="quiet-link"/);
  assert.match(read(out, "matrix.html"), /PASS/);
  assert.doesNotMatch(index, /https?:\/\//);
});

test("document pages hold the full verbatim text", () => {
  const { out } = readSite();
  const rfpSource = tokens(readFileSync(SYNTHETIC_RFP, "utf8")).filter((t) => t !== "•");
  assert.ok(inOrder(rfpSource, tokens(legal(read(out, "rfp.html")))));
  const docSource = tokens(readFileSync(join(EXAMPLES, "docs", "a.md"), "utf8").replace(/^#+ \S+ ?/gm, "").replaceAll("```", "")).filter((t) => t !== "-");
  assert.ok(inOrder(docSource.slice(3), tokens(legal(read(out, "contracts/a.html")))));
  const a = read(out, "contracts/a.html");
  assert.match(a, /<pre class="tbl">Status     Meaning\nPlanned    Not yet built<\/pre>/);
  assert.match(a, /<ul><li>first bullet<\/li>\n<li>second bullet<\/li><\/ul>/);
});

test("document pages carry no metadata; it lives in xref, matrix and index", () => {
  const { out } = readSite();
  for (const path of ["rfp.html", "contracts/a.html", "contracts/b.html"]) {
    const html = legal(read(out, path));
    assert.doesNotMatch(html, /HARD|MAY ·|score|Fulfills|requirement[s]? |waiver|linked/i, path);
    assert.doesNotMatch(read(out, path), /class="(badge|comment|state|ls )/);
  }
  const uncited = read(out, "contracts/a.html").match(/<section class="clause" id="s2-1">[\s\S]*?<\/section>/)[0];
  assert.doesNotMatch(uncited, /xr-refs/);
  assert.match(read(out, `xref/${SOFT_ID}.html`), /Soft requirement 6\/10/);
  assert.match(read(out, `xref/${SOFT_ID}.html`), /Optional phases priced separately/);
  assert.match(read(out, "matrix.html"), /Optional phases priced separately/);
});

test("three layers resolve and each link has a per-requirement back-link", () => {
  const { out } = readSite();
  const check = checkSite(out);
  assert.deepEqual(check.broken, []);
  assert.deepEqual(check.missingBack, []);
  assert.ok(check.crossLinks > 0 && check.itemLinks > 0);
  const clause = read(out, "contracts/a.html").match(/<section class="clause" id="s2">[\s\S]*?<\/section>/)[0];
  assert.ok(read(out, "rfp.html").includes(`<span id="${SOFT_ID}" class="req-anchor"></span>`));
  assert.ok(read(out, "rfp.html").includes(`<a class="xr xr-soft" href="xref/${SOFT_ID}.html" title="Soft requirement ${SOFT_ID}">${SOFT_ID.replace(/^RFP-/, "")}<span class="xr-dot">: </span>A §2</a>`));
  assert.ok(clause.includes(`href="../xref/${SOFT_ID}.html"`));
  const xref = read(out, `xref/${SOFT_ID}.html`);
  for (const href of [`../rfp.html#${SOFT_ID}`, "../contracts/a.html#s2", `../matrix.html#${SOFT_ID}`]) assert.ok(xref.includes(`href="${href}"`), href);
  const row = read(out, "matrix.html").match(new RegExp(`<tr id="${SOFT_ID}"[\\s\\S]*?</tr>`))[0];
  for (const href of [`rfp.html#${SOFT_ID}`, `xref/${SOFT_ID}.html`, "contracts/a.html#s2"]) assert.ok(row.includes(`href="${href}"`), href);
});

test("checker reports a removed back-link and a broken anchor", () => {
  const { out } = buildSite(6);
  const path = join(out, "contracts", "a.html");
  writeFileSync(path, readFileSync(path, "utf8").replaceAll(`href="../xref/${SOFT_ID}.html"`, 'href="../xref/none.html"').replace('id="s3"', 'id="gone"'));
  const check = checkSite(out);
  assert.ok(check.broken.some((b) => b.reason === "missing file"));
  assert.ok(check.broken.some((b) => b.reason === "missing anchor"));
  assert.ok(check.missingBack.length > 0);
});

test("section view toggle defaults to full document and deep anchors auto-reveal", () => {
  const { out } = readSite();
  for (const path of ["rfp.html", "contracts/a.html"]) {
    const html = read(out, path);
    assert.match(html, /<option value="all" selected>Full continuous document \(all sections\)<\/option>/);
    assert.match(html, /class="jump"/);
    assert.match(html, /class="doc-sec"/);
    assert.match(html, /closest\("\.doc-sec"\)/);
    assert.match(html, /addEventListener\("hashchange",reveal\)/);
    assert.doesNotMatch(html, /<[^>]+\shidden[\s>]/);
  }
  assert.match(read(out, "contracts/a.html"), /<option value="s2">/);
});

test("hard and soft markers, soft ratio and all-fail warning render in the xref layer", () => {
  const scored = readSite().out;
  const xref = read(scored, `xref/${SOFT_ID}.html`);
  assert.match(xref, /Soft requirement 6\/10/);
  assert.match(read(scored, "xref/RFP-S02.1-001.html"), /class="badge hard" title="Hard requirement: mandatory[^"]*">Hard requirement</);
  assert.match(read(scored, "matrix.html"), /class="badge hard" title="Hard requirement: mandatory[^"]*">Hard requirement</);
  assert.match(read(scored, "matrix.html"), /Soft requirement 6\/10/);
  assert.match(read(scored, "matrix.html"), /6\/10 \(60%\)/);
  assert.doesNotMatch(read(scored, "matrix.html"), /class="warning"/);
  const unscored = readSite(null).out;
  assert.match(read(unscored, "matrix.html"), /<p class="warning">all 1 soft/);
  assert.doesNotMatch(read(unscored, "matrix.html"), /WARNING/);
  assert.match(read(unscored, `xref/${SOFT_ID}.html`), /0\/10 \(unscored\)/);
});

test("static server serves pages on loopback and blocks traversal", async () => {
  const { out } = buildSite(6);
  writeFileSync(join(out, "doc.pdf"), "%PDF-1.4\n");
  const server = createStaticServer(out);
  await new Promise((ok) => server.listen(0, LOOPBACK_HOST, ok));
  const base = `http://${LOOPBACK_HOST}:${server.address().port}`;
  try {
    for (const path of ["/", "/index.html", "/matrix.html", "/rfp.html", `/xref/${SOFT_ID}.html`, "/contracts/a.html"]) {
      const res = await fetch(base + path);
      assert.equal(res.status, 200, path);
      assert.match(res.headers.get("content-type"), /text\/html/);
      assert.match(await res.text(), /<main/);
    }
    assert.match((await fetch(`${base}/style.css`)).headers.get("content-type"), /text\/css/);
    const pdf = await fetch(`${base}/doc.pdf`);
    assert.equal(pdf.headers.get("content-type"), "application/pdf");
    assert.equal(pdf.headers.get("content-disposition"), "inline");
    assert.ok([403, 404].includes((await fetch(`${base}/%2e%2e/%2e%2e/etc/passwd`)).status));
    assert.equal((await fetch(`${base}/missing.html`)).status, 404);
  } finally {
    await new Promise((ok) => server.close(ok));
  }
});

test("serve rejects non-loopback hosts and addresses lists doc headings", () => {
  assert.equal(run("serve", tempDir(), "--host", [0, 0, 0, 0].join(".")).code, 2);
  const dir = tempDir();
  assert.equal(run("addresses", "--docs", DOCS, "--out", dir).code, 0);
  assert.deepEqual(readJson(join(dir, "addresses.json")).docs.A.addresses, ["§1", "§2", "§2.1", "§3", "§4"]);
});

const STYLED = [
  '<!doctype html><html><head><title>Styled B</title><style>.paper{color:#123456}</style></head>',
  '<body class="paper-page"><main><article class="paper"><h2 data-address="§1" data-shown="1." id="old">1. Scope</h2><p>Scope text.</p><span data-xref-slot="§1"></span>',
  '<div data-address="§2" data-level="3"><p><span class="num">2</span> Second clause text.</p></div></article></main></body></html>',
].join("\n");

test("styled html docs keep their design and gain anchors, nav and right-side markers", () => {
  const path = join(tempDir(), "b.html");
  writeFileSync(path, STYLED);
  const { out, result } = buildSite(6, [], DOCS.replace(/B=[^,]+/, "B=" + path));
  assert.equal(result.code, 0, result.stderr + result.stdout);
  const b = read(out, "contracts/b.html");
  assert.match(b, /<style data-skin-web media="all">\.paper\{color:#123456\}<\/style>/);
  assert.match(b, /<body class="mk-c skin-web paper-page">\n<nav class="xw-nav">/);
  assert.match(b, /<h2 data-address="§1" data-shown="1." id="s1">1\. Scope<\/h2>/);
  assert.match(b, /<div data-address="§2" data-level="3" id="s2"><span class="xr-refs">/);
  assert.doesNotMatch(b, /data-xref-slot/);
  assert.match(b, /<p>Scope text\.<\/p><span class="xr-refs"><a class="xr xr-met" href="\.\.\/xref\//);
  assert.doesNotMatch(b, /HARD|MAY ·|score|badge/);
  const check = checkSite(out);
  assert.deepEqual([check.broken, check.missingBack], [[], []]);
});

test("marker style is a one-flag switch and rejects unknown styles", () => {
  for (const style of ["a", "b", "c"]) {
    const { out, result } = buildSite(6, ["--markers", style]);
    assert.equal(result.code, 0);
    assert.match(read(out, "rfp.html"), new RegExp('<body class="mk-' + style + ' skin-legal rfp-page">'));
    assert.match(read(out, "contracts/a.html"), new RegExp('<body class="mk-' + style + ' skin-legal">'));
  }
  assert.match(read(readSite().out, "style.css"), /\.mk-a \.xr-refs::before\{content:"\["\}[\s\S]*\.mk-b \.xr-refs\{position:absolute[\s\S]*\.mk-c \.xr-refs::before\{content:"\("\}/);
  assert.equal(buildSite(6, ["--markers", "z"]).result.code, 2);
});
