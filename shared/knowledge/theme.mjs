export const DARK_CSS = `@media (prefers-color-scheme:dark){:root{--fg:#e6eaf0;--muted:#9aa6b6;--bg:#12161c;--card:#1a2029;--line:#2c3542;--hardbg:#3a1714;--hard:#ff8a80;--softbg:#3a3010;--soft:#ffd666;--okbg:#10301f;--ok:#6fe0a5;--link:#8ab4ff}}\n`;

export const TOKENS_CSS = ":root{--fg:#1d2430;--muted:#5d6b7e;--bg:#fbfcfd;--card:#fff;--line:#dde3ea;--hard:#b42318;--hardbg:#fdecea;--soft:#7a5a00;--softbg:#fff6d6;--ok:#067647;--okbg:#e7f6ee;--link:#1f5fbf}";

const BASE = [
  "*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--fg);background:var(--bg)}",
  "main{max-width:1100px;margin:0 auto;padding:1rem 1.25rem 3rem}main.wide{max-width:1300px}a{color:var(--link)}code{font-size:.92em}",
  "h1{font-size:1.75rem;line-height:1.25;margin:.4rem 0 .6rem}h2{font-size:1.2rem;margin:1.6rem 0 .5rem}",
  ".crumbs,.muted{color:var(--muted);font-size:.9em}.crumbs a{color:var(--muted)}.lede{color:var(--muted);margin:0 0 1rem}",
  ".kicker{font-size:.72em;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--ok)}",
  "[hidden]{display:none!important}:target{outline:3px solid var(--link);outline-offset:2px}",
].join("\n");

const NAV = [
  "nav.top{position:sticky;top:0;display:flex;gap:.2rem 1rem;flex-wrap:wrap;padding:.6rem 1.25rem;background:var(--card);border-bottom:1px solid var(--line);z-index:3}",
  "nav.top a{font-weight:600;text-decoration:none;padding:.1rem 0;border-bottom:2px solid transparent}nav.top a.active{border-bottom-color:var(--link)}",
  "nav.top a.nav-x{margin-left:auto;font-weight:500;color:var(--muted)}",
].join("\n");

const BADGES = [
  ".badge{display:inline-block;padding:.05rem .5rem;font-size:.75em;font-weight:700;letter-spacing:.03em;white-space:nowrap;border-radius:999px;border:1px solid currentColor;vertical-align:middle}",
  ".badge.ok{color:var(--ok);background:var(--okbg)}.badge.bad{color:var(--hard);background:var(--hardbg)}.badge.warn{color:var(--soft);background:var(--softbg)}.badge.quiet{color:var(--muted)}",
].join("\n");

const CARDS = [
  ".card,.panel{background:var(--card);border:1px solid var(--line);border-radius:.5rem;padding:.75rem 1rem;margin:.75rem 0}",
  ".panel.ok{border-left:3px solid var(--ok)}.panel.bad{border-left:3px solid var(--hard)}.panel.warn{border-left:3px solid var(--soft)}",
  ".stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:.6rem;margin:1rem 0}",
  ".stat{display:block;background:var(--card);border:1px solid var(--line);border-radius:.5rem;padding:.6rem .8rem;color:inherit;text-decoration:none}",
  "a.stat:hover{border-color:var(--link)}.stat b{display:block;font-size:1.4em}.stat span{color:var(--muted);font-size:.85em}",
  ".entries{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:1rem;margin:1rem 0}",
  ".entry{display:flex;flex-direction:column;gap:.4rem;min-height:11rem;padding:1.2rem 1.3rem 1rem;background:var(--card);border:1px solid var(--line);border-top:4px solid var(--fg);border-radius:.35rem;color:var(--fg);text-decoration:none;box-shadow:0 1px 2px rgba(0,0,0,.05)}",
  ".entry:hover{box-shadow:0 6px 18px rgba(0,0,0,.1)}.entry strong{font:600 1.1rem/1.3 Georgia,\"Times New Roman\",serif}",
  ".entry .excerpt{color:var(--muted);font:14px/1.5 Georgia,serif;flex:1}.entry .go{font-weight:600;color:var(--link);font-size:.9em}",
  ".quiet-link{margin:1.6rem 0 0;color:var(--muted);font-size:.9em}.quiet-link a{color:var(--muted)}",
  ".empty{padding:1.2rem;text-align:center;color:var(--muted);border:1px dashed var(--line);border-radius:.5rem}",
].join("\n");

const FILTERS = [
  ".filters{display:flex;gap:.4rem;flex-wrap:wrap;align-items:center;margin:.6rem 0}",
  ".filters button,.filters a.pill{border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:999px;padding:.2rem .7rem;cursor:pointer;font:inherit;font-size:.9em;text-decoration:none}",
  ".filters button.on,.filters a.pill.on{background:var(--link);border-color:var(--link);color:#fff}",
  ".search{width:100%;max-width:34rem;padding:.5rem .7rem;border:1px solid var(--line);border-radius:.4rem;font:inherit;background:var(--card);color:var(--fg)}",
].join("\n");

const TABLES = [
  "table{width:100%;border-collapse:collapse;background:var(--card)}th,td{border-bottom:1px solid var(--line);padding:.4rem .6rem;text-align:left;vertical-align:top}",
  "th{background:var(--card);font-size:.85em;color:var(--muted)}.table-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:.5rem;margin:.75rem 0}",
  ".matrix th.col{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap;text-align:left;vertical-align:bottom;max-height:12rem}",
  ".matrix td.zero{color:var(--line);text-align:center}.matrix td.hit{background:var(--okbg)}.matrix td.hit.bad{background:var(--hardbg)}",
  ".matrix tr:hover td,.matrix tr:hover th{background:rgba(31,95,191,.06)}.matrix th.row{font-weight:600;white-space:nowrap}",
  ".chip{display:inline-block;margin:.1rem .25rem .1rem 0;padding:0 .45rem;border:1px solid var(--line);border-radius:.3rem;background:var(--card);font-size:.82em;text-decoration:none;white-space:nowrap}",
  ".chip:hover{border-color:var(--link)}.matrix .total{font-weight:700;text-align:right;color:var(--muted)}",
  "dl.facts{display:grid;grid-template-columns:auto 1fr;gap:.2rem .9rem}dl.facts dt{color:var(--muted);font-size:.85em;font-weight:600}dl.facts dd{margin:0}",
  "ul.backrefs{list-style:none;padding:0}ul.backrefs li{padding:.5rem .8rem;margin:.4rem 0;background:var(--card);border:1px solid var(--line);border-left:3px solid var(--link);border-radius:.3rem}",
].join("\n");

const PRINT = "@media print{nav.top,.filters,.search,.nav-x{display:none!important}body{background:#fff;color:#000}main{max-width:none;padding:0}.entry,.panel,.card,.stat{box-shadow:none;break-inside:avoid}a{color:inherit}}";

export const THEME_CSS = [TOKENS_CSS, DARK_CSS, BASE, NAV, BADGES, CARDS, FILTERS, TABLES, PRINT].join("\n");
