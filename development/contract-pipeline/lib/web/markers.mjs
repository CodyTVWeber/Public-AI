import { escapeHtml as h } from "../html.mjs";

export const MARKER_STYLES = ["a", "b", "c"];
export const DEFAULT_MARKER = "c";
const VISIBLE = 5;

export function markerStyle(value) {
  const style = String(value ?? DEFAULT_MARKER).toLowerCase();
  return MARKER_STYLES.includes(style) ? style : null;
}

const lead = (l) => (l.gloss ? '<span class="xr-gloss">' + h(l.gloss) + '</span><span class="xr-dot"> · </span>' : "");
const dests = (l) => (l.dests?.length ? '<span class="xr-dot">: </span>' + l.dests.map(h).join('<span class="xr-dot">, </span>') : "");
const inner = (l) => lead(l) + h(l.id) + dests(l);
const link = (l) => '<a class="xr' + (l.kind ? " xr-" + l.kind : "") + '" href="' + h(l.href) + '"' + (l.title ? ' title="' + h(l.title) + '"' : "") + ">" + inner(l) + "</a>";

export function markerHtml(links) {
  if (links.length === 0) return "";
  const shown = links.slice(0, VISIBLE).map(link).join('<span class="xr-sep"></span>');
  const rest = links.slice(VISIBLE).map(link).join('<span class="xr-sep"></span>');
  const more = rest ? '<details class="xr-more"><summary>+' + (links.length - VISIBLE) + "</summary>" + rest + "</details>" : "";
  return '<span class="xr-refs">' + shown + more + "</span>";
}

export const MARKER_CSS = [
  ".xr-refs .xr-gloss{font-weight:700}",
  ".xr-refs a.xr-hard{color:#b42318!important}.xr-refs a.xr-met{color:#067647!important}.xr-refs a.xr-soft{color:#6b6f76!important}",
  ".xr-refs{font:500 11.5px/1.35 ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif;color:#6b6f76;font-style:normal;text-transform:none;letter-spacing:0;text-align:left}",
  ".xr-refs a.xr{color:inherit;text-decoration:none;border-bottom:1px dotted #a3a7ad}.xr-refs a.xr:hover,.xr-refs a.xr:focus{color:#1f5fbf;border-bottom:1px solid #1f5fbf}",
  ".xr-more{display:inline-block}.xr-more summary{display:inline;cursor:pointer;color:#1f5fbf;list-style:none}.xr-more summary::-webkit-details-marker{display:none}.xr-more[open] summary{display:none}",
  ".mk-a .xr-refs{display:inline-block;margin-left:.6em;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px}",
  ".mk-a .xr-refs::before{content:\"[\"}.mk-a .xr-refs::after{content:\"]\"}.mk-a .xr-sep::before,.mk-a .xr-more::before{content:\" · \"}",
  ".mk-b p,.mk-b li,.mk-b h2,.mk-b h3,.mk-b [data-address],.mk-b .clause{position:relative}",
  ".mk-b .xr-refs{position:absolute;top:.2em;left:calc(100% + 2.6rem);width:10.5rem;padding-left:.55rem;border-left:2px solid #d9d4c7}",
  ".mk-b .xr-sep::before,.mk-b .xr-more::before{content:\" · \"}",
  ".mk-c .xr-refs{display:inline;margin-left:.3em;font-family:inherit;font-size:.8em;font-style:italic;font-variant:small-caps;letter-spacing:.02em}",
  ".mk-c .xr-refs::before{content:\"(\"}.mk-c .xr-refs::after{content:\")\"}.mk-c .xr-sep::before,.mk-c .xr-more::before{content:\"; \"}",
  "@media (max-width:1180px){.mk-b .xr-refs{position:static;display:block;width:auto;margin:.15rem 0 0;padding:0;border:0;text-align:right}}",
].join("\n");
