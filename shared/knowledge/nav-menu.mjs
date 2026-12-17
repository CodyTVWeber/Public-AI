export const MENU_CSS = [
  "details.menu{position:relative}",
  "details.menu summary{display:inline-flex;align-items:center;gap:.6rem;list-style:none;cursor:pointer;font-weight:600;padding:.1rem .2rem}",
  "details.menu summary::-webkit-details-marker{display:none}",
  "details.menu .bars{font-size:1.4rem;line-height:1}",
  "details.menu ul{position:absolute;top:100%;left:0;min-width:12rem;margin:.4rem 0 0;padding:.3rem;list-style:none;background:var(--card);border:1px solid var(--line);border-radius:.5rem;box-shadow:0 6px 18px rgba(0,0,0,.12)}",
  "nav.top details.menu li a{display:block;padding:.45rem .7rem;border-bottom:0;border-radius:.3rem}",
  "nav.top details.menu li a.active{background:var(--link);color:#fff}",
].join("\n");

export function menuHtml(views) {
  const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const item = (view) => `<li><a data-view="${escape(view.id)}" href="${escape(view.href)}">${escape(view.label)}</a></li>`;
  return `<details class="menu"><summary aria-label="Menu"><span class="bars" aria-hidden="true">☰</span><span class="here"></span></summary><ul>${views.map(item).join("")}</ul></details>`;
}
