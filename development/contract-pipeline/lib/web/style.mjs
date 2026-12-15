import { MARKER_CSS } from "./markers.mjs";
import { SKIN_CSS } from "./skins.mjs";
import { COMPANION_CSS } from "./companion.mjs";
import { REF_CSS } from "../../../../shared/knowledge/ref-ui.mjs";

const DARK = `@media (prefers-color-scheme:dark){:root{--fg:#e6eaf0;--muted:#9aa6b6;--bg:#12161c;--card:#1a2029;--line:#2c3542;--hardbg:#3a1714;--hard:#ff8a80;--softbg:#3a3010;--soft:#ffd666;--okbg:#10301f;--ok:#6fe0a5;--link:#8ab4ff}}\n`;
export const CSS = `:root{--fg:#1d2430;--muted:#5d6b7e;--bg:#fbfcfd;--card:#fff;--line:#dde3ea;--hard:#b42318;--hardbg:#fdecea;--soft:#7a5a00;--softbg:#fff6d6;--ok:#067647;--okbg:#e7f6ee;--link:#1f5fbf}
${DARK}*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--fg);background:var(--bg)}
main{max-width:1100px;margin:0 auto;padding:1rem 1.25rem 3rem}a{color:var(--link)}code{font-size:.92em}
nav.top{position:sticky;top:0;display:flex;gap:1rem;flex-wrap:wrap;padding:.6rem 1.25rem;background:var(--card);border-bottom:1px solid var(--line);z-index:2}
nav.top a{font-weight:600;text-decoration:none}.crumbs,.muted,.pager{color:var(--muted);font-size:.9em}
.badge,.state,.ls{display:inline-block;padding:0 .2rem;font-size:.8em;font-weight:700;letter-spacing:.03em;white-space:nowrap;background:none;border:0}
.badge.hard{color:var(--hard)}.badge.soft{color:var(--muted)}
.st-linked,.ls-covered{color:var(--ok)}.st-waived,.ls-na,.ls-deferred,.ls-partial{color:var(--muted)}.st-unlinked,.dangling{color:var(--hard)}
.req,.clause,.card{background:var(--card);border:1px solid var(--line);border-radius:.5rem;padding:.75rem 1rem;margin:.75rem 0}
.req.tier-hard{border-left:3px solid var(--hard)}.req.tier-soft{border-left:3px solid var(--line)}
.req header{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center}.lead{color:var(--muted)}.comment{color:var(--muted);margin:.2rem 0 .4rem}
.links,.backrefs{padding-left:1.1rem}.backrefs li{margin:.35rem 0}.waiver{background:var(--softbg);padding:.4rem .6rem;border-radius:.3rem}
.warning{color:var(--hard);font-weight:600;margin:.3rem 0}
.verdict{font-size:.7em;vertical-align:middle}.verdict.pass{color:var(--ok)}.verdict.fail{color:var(--hard)}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:.6rem;margin:1rem 0}.stat{background:var(--card);border:1px solid var(--line);border-radius:.5rem;padding:.6rem .8rem}.stat b{display:block;font-size:1.3em}.stat span{color:var(--muted);font-size:.85em}
table{width:100%;border-collapse:collapse;background:var(--card)}th,td{border-bottom:1px solid var(--line);padding:.4rem .5rem;text-align:left;vertical-align:top}th{position:sticky;top:2.6rem;background:var(--card)}
.filters{display:flex;gap:.4rem;flex-wrap:wrap;align-items:center;margin:.75rem 0}.filters button{border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:.3rem;padding:.25rem .6rem;cursor:pointer}.filters button.on{background:var(--link);color:#fff}.filters input{padding:.3rem .5rem;min-width:220px}
blockquote{margin:.4rem 0;padding:.4rem .75rem;border-left:3px solid var(--line);color:var(--muted)}pre{white-space:pre-wrap;font-size:.85em}
.layer{color:var(--muted)}.clause-text p{margin:.4rem 0}:target{outline:3px solid var(--link);outline-offset:2px}
[hidden]{display:none!important}main.wide{max-width:1300px}
.skin-legal .legal{max-width:52rem;margin:0 auto;font-family:Georgia,"Times New Roman",serif;font-size:16.5px;line-height:1.65}
.skin-legal .legal h2{font-size:1.35em;margin:2.4rem 0 .6rem;padding-bottom:.25rem;border-bottom:2px solid var(--fg);text-transform:uppercase;letter-spacing:.03em}
.skin-legal .legal h3{font-size:1.08em;margin:1.6rem 0 .4rem}.skin-legal .legal .addr{font-variant-numeric:tabular-nums;margin-right:.4rem}
.skin-legal .legal .clause{background:none;border:0;border-radius:0;padding:0;margin:1rem 0;scroll-margin-top:3.5rem}.skin-legal .legal .clause-text p{margin:.35rem 0;text-align:justify}
.skin-legal .legal .req{scroll-margin-top:3.5rem}.skin-legal .legal .req .text{font-size:1.02em;margin:.4rem 0}
.skin-legal .legal .backrefs{list-style:none;padding:.4rem .7rem;margin:.5rem 0;background:var(--card);border:1px solid var(--line);border-left:3px solid var(--link);border-radius:.3rem;font-family:system-ui,sans-serif;font-size:.82em;line-height:1.4}
.skin-legal .legal .fulfills{font-family:system-ui,sans-serif;font-size:.78em;color:var(--muted);margin:.5rem 0 0;text-transform:uppercase;letter-spacing:.04em}
.view-bar{position:sticky;top:2.6rem;z-index:1;display:flex;gap:1rem;flex-wrap:wrap;align-items:flex-start;background:var(--bg);padding:.5rem 0;border-bottom:1px solid var(--line)}
.view-bar select{padding:.3rem;max-width:100%}.jump summary{cursor:pointer;font-weight:600}.jump div{display:flex;gap:.3rem .8rem;flex-wrap:wrap;padding:.4rem 0;max-width:46rem}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:.6rem;margin:1rem 0}.tile{display:block;padding:.8rem 1rem;background:var(--card);border:1px solid var(--line);border-radius:.5rem;font-weight:600;text-decoration:none}
.skin-legal .legal .num{font-weight:700;margin-right:.45rem;font-variant-numeric:tabular-nums}.skin-legal .legal ul{padding-left:1.6rem}.skin-legal .legal p{margin:.5rem 0}
.tbl{font:12.5px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--card);border:1px solid var(--line);padding:.5rem .7rem;overflow-x:auto;white-space:pre;margin:.6rem 0}
tr:target{outline:3px solid var(--link)}
@media (max-width:640px){th{position:static}.matrix td:nth-child(4){display:none}}
nav.top .nav-x{margin-left:auto;font-weight:500;color:var(--muted)}.req-anchor{scroll-margin-top:6.5rem}.req-anchor:target{outline:none}:is(p,li,h2,h3):has(> .req-anchor:target){outline:3px solid var(--link);outline-offset:4px;border-radius:3px;background:rgba(37,99,235,.06)}.xr-line{margin:.1rem 0}
body.skin-legal.rfp-page{background:#e9e7e2;color:#000}body.skin-legal.rfp-page main{max-width:1180px}body.skin-legal.rfp-page .view-bar{background:#e9e7e2}
.skin-legal .doc-body.rfp-paper{background:#fff;color:#000;max-width:51rem;margin:1.2rem auto 3rem 4%;padding:4.2rem 4.6rem 5rem;box-shadow:0 1px 3px rgba(0,0,0,.12),0 8px 28px rgba(0,0,0,.08);font:15px/1.5 Arial,"Helvetica Neue",Helvetica,"Liberation Sans",sans-serif}
.skin-legal .doc-body.rfp-paper p{margin:0 0 .85rem;text-align:left}.skin-legal .doc-body.rfp-paper .mast,.skin-legal .doc-body.rfp-paper .mast-title{margin:0 0 .15rem}.skin-legal .doc-body.rfp-paper .mast-title{font-weight:700;margin-bottom:.9rem}
.skin-legal .doc-body.rfp-paper .mast-rule{border:0;border-top:1px solid #9a9a9a;margin:2.2rem 0 1.6rem}
.skin-legal .doc-body.rfp-paper h2{font:700 15px/1.4 Arial,Helvetica,sans-serif;text-transform:none;letter-spacing:0;border:0;margin:1.7rem 0 .8rem;padding:0;scroll-margin-top:6.5rem}
.skin-legal .doc-body.rfp-paper h3,.skin-legal .doc-body.rfp-paper .subhead{font:700 15px/1.4 Arial,Helvetica,sans-serif;margin:1.1rem 0 .7rem}
.skin-legal .doc-body.rfp-paper ul{list-style:none;padding-left:2.1rem;margin:0 0 .9rem}.skin-legal .doc-body.rfp-paper li{position:relative;margin:0 0 .7rem;padding-left:1.6rem}.skin-legal .doc-body.rfp-paper li::before{content:"•";position:absolute;left:0}
.skin-legal .doc-body.rfp-paper .ol-item{padding-left:2.1rem}
@media (max-width:900px){.skin-legal .doc-body.rfp-paper{margin:1rem auto;padding:2rem 1.4rem}}
.lib-head{margin:2.2rem 0 1.4rem}.lib-head h1{font:600 2rem/1.2 Georgia,"Times New Roman",serif;margin:0 0 .3rem}.lib-head p{color:var(--muted);margin:0}
.library{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:1.1rem}
.book{display:flex;flex-direction:column;gap:.45rem;min-height:15rem;padding:1.4rem 1.4rem 1.2rem;background:var(--card);border:1px solid var(--line);border-top:4px solid #24364f;border-radius:.35rem;color:var(--fg);text-decoration:none;box-shadow:0 1px 2px rgba(0,0,0,.05)}
.book:hover{box-shadow:0 6px 18px rgba(0,0,0,.1)}.book .kicker{font-size:.72em;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#0f766e}
.book strong{font:600 1.15rem/1.3 Georgia,"Times New Roman",serif}.book .excerpt{color:var(--muted);font:14px/1.5 Georgia,serif;flex:1}.book .read{font-weight:600;color:var(--link);font-size:.9em}
.quiet-link{margin:2.4rem 0 0;color:var(--muted);font-size:.85em}.quiet-link a{color:var(--muted)}

`;
const REQUIREMENT_REF_CSS = ".bi.tier-hard{border-left:3px solid var(--hard)}.bi.tier-soft{border-left:3px solid var(--line)}.bi-row a.cite{color:var(--hard)}.bi-row a.met{color:var(--ok)}.bi-row a.open{color:var(--hard)}";
export const FULL_CSS = CSS + MARKER_CSS + "\n" + SKIN_CSS + "\n" + COMPANION_CSS + "\n" + REF_CSS + "\n" + REQUIREMENT_REF_CSS;
export const siteCss = (theme) => (theme ? FULL_CSS.replace(DARK, "") : FULL_CSS);
