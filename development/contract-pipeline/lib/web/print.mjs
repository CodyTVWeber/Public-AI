import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const CANDIDATES = ["google-chrome-stable", "google-chrome", "chromium", "chromium-browser"];
const HEADLESS_MS = 120000;
const quote = (s) => '"' + String(s).replace(/["\\]/g, "\\$&").replace(/\s+/g, " ") + '"';

export const PRINT_CSS = [
  "@page{size:Letter;margin:.85in .9in .95in}",
  "@media print{",
  ".xr-refs{font-size:7.5pt!important;color:#555!important}.xr-refs a{color:#555!important;border:0!important}.xr-more>summary{display:none!important}.xr-more::details-content{display:inline!important;content-visibility:visible!important}",
  ".xw-nav,.skin-tog,nav.top,.view-bar,.crumbs,.screen-only,.web-only,.view-tog{display:none!important}",
  "html,body{background:#fff!important}main,article{margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;max-width:none!important}",
  "table,pre,figure,svg,img,blockquote,.scrollx,tr,.sigblock,.sigparty{break-inside:avoid;page-break-inside:avoid}",
  "h1,h2,h3,h4{break-after:avoid;page-break-after:avoid}p,li{orphans:3;widows:3}",
  ".scrollx{overflow:visible!important}table{width:100%!important;font-size:8.5pt!important}pre{white-space:pre!important;overflow:visible!important}",
  "a{color:inherit!important;text-decoration:none!important}",
  "}",
].join("\n");

const PAGE_NUMBERS = '@page{@bottom-center{content:"Page " counter(page) " of " counter(pages);font:9pt Georgia,serif;color:#555}}\n';
const PRINT_WIDTH_PT = 480;

export function preFontPt(html) {
  const blocks = [...html.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/gi, "x"));
  const longest = Math.max(0, ...blocks.flatMap((b) => b.split("\n").map((l) => l.length)));
  return longest ? Math.min(8.5, Math.floor((10 * PRINT_WIDTH_PT) / (0.6 * longest)) / 10) : 8.5;
}

const ownsPageNumbers = (html) => html.replace(/<style[^>]*media="not all"[^>]*>[\s\S]*?<\/style>/g, "").includes("counter(pages)");

export function printHtml(html, { header = "", pageNumbers = true } = {}) {
  const running = (header ? "@page{@top-right{content:" + quote(header) + ";font:8.5pt Georgia,serif;color:#555}}\n" : "") + (pageNumbers && !ownsPageNumbers(html) ? PAGE_NUMBERS : "") + "@media print{pre{font-size:" + preFontPt(html) + "pt!important}}\n";
  const clean = html.replace(/<span data-xref-slot="[^"]*"><\/span>/g, "");
  const style = "<style>\n" + running + PRINT_CSS + "\n</style>\n";
  return clean.includes("</head>") ? clean.replace("</head>", style + "</head>") : style + clean;
}

const chromeByHint = new Map();

export function findChrome(preferred) {
  const hint = preferred || process.env.CHROME || "";
  if (chromeByHint.has(hint)) return chromeByHint.get(hint);
  const list = [preferred, process.env.CHROME, ...CANDIDATES].filter(Boolean);
  const bin = list.find((name) => spawnSync(name, ["--version"], { encoding: "utf8" }).status === 0) ?? null;
  chromeByHint.set(hint, bin);
  return bin;
}

export function renderPdf({ input, output, header, chrome, pageNumbers = true }) {
  return runPrepared(chrome, preparePrint({ input, output, header, pageNumbers }));
}

export function renderPdfs(chrome, specs) {
  const jobs = specs.map(preparePrint);
  const script = jobs.map((job) => shQuote(chrome) + " " + job.args.map(shQuote).join(" ") + " &").join("\n") + "\nwait";
  spawnSync("bash", ["-c", script], { encoding: "utf8", timeout: HEADLESS_MS });
  const results = jobs.map((job) => ({ ok: printedPdf(job.output) }));
  jobs.forEach(cleanupPrint);
  return results;
}

function runPrepared(chrome, job) {
  try {
    const run = spawnSync(chrome, job.args, { encoding: "utf8", timeout: HEADLESS_MS });
    return { ok: printedPdf(job.output), stderr: run.stderr ?? "" };
  } finally {
    cleanupPrint(job);
  }
}

function preparePrint({ input, output, header, pageNumbers = true }) {
  const source = resolve(input);
  const stamp = process.pid + "-" + basename(source) + "-" + Math.random().toString(16).slice(2, 8);
  const temp = join(dirname(source), ".print-" + stamp);
  writeFileSync(temp, printHtml(readFileSync(source, "utf8"), { header, pageNumbers }));
  const dir = mkdtempSync(join(tmpdir(), "contract-print-"));
  const dest = resolve(output);
  const args = ["--headless=new", "--no-sandbox", "--disable-gpu", "--user-data-dir=" + dir, "--no-pdf-header-footer", "--print-to-pdf=" + dest, pathToFileURL(temp).href];
  return { temp, dir, output: dest, args };
}

function cleanupPrint(job) {
  rmSync(job.temp, { force: true });
  rmSync(job.dir, { recursive: true, force: true });
}

function printedPdf(output) {
  return existsSync(output) && statSync(output).size > 0 && readFileSync(output).subarray(0, 5).toString() === "%PDF-";
}

function shQuote(s) {
  return "'" + String(s).replace(/'/g, "'\\''") + "'";
}
