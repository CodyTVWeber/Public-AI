import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { assemblePdf, PAGE_H } from "./morning-brief_pdf-bytes.mjs";
import {
  ACCENTS,
  BODY_TOP,
  drawFooter,
  drawHeader,
  drawNote,
  drawRow,
  drawSectionHead,
  FOOT_RULE_Y,
  HEAD_H,
  measureRow,
  MIN_Y,
} from "./morning-brief_ledger-draw.mjs";

export function writeLedgerPdf(path, queue) {
  const built = buildLedgerPdf(queue);
  writeFileSync(path, built.bytes, "latin1");
  return built.layout;
}

export function buildLedgerPdf(queue) {
  const ops = [];
  drawHeader(ops, queue);
  const layout = drawBody(ops, queue);
  drawFooter(ops, queue.footer);
  return { bytes: assemblePdf(ops.join("\n")), layout };
}

export function renderLedgerPng(pdfPath, pngBase, opts = {}) {
  const dpi = opts.dpi ?? PNG_DPI;
  try {
    execFileSync("pdftoppm", ["-png", "-r", String(dpi), "-singlefile", pdfPath, pngBase], { stdio: "pipe" });
    return { ok: true, path: `${pngBase}.png` };
  } catch (err) {
    return pngFail(err);
  }
}

function drawBody(ops, queue) {
  let y = PAGE_H - BODY_TOP;
  let overflow = false;
  for (const [index, section] of (queue.sections ?? []).entries()) {
    const next = drawOneSection(ops, { section, index, y });
    overflow = overflow || next.overflow;
    y = next.y;
    if (next.stop) break;
  }
  return { y: round2(y), clearance: round2(y - FOOT_RULE_Y), overflow };
}

function drawOneSection(ops, spec) {
  if (spec.y - HEAD_H < MIN_Y) return { y: spec.y, overflow: true, stop: true };
  const accent = ACCENTS[spec.index % ACCENTS.length];
  let y = drawSectionHead(ops, { section: spec.section, index: spec.index, y: spec.y, accent });
  const placed = placeRows(ops, { items: spec.section.items ?? [], y });
  y = drawNote(ops, spec.section.note, placed.y);
  return { y, overflow: placed.overflow, stop: placed.overflow };
}

function placeRows(ops, spec) {
  let y = spec.y;
  for (let i = 0; i < spec.items.length; i += 1) {
    if (y - measureRow(spec.items[i]).h < MIN_Y) return { y, overflow: true };
    y = drawRow(ops, { item: spec.items[i], y, rowIndex: i });
  }
  return { y, overflow: false };
}

function pngFail(err) {
  if (err.code === "ENOENT") return { ok: false, reason: "pdftoppm not found" };
  const detail = String(err.stderr || err.message || "pdftoppm failed").trim();
  return { ok: false, reason: detail };
}

function round2(value) {
  return Math.round(value * ROUND_CENTS) / ROUND_CENTS;
}

const PNG_DPI = 150;
const ROUND_CENTS = 100;
