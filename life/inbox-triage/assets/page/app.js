const NUMERIC = "numeric";
const BUTTON = "button";
const BLANK = "_blank";
const NOOPENER_NOREFERRER = "noopener noreferrer";
const SUMMARY = "summary";
const DETAILS = "details";
const CHANGE = "change";
const BULK_CB = "bulk-cb";
const HIDE_DONE = "hide-done";
(function () {
  "use strict";
  var D = window.TRIAGE_DATA;
  var KEY = D.storageKey;
  var state = load();

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "{}");
      return { done: s.done || {}, hide: !!s.hide };
    } catch (e) { return { done: {}, hide: false }; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (err) { ignoreStorageFailure(err); }
  }
  function ignoreStorageFailure(err) {
    return err;
  }

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k];
      else if (k === "class") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  function fmtDate(iso) {
    var p = iso.split("-");
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return d.toLocaleDateString("en-US", { month: "short", day: NUMERIC, year: NUMERIC, timeZone: "UTC" });
  }
  function longDate(iso) {
    var p = iso.split("-");
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: NUMERIC, year: NUMERIC, timeZone: "UTC" });
  }

  function linkEl(l, card) {
    var cls = "btn" + (l.kind === "ghost" ? " ghost" : "");
    if (l.expand) {
      var b = el(BUTTON, { type: BUTTON, "class": cls + " small", "data-expand": l.expand, text: l.label });
      b.addEventListener("click", function () { openSection(l.expand); });
      return b;
    }
    var url = l.ref === "webLink" ? card.webLink : l.url;
    var attrs = { "class": cls + " small", href: url, text: l.label };
    if (!/^mailto:/.test(url)) { attrs.target = BLANK; attrs.rel = NOOPENER_NOREFERRER; }
    return el("a", attrs);
  }

  function copyText(text, onDone, onFail) {
    function fallback() {
      var ta = el("textarea", { "aria-hidden": "true" });
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); onDone(); } catch (e) { onFail(); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(onDone, fallback);
    else fallback();
  }

  function copyButton(text) {
    var btn = el(BUTTON, { type: BUTTON, "class": "btn ghost small", text: "Copy" });
    btn.addEventListener("click", function () {
      var label = btn.textContent;
      copyText(text, function () {
        btn.textContent = "Copied";
        setTimeout(function () { btn.textContent = label; }, 1500);
      }, function () { btn.textContent = "Select and copy manually"; });
    });
    return btn;
  }

  function renderTable(t) {
    var wrap = el("div", { "class": "tablewrap" });
    var tbl = el("table", { "class": "dtable" });
    tbl.appendChild(el("thead", {}, [el("tr", {}, t.head.map(function (h) { return el("th", { scope: "col", text: h }); }))]));
    var tb = el("tbody");
    t.rows.forEach(function (r) {
      tb.appendChild(el("tr", {}, r.map(function (c) {
        if (typeof c === "string") return el("td", { text: c });
        return el("td", {}, [el("a", { href: c.url, target: BLANK, rel: NOOPENER_NOREFERRER, text: c.text })]);
      })));
    });
    tbl.appendChild(tb);
    wrap.appendChild(tbl);
    return wrap;
  }

  function openSection(id) {
    var d = document.getElementById(id);
    if (!d) return;
    d.open = true;
    d.scrollIntoView({ behavior: "smooth", block: "start" });
    var s = d.querySelector(SUMMARY);
    if (s) s.focus({ preventScroll: true });
  }

  function renderSection(sec) {
    var d = el(DETAILS, { "class": "sec", id: sec.id });
    if (sec.open) d.open = true;
    d.appendChild(el(SUMMARY, { text: sec.title }));
    var body = el("div", { "class": "secbody" });
    sec.blocks.forEach(function (b) {
      if (b.heading) body.appendChild(el("h4", { text: b.heading }));
      var ul = el("ul");
      (b.items || []).forEach(function (it) {
        var li = el("li");
        if (typeof it === "string") li.textContent = it;
        else if (it.copy) {
          li.className = "copyli";
          li.appendChild(el("pre", { "class": "skeleton", tabindex: "0", text: it.copy }));
          li.appendChild(copyButton(it.copy));
        } else {
          li.appendChild(document.createTextNode(it.text));
          (it.links || []).forEach(function (l) {
            li.appendChild(el("a", { href: l.url, target: BLANK, rel: NOOPENER_NOREFERRER, text: l.label }));
          });
        }
        ul.appendChild(li);
      });
      if (b.items && b.items.length) body.appendChild(ul);
      if (b.table) body.appendChild(renderTable(b.table));
    });
    d.appendChild(body);
    return d;
  }

  function renderStep(step, card) {
    var li = el("li", { "class": "step", "data-step": step.id });
    var cb = el("input", { type: "checkbox", id: "cb-" + step.id });
    cb.checked = !!state.done[step.id];
    cb.addEventListener(CHANGE, function () {
      if (cb.checked) state.done[step.id] = true; else delete state.done[step.id];
      save(); update();
    });
    var t = el("span", { "class": "t", text: step.text });
    var label = el("label", { "for": "cb-" + step.id }, [cb, el("span", {}, [t])]);
    if (step.optional) label.lastChild.appendChild(el("span", { "class": "opt", text: "optional" }));
    li.appendChild(label);
    if (step.links && step.links.length) {
      var wrap = el("div", { "class": "links" });
      step.links.forEach(function (l) { wrap.appendChild(linkEl(l, card)); });
      li.appendChild(wrap);
    }
    if (step.note) li.appendChild(el("p", { "class": "note", text: step.note }));
    return li;
  }

  function cardHead(card) {
    var meta = el("ul", { "class": "meta" }, [
      el("li", {}, [el("b", { text: "From " }), document.createTextNode(card.sender)]),
      el("li", {}, [el("b", { text: "Received " }), document.createTextNode(fmtDate(card.received))]),
      card.due ? el("li", {}, [el("b", { text: "Due " }), document.createTextNode(fmtDate(card.due))]) : null,
      el("li", {}, [el("b", { text: "Time " }), document.createTextNode(card.estimate)])
    ]);
    var chips = [el("span", { "class": "chip", text: card.status.label })];
    (card.tags || []).forEach(function (t) { chips.push(el("span", { "class": "tag", text: t })); });
    var left = el("div", {}, [
      el("div", { "class": "chips" }, chips),
      el("h2", { id: card.id + "-h", text: card.title }),
      meta
    ]);
    var open = el("a", { "class": "btn open", href: card.webLink, target: BLANK, rel: NOOPENER_NOREFERRER, text: "Open original message" });
    return el("div", { "class": "card-head" }, [left, open]);
  }

  function cardProgress(card) {
    return el("div", { "class": "cardprog" }, [
      el("div", { "class": "bar small", role: "progressbar", "aria-label": card.title + " progress", "aria-valuemin": "0", "aria-valuemax": "100", id: card.id + "-bar" }, [el("span", { id: card.id + "-fill" })]),
      el("span", { id: card.id + "-txt" })
    ]);
  }

  function fact(title, text) {
    return el("div", { "class": "fact" }, [el("h3", { text: title }), el("p", { text: text })]);
  }

  function bulletList(items) {
    var ul = el("ul", { "class": "notes" });
    items.forEach(function (n) { ul.appendChild(el("li", { text: n })); });
    return ul;
  }

  function cardBody(art, card) {
    art.appendChild(el("div", { "class": "facts" }, [
      fact("What this is", card.what), fact("What's done for you", card.done), fact("What's left for you", card.left)
    ]));
    if (card.evidence && card.evidence.length) {
      art.appendChild(el("h3", { "class": "evhead", text: "Evidence (" + (card.verdict || "open") + ")" }));
      art.appendChild(bulletList(card.evidence));
    }
    if (card.callout) art.appendChild(el("p", { "class": "callout", text: card.callout }));
    if (card.notes && card.notes.length) art.appendChild(bulletList(card.notes));
  }

  function cardGroups(art, card) {
    card.groups.forEach(function (g) {
      var grp = el("section", { "class": "group" });
      if (g.title) grp.appendChild(el("h3", { text: g.title }));
      var ol = el("ul", { "class": "steps" });
      g.steps.forEach(function (s) { ol.appendChild(renderStep(s, card)); });
      grp.appendChild(ol);
      art.appendChild(grp);
    });
    (card.sections || []).forEach(function (s) { art.appendChild(renderSection(s)); });
  }

  function renderCard(card) {
    var art = el("article", { "class": "card", id: card.id, "data-status": card.status.key, "aria-labelledby": card.id + "-h" });
    art.appendChild(cardHead(card));
    art.appendChild(cardProgress(card));
    cardBody(art, card);
    cardGroups(art, card);
    return art;
  }

  function allSteps(card) {
    var out = [];
    card.groups.forEach(function (g) { g.steps.forEach(function (s) { out.push(s); }); });
    return out;
  }

  function setBar(id, done, total) {
    var pct = total ? Math.round(done / total * 100) : 0;
    var bar = document.getElementById(id + "-bar") || document.getElementById(id);
    var fill = document.getElementById(id + "-fill");
    if (bar) bar.setAttribute("aria-valuenow", String(pct));
    if (fill) fill.style.width = pct + "%";
  }

  function update() {
    var tot = 0, dn = 0;
    D.cards.forEach(function (card) {
      var steps = allSteps(card), d = 0;
      steps.forEach(function (s) {
        var on = !!state.done[s.id];
        if (on) d++;
        var li = document.querySelector('[data-step="' + s.id + '"]');
        if (li) li.classList.toggle("done", on);
      });
      tot += steps.length; dn += d;
      setBar(card.id, d, steps.length);
      document.getElementById(card.id + "-txt").textContent = d + " of " + steps.length + " steps";
      var art = document.getElementById(card.id);
      art.classList.toggle("complete", d === steps.length);
      art.querySelectorAll(".group").forEach(function (g) {
        g.classList.toggle("groupdone", g.querySelectorAll(".step:not(.done)").length === 0);
      });
    });
    document.querySelectorAll(".lane").forEach(function (l) {
      l.classList.toggle("lanedone", l.querySelectorAll(".card:not(.complete)").length === 0);
    });
    if (D.bulk) {
      var us = unflagSteps(D.bulk.cardIds);
      document.getElementById(BULK_CB).checked = us.length > 0 && us.every(function (s) { return !!state.done[s.id]; });
    }
    setBar("overall", dn, tot);
    document.getElementById("overall-text").textContent = dn + " of " + tot + " steps done";
    document.body.classList.toggle(HIDE_DONE, state.hide);
    document.getElementById(HIDE_DONE).checked = state.hide;
    document.getElementById("alldone").hidden = !(tot > 0 && dn === tot);
  }

  function renderOrder() {
    var root = document.getElementById("order");
    if (!D.suggestedOrder || !D.suggestedOrder.length) { root.hidden = true; return; }
    root.appendChild(el("h2", { text: "Suggested order" }));
    var ol = el("ol");
    D.suggestedOrder.forEach(function (o) {
      ol.appendChild(el("li", {}, [el("a", { href: "#" + o.target, text: o.text })]));
    });
    root.appendChild(ol);
  }

  function unflagSteps(ids) {
    var out = [];
    ids.forEach(function (id) {
      D.cards.forEach(function (c) { if (c.id === id) allSteps(c).forEach(function (s) { if (s.unflag) out.push(s); }); });
    });
    return out;
  }

  function renderBulk(byId) {
    var b = D.bulk, root = document.getElementById("bulk");
    if (!b) { root.hidden = true; return; }
    root.id = b.id;
    root.appendChild(el("h2", { text: b.title }));
    root.appendChild(el("p", { text: b.text }));
    var links = el("div", { "class": "links" });
    b.cardIds.forEach(function (id) {
      var c = byId[id];
      if (c) links.appendChild(el("a", { "class": "btn ghost small", href: c.webLink, target: BLANK, rel: NOOPENER_NOREFERRER, text: c.sender + ": " + c.title.slice(0, 32) + (c.title.length > 32 ? "..." : "") }));
    });
    root.appendChild(links);
    var cb = el("input", { type: "checkbox", id: BULK_CB });
    cb.addEventListener(CHANGE, function () {
      unflagSteps(b.cardIds).forEach(function (s) { if (cb.checked) state.done[s.id] = true; else delete state.done[s.id]; });
      save(); update();
    });
    root.appendChild(el("label", { "class": "bulklabel", "for": BULK_CB }, [cb, el("span", { text: b.label })]));
  }

  function renderCoverage() {
    var c = D.coverage, root = document.getElementById("coverage");
    root.appendChild(el(SUMMARY, { text: c.title + " (as of " + fmtDate(c.asOf) + ")" }));
    var body = el("div", { "class": "secbody" });
    var ul = el("ul");
    c.facts.forEach(function (f) { ul.appendChild(el("li", { text: f })); });
    body.appendChild(ul);
    var tbl = el("table", { "class": "cov-table" });
    tbl.appendChild(el("thead", {}, [el("tr", {}, [el("th", { text: "Window" }), el("th", { text: "Status" }), el("th", { text: "Detail" })])]));
    var tb = el("tbody");
    c.windows.forEach(function (w) {
      tb.appendChild(el("tr", {}, [
        el("td", { text: w.label }),
        el("td", {}, [el("span", { "class": "pill", text: w.status })]),
        el("td", { text: w.note })
      ]));
    });
    tbl.appendChild(tb);
    body.appendChild(tbl);
    root.appendChild(body);
  }

  function init() {
    document.title = D.title + " " + D.date;
    document.getElementById("page-title").textContent = D.title;
    document.getElementById("page-date").textContent = longDate(D.date) + " · " + D.subtitle;
    document.getElementById("reminder").textContent = D.reminder;
    var host = document.getElementById("cards");
    var byId = {}, placed = {};
    D.cards.forEach(function (c) { byId[c.id] = c; });
    var lanes = (D.lanes || []).slice();
    lanes.forEach(function (l) { l.cardIds.forEach(function (id) { placed[id] = true; }); });
    var rest = D.cards.filter(function (c) { return !placed[c.id]; }).map(function (c) { return c.id; });
    if (rest.length) lanes.push({ id: "other", title: "Other", cardIds: rest });
    lanes.forEach(function (l) {
      var sec = el("section", { "class": "lane", id: "lane-" + l.id, "aria-labelledby": "lane-" + l.id + "-h" });
      sec.appendChild(el("h2", { "class": "lanehead", id: "lane-" + l.id + "-h", text: l.title + " (" + l.cardIds.length + ")" }));
      l.cardIds.forEach(function (id) { if (byId[id]) sec.appendChild(renderCard(byId[id])); });
      host.appendChild(sec);
    });
    renderOrder();
    renderBulk(byId);
    renderCoverage();
    document.getElementById(HIDE_DONE).addEventListener(CHANGE, function (e) {
      state.hide = e.target.checked; save(); update();
    });
    document.getElementById("reset").addEventListener("click", function () {
      if (window.confirm("Clear all checkmarks?")) { state.done = {}; save(); update(); }
    });
    var wasOpen = [];
    window.addEventListener("beforeprint", function () {
      wasOpen = [];
      document.querySelectorAll(DETAILS).forEach(function (d) { wasOpen.push(d.open); d.open = true; });
    });
    window.addEventListener("afterprint", function () {
      document.querySelectorAll(DETAILS).forEach(function (d, i) { d.open = !!wasOpen[i]; });
    });
    update();
  }
  init();
})();
