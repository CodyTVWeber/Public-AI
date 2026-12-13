import { h } from "./layout.mjs";

export const VIEW_SCRIPT = [
  "(()=>{",
  'const sel=document.getElementById("view");const secs=[...document.querySelectorAll(".doc-sec")];',
  'const apply=(v)=>{for(const s of secs)s.hidden=!(v==="all"||s.dataset.sec===v)};',
  'const reveal=()=>{const id=decodeURIComponent(location.hash.slice(1));const el=id?document.getElementById(id):null;if(!el)return;const w=el.closest(".doc-sec");if(w&&w.hidden){sel.value="all";apply("all")}el.scrollIntoView()};',
  'sel.addEventListener("change",()=>{apply(sel.value);sel.scrollIntoView()});',
  'for(const l of document.querySelectorAll(".jump a"))l.addEventListener("click",()=>setTimeout(reveal,0));',
  'addEventListener("hashchange",reveal);reveal()',
  "})();",
].join("");

export function viewToolbar(entries) {
  const options = entries.map((e) => `<option value="${h(e.value)}">${h(e.label)}</option>`).join("");
  const jumps = entries.map((e) => `<a href="#${h(e.target)}">${h(e.label)}</a>`).join("");
  return [
    '<div class="view-bar"><label>Section view <select id="view">',
    `<option value="all" selected>Full continuous document (all sections)</option>${options}</select></label>`,
    `<details class="jump"><summary>Jump to section</summary><div>${jumps}</div></details></div>`,
    `<script>${VIEW_SCRIPT}<\/script>`,
  ].join("");
}
