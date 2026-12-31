import { test, before } from "node:test";
import assert from "node:assert/strict";
import { installDomShim, texts, findByTag } from "./dom-shim.mjs";

let el, extLink, linkEl, renderTable, renderSection, renderStep, metaItem, fact, bulletList, copyButton;

before(async () => {
  installDomShim();
  ({
    el, extLink, linkEl, renderTable, renderSection, renderStep, metaItem, fact, bulletList, copyButton,
  } = await import("../dom.mjs"));
});

test("el writes text class and arbitrary attrs", () => {
  const node = el("div", { text: "Hello", class: "chip", id: "x", role: "note" });
  assert.equal(node.textContent, "Hello");
  assert.equal(node.className, "chip");
  assert.equal(node.getAttribute("id"), "x");
  assert.equal(node.getAttribute("role"), "note");
});

test("el skips falsy kids", () => {
  const node = el("ul", {}, [el("li", { text: "a" }), null, el("li", { text: "b" })]);
  assert.equal(node.childNodes.length, 2);
});

test("extLink marks http and leaves mailto alone", () => {
  const http = extLink("https://mail.example.com/item/a", "Open", "btn open");
  assert.equal(http.getAttribute("href"), "https://mail.example.com/item/a");
  assert.equal(http.getAttribute("target"), "_blank");
  assert.equal(http.getAttribute("rel"), "noopener noreferrer");
  assert.equal(http.className, "btn open");
  const mail = extLink("mailto:desk", "Mail", "btn small");
  assert.equal(mail.getAttribute("href"), "mailto:desk");
  assert.equal(mail.getAttribute("target"), undefined);
});

test("linkEl resolves webLink ref and plain url", () => {
  const card = { webLink: "https://mail.example.com/item/a" };
  const viaRef = linkEl({ label: "Open original", ref: "webLink" }, card);
  assert.equal(viaRef.getAttribute("href"), card.webLink);
  assert.equal(viaRef.className, "btn small");
  const viaUrl = linkEl({ label: "Portal", url: "https://training.example.com/m3" }, card);
  assert.equal(viaUrl.getAttribute("href"), "https://training.example.com/m3");
});

test("renderTable supports string cells and link cells", () => {
  const wrap = renderTable({
    head: ["Window", "Status", "Detail"],
    rows: [
      ["2030-01-01 to 2030-01-15", "read", "42 enumerated, 42 read"],
      ["A", { text: "Portal", url: "https://training.example.com/m3" }, "note"],
    ],
  });
  const links = findByTag(wrap, "a");
  assert.equal(findByTag(wrap, "th").length, 3);
  assert.equal(findByTag(wrap, "tr").length, 3);
  assert.equal(links[0].getAttribute("href"), "https://training.example.com/m3");
  assert.equal(texts(links[0]), "Portal");
});

test("renderSection open flag heading string copy and text items", () => {
  const open = renderSection({
    id: "a-draft",
    title: "Reply skeleton",
    open: true,
    blocks: [
      {
        heading: "Draft",
        items: [
          "plain line",
          { copy: "Hi Alex,\n\nThanks" },
          { text: "See also", links: [{ label: "Thread", url: "https://mail.example.com/item/a" }] },
        ],
        table: { head: ["Col"], rows: [["one"]] },
      },
    ],
  });
  assert.equal(open.open, true);
  assert.equal(open.getAttribute("id"), "a-draft");
  assert.ok(texts(open).includes("Reply skeleton"));
  assert.ok(texts(open).includes("Draft"));
  assert.ok(texts(open).includes("plain line"));
  assert.ok(texts(open).includes("Hi Alex,"));
  assert.equal(findByTag(open, "pre").length, 1);
  assert.equal(findByTag(open, "button").length, 1);
  assert.equal(findByTag(open, "a")[0].getAttribute("href"), "https://mail.example.com/item/a");
  assert.equal(findByTag(open, "table").length, 1);

  const closed = renderSection({ id: "x", title: "Closed", blocks: [] });
  assert.equal(closed.open, false);
});

test("renderStep optional note links and change callback", () => {
  const card = { webLink: "https://mail.example.com/item/a" };
  let seen = null;
  const step = renderStep(
    {
      id: "a1",
      text: "Open the draft",
      optional: true,
      note: "Only if needed",
      links: [{ label: "Open draft", url: "https://mail.example.com/draft/a" }],
    },
    {
      card,
      checked: false,
      onChange: (on) => { seen = on; },
    },
  );
  assert.equal(step.getAttribute("data-step"), "a1");
  assert.ok(texts(step).includes("Open the draft"));
  assert.ok(texts(step).includes("optional"));
  assert.ok(texts(step).includes("Only if needed"));
  const link = findByTag(step, "a")[0];
  assert.equal(link.getAttribute("href"), "https://mail.example.com/draft/a");
  const cb = findByTag(step, "input")[0];
  assert.equal(cb.checked, false);
  cb.checked = true;
  cb.listeners.change.forEach((fn) => fn());
  assert.equal(seen, true);
});

test("metaItem fact bulletList and copy button chrome", () => {
  assert.equal(texts(metaItem("From ", "Alex Example")), "From Alex Example");
  assert.match(texts(fact("What this is", "Asks which of two options to fund.")), /What this is/);
  assert.match(texts(fact("What this is", "Asks which of two options to fund.")), /Asks which of two options to fund\./);
  const notes = bulletList(["one", "two"], "notes");
  assert.equal(notes.className, "notes");
  assert.equal(notes.childNodes.length, 2);
  const plain = bulletList(["only"]);
  assert.equal(plain.className, "");
  const btn = copyButton("skeleton");
  assert.equal(btn.className, "btn ghost small");
  assert.equal(texts(btn), "Copy");
});
