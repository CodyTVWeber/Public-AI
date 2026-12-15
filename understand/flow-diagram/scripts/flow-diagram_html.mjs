import { FONT, GAP, MANUAL } from "./flow-diagram_style.mjs";
import { escapeXml } from "./flow-diagram_text.mjs";

export function renderHtml(spec, svgs) {
  const title = escapeXml(spec.title ?? "Flows");
  const toc = spec.flows.length > 1 ? `<nav><ol>\n${spec.flows.map(tocItem).join("\n")}\n</ol></nav>\n` : "";
  const sections = spec.flows.map((flow, i) => sectionHtml(flow, svgs[i]));
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n<style>${htmlStyle()}</style>\n</head>\n<body>\n<h1>${title}</h1>\n${toc}${sections.join("\n")}\n</body>\n</html>\n`;
}

function tocItem(flow) {
  return `<li><a href="#${escapeXml(flow.id)}">${escapeXml(flow.title ?? flow.id)}</a></li>`;
}

function sectionHtml(flow, svg) {
  const desc = flow.description ? `<p class="desc">${escapeXml(flow.description)}</p>\n` : "";
  const steps = `<ol class="steps">\n${flow.edges.map((edge) => stepHtml(flow, edge)).join("\n")}\n</ol>\n`;
  const notes = flow.notes?.length ? `<ul class="notes">\n${flow.notes.map((n) => `<li>${escapeXml(n)}</li>`).join("\n")}\n</ul>\n` : "";
  return `<section id="${escapeXml(flow.id)}">\n${desc}${svg}${steps}${notes}</section>`;
}

function stepHtml(flow, edge) {
  const name = (id) => escapeXml(flow.nodes.find((n) => n.id === id).label);
  const tags = `${edge.manual ? ' <span class="tag manual">MANUAL</span>' : ""}${edge.gap ? ' <span class="tag">GAP</span>' : ""}`;
  const note = edge.note ? ` <span class="note">${escapeXml(edge.note)}</span>` : "";
  return `<li>${name(edge.from)} &rarr; ${name(edge.to)}: ${escapeXml(edge.label)}${tags}${note}</li>`;
}

function htmlStyle() {
  return `body{margin:24px;background:#ffffff;color:#000000;font-family:${FONT};line-height:1.45}h1{font-size:22px}nav ol{margin:0 0 28px;padding-left:22px}section{margin:0 0 36px;overflow-x:auto}.desc{max-width:940px;margin:0 0 8px}.steps,.notes{max-width:940px;margin:8px 0 0;font-size:14px}.notes{font-size:13px;color:#333333}.tag{font-size:11px;font-weight:bold;color:#ffffff;padding:1px 5px;border-radius:3px;background:${GAP}}.tag.manual{background:${MANUAL}}.note{color:#333333}a{color:#000000}`;
}
