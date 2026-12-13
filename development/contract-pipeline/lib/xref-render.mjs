import { addressId } from "./common.mjs";
import { escapeHtml } from "./html.mjs";

const STYLE = [
  "body{font:15px/1.5 system-ui,sans-serif;max-width:60rem;margin:2rem auto;padding:0 1rem}",
  "table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:.3rem .5rem;text-align:left}",
  ".unlinked{color:#b00020}.s-covered{color:#0a6b2d}.s-partial{color:#8a5a00}:target{background:#fff8c5}",
].join("");

export const anchor = (text) => text.replace(/[^A-Za-z0-9_.-]/g, "-");

function reverseIndex(xref) {
  const index = new Map();
  for (const entry of xref.entries) {
    for (const link of entry.links ?? []) {
      const key = addressId(link.doc, link.address);
      index.set(key, [...(index.get(key) ?? []), entry.rfp_id]);
    }
  }
  return index;
}

const entryMap = (xref) => new Map(xref.entries.map((e) => [e.rfp_id, e]));

export function renderMarkdown(requirements, xref) {
  const entries = entryMap(xref);
  const forward = requirements.flatMap((req) => markdownRequirement(req, entries.get(req.id) ?? {}));
  const reverse = [...reverseIndex(xref)].flatMap(([address, ids]) => [
    `<a id="addr-${anchor(address)}"></a>`, `### ${address}`, "", ...ids.map((id) => `- [${id}](#${anchor(id)})`), "",
  ]);
  return ["# Requirements References", "", "## RFP to contract", "", ...forward, "## Contract to RFP", "", ...reverse].join("\n");
}

const tierOf = (req) => req.tier ?? "hard";

function tierLabel(req, entry) {
  const tier = tierOf(req);
  if (tier !== "soft") return `tier: ${tier}`;
  return `tier: soft` + (entry.score === undefined || entry.score === null ? "" : ` · score: ${entry.score}/10`);
}

function markdownRequirement(req, entry) {
  const lines = [`<a id="${anchor(req.id)}"></a>`, `### ${req.id} (${tierLabel(req, entry)})`, "", req.text, ""];
  if (entry.waiver) lines.push(`waiver: ${entry.waiver.status} — ${entry.waiver.rationale ?? ""}`, "");
  if (entry.links?.length) return [...lines, "| Address | Status | Commentary |", "|---|---|---|", ...entry.links.map(markdownLink), ""];
  return entry.waiver ? lines : [...lines, "_unlinked_", ""];
}

function markdownLink(link) {
  const address = addressId(link.doc, link.address);
  return `| [${address}](#addr-${anchor(address)}) | ${link.status} | ${link.commentary ?? ""} |`;
}

export function renderHtml(requirements, xref) {
  const entries = entryMap(xref);
  const forward = requirements.map((req) => htmlRequirement(req, entries.get(req.id) ?? {}));
  const reverse = [...reverseIndex(xref)].map(([address, ids]) => {
    const items = ids.map((id) => `<li><a href="#${escapeHtml(anchor(id))}">${escapeHtml(id)}</a></li>`).join("");
    return `<section id="addr-${escapeHtml(anchor(address))}"><h3>${escapeHtml(address)}</h3><ul>${items}</ul></section>`;
  });
  const body = ["<h1>Requirements References</h1>", "<h2>RFP to contract</h2>", ...forward, "<h2>Contract to RFP</h2>", ...reverse];
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Requirements References</title><style>${STYLE}</style><body>${body.join("\n")}</body></html>`;
}

function htmlRequirement(req, entry) {
  const parts = [`<section id="${escapeHtml(anchor(req.id))}" class="tier-${tierOf(req)}"><h3>${escapeHtml(req.id)} <small>(${escapeHtml(tierLabel(req, entry))})</small></h3><p>${escapeHtml(req.text)}</p>`];
  if (entry.waiver) parts.push(`<p class="waiver">${escapeHtml(entry.waiver.status)}: ${escapeHtml(entry.waiver.rationale ?? "")}</p>`);
  if (entry.links?.length) parts.push(htmlLinkTable(entry.links));
  else if (!entry.waiver) parts.push('<p class="unlinked">unlinked</p>');
  parts.push("</section>");
  return parts.join("");
}

function htmlLinkTable(links) {
  const rows = links.map((link) => {
    const address = addressId(link.doc, link.address);
    return `<tr><td><a href="#addr-${escapeHtml(anchor(address))}">${escapeHtml(address)}</a></td>` +
      `<td class="s-${escapeHtml(link.status)}">${escapeHtml(link.status)}</td><td>${escapeHtml(link.commentary ?? "")}</td></tr>`;
  });
  return `<table><tr><th>Address</th><th>Status</th><th>Commentary</th></tr>${rows.join("")}</table>`;
}
