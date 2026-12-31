import { externalTarget, linkUrl } from "./model.mjs";

export function el(tag, attrs, kids) {
  const n = document.createElement(tag);
  Object.keys(attrs || {}).forEach((k) => applyAttr(n, k, attrs[k]));
  (kids || []).forEach((c) => { if (c) n.appendChild(c); });
  return n;
}

export function extLink(href, text, cls) {
  return el("a", Object.assign({ class: cls, href, text }, externalTarget(href)));
}

export function linkEl(l, card) {
  return extLink(linkUrl(l, card), l.label, "btn small");
}

export function copyButton(text) {
  const btn = el("button", { type: "button", class: "btn ghost small", text: "Copy" });
  btn.addEventListener("click", () => {
    const label = btn.textContent;
    copyText(text, () => {
      btn.textContent = "Copied";
      setTimeout(() => { btn.textContent = label; }, COPY_MS);
    }, () => { btn.textContent = "Select and copy manually"; });
  });
  return btn;
}

export function renderTable(t) {
  const wrap = el("div", { class: "tablewrap" });
  const tbl = el("table", { class: "dtable" });
  tbl.appendChild(el("thead", {}, [el("tr", {}, t.head.map((h) => el("th", { scope: "col", text: h })))]));
  const tb = el("tbody");
  t.rows.forEach((r) => tb.appendChild(el("tr", {}, r.map(tableCell))));
  tbl.appendChild(tb); wrap.appendChild(tbl);
  return wrap;
}

export function renderSection(sec) {
  const d = el("details", { class: "sec", id: sec.id });
  if (sec.open) d.open = true;
  d.appendChild(el("summary", { text: sec.title }));
  const body = el("div", { class: "secbody" });
  sec.blocks.forEach((b) => appendBlock(body, b));
  d.appendChild(body);
  return d;
}

export function metaItem(label, text) {
  return el("li", {}, [el("b", { text: label }), document.createTextNode(text)]);
}

export function fact(title, text) {
  return el("div", { class: "fact" }, [el("h3", { text: title }), el("p", { text: text })]);
}

export function bulletList(items, cls) {
  const ul = el("ul", cls ? { class: cls } : {});
  items.forEach((n) => ul.appendChild(el("li", { text: n })));
  return ul;
}

export function renderStep(step, card, ctl) {
  const li = el("li", { class: "step", "data-step": step.id });
  const cb = el("input", { type: "checkbox", id: "cb-" + step.id });
  cb.checked = !!ctl.checked;
  cb.addEventListener("change", () => ctl.onChange(!!cb.checked));
  const label = el("label", { for: "cb-" + step.id }, [
    cb, el("span", {}, [el("span", { class: "t", text: step.text })]),
  ]);
  if (step.optional) label.lastChild.appendChild(el("span", { class: "opt", text: "optional" }));
  li.appendChild(label);
  if (step.links?.length) {
    const wrap = el("div", { class: "links" });
    step.links.forEach((l) => wrap.appendChild(linkEl(l, card)));
    li.appendChild(wrap);
  }
  if (step.note) li.appendChild(el("p", { class: "note", text: step.note }));
  return li;
}

function applyAttr(n, k, v) {
  const write = ATTR_WRITERS[k];
  if (write) write(n, v); else n.setAttribute(k, v);
}

function copyText(text, onDone, onFail) {
  function fallback() {
    const ta = el("textarea", { "aria-hidden": "true" });
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); onDone(); } catch { onFail(); }
    document.body.removeChild(ta);
  }
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(onDone, fallback);
  else fallback();
}

function tableCell(c) {
  if (typeof c === KIND_STRING) return el("td", { text: c });
  return el("td", {}, [extLink(c.url, c.text, "")]);
}

function appendBlock(body, b) {
  if (b.heading) body.appendChild(el("h4", { text: b.heading }));
  if (b.items?.length) body.appendChild(blockItems(b.items));
  if (b.table) body.appendChild(renderTable(b.table));
}

function blockItems(items) {
  const ul = el("ul");
  items.forEach((it) => {
    const li = el("li");
    ITEM_FILL[itemKind(it)](li, it);
    ul.appendChild(li);
  });
  return ul;
}

function itemKind(it) {
  if (typeof it === KIND_STRING) return KIND_STRING;
  if (it.copy) return KIND_COPY;
  return KIND_TEXT;
}

function fillString(li, it) { li.textContent = it; }
function fillCopy(li, it) {
  li.className = "copyli";
  li.appendChild(el("pre", { class: "skeleton", tabindex: "0", text: it.copy }));
  li.appendChild(copyButton(it.copy));
}
function fillText(li, it) {
  li.appendChild(document.createTextNode(it.text));
  (it.links || []).forEach((l) => li.appendChild(extLink(l.url, l.label, "")));
}

const KIND_STRING = "string";
const KIND_COPY = "copy";
const KIND_TEXT = "text";
const ATTR_WRITERS = {
  text: (n, v) => { n.textContent = v; },
  class: (n, v) => { n.className = v; },
};
const ITEM_FILL = { [KIND_STRING]: fillString, [KIND_COPY]: fillCopy, [KIND_TEXT]: fillText };
const COPY_MS = 1500;
