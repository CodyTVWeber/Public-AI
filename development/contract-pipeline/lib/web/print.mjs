import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const CANDIDATES = ["google-chrome-stable", "google-chrome", "chromium", "chromium-browser"];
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

export function findChrome(preferred) {
  const list = [preferred, process.env.CHROME, ...CANDIDATES].filter(Boolean);
  return list.find((bin) => spawnSync(bin, ["--version"], { encoding: "utf8" }).status === 0) ?? null;
}

export function renderPdf({ input, output, header, chrome, pageNumbers = true }) {
  const source = resolve(input);
  const temp = join(dirname(source), ".print-" + process.pid + "-" + basename(source));
  writeFileSync(temp, printHtml(readFileSync(source, "utf8"), { header, pageNumbers }));
  const profile = mkdtempSync(join(tmpdir(), "contract-print-"));
  try {
    const args = ["--headless=new", "--no-sandbox", "--disable-gpu", "--user-data-dir=" + profile, "--no-pdf-header-footer", "--print-to-pdf=" + resolve(output), pathToFileURL(temp).href];
    const run = spawnSync(chrome, args, { encoding: "utf8", timeout: 120000 });
    const ok = existsSync(output) && statSync(output).size > 0 && readFileSync(output).subarray(0, 5).toString() === "%PDF-";
    return { ok, stderr: run.stderr ?? "" };
  } finally {
    rmSync(temp, { force: true });
    rmSync(profile, { recursive: true, force: true });
  }
}
