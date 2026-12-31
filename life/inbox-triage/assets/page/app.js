import {
  allMarked, allSteps, buildLanes, bulkLinkLabel, cardsById, countDone,
  coverageSummary, emptyState, fmtDate, overallText, pageDateLine, parseState,
  progressPct, progressText, setDoneFlag, unflagSteps,
} from "./model.mjs";
import {
  bulletList, el, extLink, fact, linkEl, metaItem, renderSection,
} from "./dom.mjs";

const D = window.TRIAGE_DATA;
const KEY = D.storageKey;
let state = readState();

function readState() {
  try { return parseState(localStorage.getItem(KEY)); }
  catch (err) { return ignoreStorageFailure(err), emptyState(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (err) { ignoreStorageFailure(err); }
}
function ignoreStorageFailure(err) { return err; }

function renderStep(step, card) {
  const li = el("li", { class: "step", "data-step": step.id });
  const cb = el("input", { type: "checkbox", id: "cb-" + step.id });
  cb.checked = !!state.done[step.id];
  cb.addEventListener(CHANGE, () => {
    state.done = setDoneFlag(state.done, { id: step.id, on: cb.checked });
    save(); update();
  });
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

function cardHead(card) {
  const meta = el("ul", { class: "meta" }, [
    metaItem("From ", card.sender),
    metaItem("Received ", fmtDate(card.received)),
    card.due ? metaItem("Due ", fmtDate(card.due)) : null,
    metaItem("Time ", card.estimate),
  ]);
  const chips = [el("span", { class: "chip", text: card.status.label })];
  (card.tags || []).forEach((t) => chips.push(el("span", { class: "tag", text: t })));
  return el("div", { class: "card-head" }, [
    el("div", {}, [
      el("div", { class: "chips" }, chips),
      el("h2", { id: card.id + "-h", text: card.title }),
      meta,
    ]),
    extLink(card.webLink, "Open original message", "btn open"),
  ]);
}

function cardProgress(card) {
  return el("div", { class: "cardprog" }, [
    el("div", {
      class: "bar small", role: "progressbar", "aria-label": card.title + " progress",
      "aria-valuemin": "0", "aria-valuemax": "100", id: card.id + "-bar",
    }, [el("span", { id: card.id + "-fill" })]),
    el("span", { id: card.id + "-txt" }),
  ]);
}

function cardBody(art, card) {
  art.appendChild(el("div", { class: "facts" }, [
    fact("What this is", card.what),
    fact("What's done for you", card.done),
    fact("What's left for you", card.left),
  ]));
  if (card.evidence?.length) {
    art.appendChild(el("h3", { class: "evhead", text: "Evidence (" + (card.verdict || "open") + ")" }));
    art.appendChild(bulletList(card.evidence, "notes"));
  }
  if (card.callout) art.appendChild(el("p", { class: "callout", text: card.callout }));
  if (card.notes?.length) art.appendChild(bulletList(card.notes, "notes"));
}

function cardGroups(art, card) {
  card.groups.forEach((g) => {
    const grp = el("section", { class: "group" });
    if (g.title) grp.appendChild(el("h3", { text: g.title }));
    const ol = el("ul", { class: "steps" });
    g.steps.forEach((s) => ol.appendChild(renderStep(s, card)));
    grp.appendChild(ol); art.appendChild(grp);
  });
  (card.sections || []).forEach((s) => art.appendChild(renderSection(s)));
}

function renderCard(card) {
  const art = el("article", {
    class: "card", id: card.id, "data-status": card.status.key, "aria-labelledby": card.id + "-h",
  });
  art.appendChild(cardHead(card));
  art.appendChild(cardProgress(card));
  cardBody(art, card);
  cardGroups(art, card);
  return art;
}

function setBar(id, done, total) {
  const pct = progressPct(done, total);
  const bar = document.getElementById(id + "-bar") || document.getElementById(id);
  const fill = document.getElementById(id + "-fill");
  if (bar) bar.setAttribute("aria-valuenow", String(pct));
  if (fill) fill.style.width = pct + "%";
}

function updateCard(card) {
  const steps = allSteps(card);
  const done = countDone(state.done, steps);
  steps.forEach((s) => {
    const li = document.querySelector('[data-step="' + s.id + '"]');
    if (li) li.classList.toggle("done", !!state.done[s.id]);
  });
  setBar(card.id, done, steps.length);
  document.getElementById(card.id + "-txt").textContent = progressText(done, steps.length);
  const art = document.getElementById(card.id);
  art.classList.toggle("complete", done === steps.length);
  art.querySelectorAll(".group").forEach((g) => {
    g.classList.toggle("groupdone", g.querySelectorAll(".step:not(.done)").length === 0);
  });
  return { done, total: steps.length };
}

function update() {
  let tot = 0, dn = 0;
  D.cards.forEach((card) => {
    const part = updateCard(card);
    tot += part.total; dn += part.done;
  });
  document.querySelectorAll(".lane").forEach((l) => {
    l.classList.toggle("lanedone", l.querySelectorAll(".card:not(.complete)").length === 0);
  });
  if (D.bulk) {
    document.getElementById(BULK_CB).checked = allMarked(state.done, unflagSteps(D.cards, D.bulk.cardIds));
  }
  setBar("overall", dn, tot);
  document.getElementById("overall-text").textContent = overallText(dn, tot);
  document.body.classList.toggle(HIDE_DONE, state.hide);
  document.getElementById(HIDE_DONE).checked = state.hide;
  document.getElementById("alldone").hidden = !(tot > 0 && dn === tot);
}

function renderOrder() {
  const root = document.getElementById("order");
  if (!D.suggestedOrder?.length) { root.hidden = true; return; }
  root.appendChild(el("h2", { text: "Suggested order" }));
  const ol = el("ol");
  D.suggestedOrder.forEach((o) => {
    ol.appendChild(el("li", {}, [el("a", { href: "#" + o.target, text: o.text })]));
  });
  root.appendChild(ol);
}

function renderBulk(byId) {
  const b = D.bulk, root = document.getElementById("bulk");
  if (!b) { root.hidden = true; return; }
  root.id = b.id;
  root.appendChild(el("h2", { text: b.title }));
  root.appendChild(el("p", { text: b.text }));
  const links = el("div", { class: "links" });
  b.cardIds.forEach((id) => {
    const c = byId[id];
    if (c) links.appendChild(extLink(c.webLink, bulkLinkLabel(c), "btn ghost small"));
  });
  root.appendChild(links);
  const cb = el("input", { type: "checkbox", id: BULK_CB });
  cb.addEventListener(CHANGE, () => {
    unflagSteps(D.cards, b.cardIds).forEach((s) => {
      state.done = setDoneFlag(state.done, { id: s.id, on: cb.checked });
    });
    save(); update();
  });
  root.appendChild(el("label", { class: "bulklabel", for: BULK_CB }, [cb, el("span", { text: b.label })]));
}

function renderCoverage() {
  const c = D.coverage, root = document.getElementById("coverage");
  root.appendChild(el("summary", { text: coverageSummary(c.title, c.asOf) }));
  const body = el("div", { class: "secbody" });
  body.appendChild(bulletList(c.facts));
  const tbl = el("table", { class: "cov-table" });
  tbl.appendChild(el("thead", {}, [el("tr", {}, [
    el("th", { text: "Window" }), el("th", { text: "Status" }), el("th", { text: "Detail" }),
  ])]));
  const tb = el("tbody");
  c.windows.forEach((w) => tb.appendChild(el("tr", {}, [
    el("td", { text: w.label }),
    el("td", {}, [el("span", { class: "pill", text: w.status })]),
    el("td", { text: w.note }),
  ])));
  tbl.appendChild(tb); body.appendChild(tbl); root.appendChild(body);
}

function renderLanes(host, byId) {
  buildLanes(D.lanes, D.cards).forEach((l) => {
    const sec = el("section", { class: "lane", id: "lane-" + l.id, "aria-labelledby": "lane-" + l.id + "-h" });
    sec.appendChild(el("h2", {
      class: "lanehead", id: "lane-" + l.id + "-h", text: l.title + " (" + l.cardIds.length + ")",
    }));
    l.cardIds.forEach((id) => { if (byId[id]) sec.appendChild(renderCard(byId[id])); });
    host.appendChild(sec);
  });
}

function bindControls() {
  document.getElementById(HIDE_DONE).addEventListener(CHANGE, (e) => {
    state.hide = e.target.checked; save(); update();
  });
  document.getElementById("reset").addEventListener("click", () => {
    if (window.confirm("Clear all checkmarks?")) { state.done = {}; save(); update(); }
  });
  let wasOpen = [];
  window.addEventListener("beforeprint", () => {
    wasOpen = [];
    document.querySelectorAll(DETAILS).forEach((d) => { wasOpen.push(d.open); d.open = true; });
  });
  window.addEventListener("afterprint", () => {
    document.querySelectorAll(DETAILS).forEach((d, i) => { d.open = !!wasOpen[i]; });
  });
}

function init() {
  document.title = D.title + " " + D.date;
  document.getElementById("page-title").textContent = D.title;
  document.getElementById("page-date").textContent = pageDateLine(D.date, D.subtitle);
  document.getElementById("reminder").textContent = D.reminder;
  const byId = cardsById(D.cards);
  renderLanes(document.getElementById("cards"), byId);
  renderOrder(); renderBulk(byId); renderCoverage();
  bindControls(); update();
}

const BULK_CB = "bulk-cb";
const HIDE_DONE = "hide-done";
const CHANGE = "change";
const DETAILS = "details";

init();
