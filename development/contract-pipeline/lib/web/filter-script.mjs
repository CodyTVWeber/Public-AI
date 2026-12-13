export const FILTER_SCRIPT = [
  "(()=>{",
  'const rows=[...document.querySelectorAll("table.matrix tbody tr")];const q=document.getElementById("q");let f="all";',
  "const match=(r)=>f===\"all\"||r.dataset.tier===f||r.dataset.state===f||r.dataset.docs.split(\" \").includes(f);",
  'const show=()=>{const t=q.value.toLowerCase();let n=0;for(const r of rows){const ok=match(r)&&r.dataset.text.includes(t);r.hidden=!ok;n+=ok?1:0}document.getElementById("n").textContent=n};',
  'const buttons=[...document.querySelectorAll("[data-filter]")];',
  'buttons.forEach((b)=>b.addEventListener("click",()=>{f=b.dataset.filter;buttons.forEach((x)=>x.classList.toggle("on",x===b));show()}));',
  'q.addEventListener("input",show);show();',
  'const reveal=()=>{const el=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(!el)return;if(el.hidden){q.value="";buttons[0].click()}el.scrollIntoView()};',
  'addEventListener("hashchange",reveal);reveal()',
  "})();",
].join("");
