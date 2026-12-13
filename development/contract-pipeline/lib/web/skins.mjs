import { EXIT, die } from "../common.mjs";
import { escapeHtml as h } from "../html.mjs";

export const SKINS = ["web", "legal", "plain"];
const LABEL = { web: "Web", legal: "Legal", plain: "Plain" };

export function parseSkins(spec) {
  const map = new Map();
  for (const pair of String(spec ?? "").split(",").filter((s) => s.trim())) {
    const [key, value] = pair.split("=").map((s) => s.trim());
    if (!key || !SKINS.includes(value)) die("--skins entry must be DOC=web|legal|plain, got '" + pair + "'", EXIT.USAGE);
    map.set(key.toLowerCase(), value);
  }
  return map;
}

export const skinOf = (model, key, fallback) => model.skins?.get(String(key).toLowerCase()) ?? fallback;

const SCRIPT = [
  "(()=>{const t=document.currentScript.previousElementSibling;const b=document.body;const k=\"skin:\"+t.dataset.doc;const all=" + JSON.stringify(SKINS) + ";",
  "const apply=(s)=>{for(const x of all)b.classList.toggle(\"skin-\"+x,x===s);for(const el of document.querySelectorAll(\"[data-skin-web]\"))el.media=s===\"web\"?\"all\":\"not all\";",
  "for(const n of t.querySelectorAll(\"button\"))n.classList.toggle(\"on\",n.dataset.skin===s);const id=decodeURIComponent(location.hash.slice(1));const el=id&&document.getElementById(id);if(el)el.scrollIntoView()};",
  "const keep=(err)=>err;let saved=null;try{saved=localStorage.getItem(k)}catch(err){keep(err)}apply(all.includes(saved)?saved:t.dataset.default);",
  "t.addEventListener(\"click\",(e)=>{const s=e.target.dataset&&e.target.dataset.skin;if(!s)return;apply(s);try{localStorage.setItem(k,s)}catch(err){keep(err)}})})();",
].join("");

export function skinToggle(docKey, skin) {
  const buttons = SKINS.map((s) => '<button type="button" data-skin="' + s + '"' + (s === skin ? ' class="on"' : "") + ">" + LABEL[s] + "</button>").join("");
  return '<span class="skin-tog" role="group" aria-label="Skin" data-doc="' + h(docKey) + '" data-default="' + skin + '">' + buttons + "</span><script>" + SCRIPT + "<\/script>";
}

export const SKIN_CSS = [
  ".skin-legal .web-only,.skin-plain .web-only{display:none!important}",
  ".skin-legal .doc-body :is(h1,h2,h3),.skin-legal .legal :is(h1,h2,h3){font-family:inherit;color:inherit}",
  "@media print{.web-only,nav.top,.xw-nav,.skin-tog,.view-tog,.view-bar,.crumbs,.screen-only{display:none!important}body{background:#fff!important}}",
  ".skin-tog{display:inline-flex;border:1px solid #c9ccd1;border-radius:999px;overflow:hidden;vertical-align:middle}.skin-tog button{border:0;background:none;padding:2px 10px;font:600 12px/1.6 ui-sans-serif,system-ui,sans-serif;cursor:pointer;color:#33415c}.skin-tog button.on{background:#24364f;color:#fff}",
  ".skin-web .legal.doc-body{max-width:820px;margin:1rem auto 3rem;background:#fff;color:#161616;border:1px solid #e6e6e6;border-radius:14px;padding:28px 32px 36px;font:15.5px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}",
  ".skin-web .legal.doc-body h2{font-size:1.12rem;margin:1.6rem 0 .6rem;padding-top:.6rem;border-top:1px solid #e6e6e6;color:#0f172a}.skin-web .legal.doc-body h3,.skin-web .legal.doc-body .subhead{font-weight:700;color:#0f766e}",
  ".skin-web .legal.doc-body .mast-title{font-weight:800;font-size:1.05em}.skin-web .legal.doc-body ul{padding-left:1.4rem}.skin-web .legal.doc-body p{margin:0 0 .8rem}",
  "body.skin-legal{background:#e9e7e2}.skin-legal .doc-body{background:#fff;color:#000;max-width:52rem;margin:1.2rem auto 3rem;padding:3.6rem 4.2rem 4.4rem;box-shadow:0 1px 3px rgba(0,0,0,.12),0 8px 28px rgba(0,0,0,.08);font:15.5px/1.6 Georgia,\"Times New Roman\",serif}",
  ".skin-legal .doc-body h1{font-size:1.35rem;text-align:center;margin:0 0 .6rem}.skin-legal .doc-body h2{font-size:1.02rem;text-transform:uppercase;letter-spacing:.03em;margin:2rem 0 .6rem}.skin-legal .doc-body h3{font-size:1rem;margin:1.2rem 0 .4rem}",
  ".skin-legal .doc-body table{border-collapse:collapse;width:100%;font-size:.84em;margin:.6rem 0}.skin-legal .doc-body th,.skin-legal .doc-body td{border:1px solid #b9b9b9;padding:4px 6px;text-align:left;vertical-align:top}",
  ".skin-legal .doc-body pre{font-size:11.5px;white-space:pre-wrap;overflow-x:auto}.skin-legal .doc-body ul{list-style:none;padding-left:1.4rem}.skin-legal .doc-body svg,.skin-legal .doc-body img{max-width:100%;height:auto}",
  "body.skin-plain{background:#fff!important}.skin-plain .doc-body{max-width:88ch;margin:1rem auto 3rem;padding:0 1rem}",
  ".skin-plain .doc-body,.skin-plain .doc-body *{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace!important;font-size:13.5px!important;line-height:1.6!important;color:#111!important;background:transparent!important;box-shadow:none!important;border-radius:0!important;text-transform:none!important;letter-spacing:0!important;text-align:left!important}",
  ".skin-plain .doc-body h1,.skin-plain .doc-body h2,.skin-plain .doc-body h3{font-weight:700!important;margin:1.4em 0 .5em!important;border:0!important;padding:0!important}.skin-plain .doc-body h1::before{content:\"# \"}.skin-plain .doc-body h2::before{content:\"## \"}.skin-plain .doc-body h3::before{content:\"### \"}",
  ".skin-plain .doc-body table,.skin-plain .doc-body th,.skin-plain .doc-body td,.skin-plain .doc-body div,.skin-plain .doc-body section,.skin-plain .doc-body article{border:0!important;padding:0 1ch 0 0!important;margin-left:0!important;max-width:none!important}.skin-plain .doc-body svg,.skin-plain .doc-body img{max-width:100%;height:auto}",
].join("\n");
