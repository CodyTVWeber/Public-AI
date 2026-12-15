export const BROWSE_SCRIPT = [
  "(()=>{",
  'const items=[...document.querySelectorAll(".bi")];const q=document.getElementById("bq");const out=document.getElementById("bn");const sel={};for(const b of document.querySelectorAll("[data-group]"))sel[b.dataset.group]="all";',
  'const ok=(el,terms)=>Object.keys(sel).every((g)=>sel[g]==="all"||(el.dataset[g]??"").split(" ").includes(sel[g]))&&terms.every((t)=>el.dataset.text.includes(t));',
  'const run=()=>{const terms=q.value.toLowerCase().split(/\\s+/).filter(Boolean);let n=0;for(const el of items){const show=ok(el,terms);el.hidden=!show;n+=show?1:0}out.textContent=n};',
  'for(const b of document.querySelectorAll("[data-group]"))b.addEventListener("click",()=>{sel[b.dataset.group]=b.dataset.filter;for(const x of document.querySelectorAll("[data-group=\\""+b.dataset.group+"\\"]"))x.classList.toggle("on",x===b);run()});',
  'q.addEventListener("input",run);run();',
  'const reveal=()=>{const el=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(el){el.hidden=false;el.scrollIntoView()}};addEventListener("hashchange",reveal);reveal();',
  "})();",
].join("");
