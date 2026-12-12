import { escapePdf, PAGE_H, PAGE_W } from "./morning-brief_pdf-bytes.mjs";
import { courierWidth, wrapText } from "./morning-brief_ledger-type.mjs";

export function fillRect(ops, box) {
  ops.push(`${fmtRgb(box.rgb)} rg ${n(box.x)} ${n(box.y)} ${n(box.w)} ${n(box.h)} re f`);
}

export function strokeRect(ops, box) {
  ops.push(`${fmtRgb(box.rgb)} RG ${n(box.sw)} w ${n(box.x)} ${n(box.y)} ${n(box.w)} ${n(box.h)} re S`);
}

export function drawText(ops, spec) {
  const body = `(${escapePdf(spec.text)}) Tj`;
  ops.push(`BT /${spec.font} ${n(spec.size)} Tf ${fmtRgb(spec.rgb)} rg 1 0 0 1 ${n(spec.x)} ${n(spec.y)} Tm ${body} ET`);
}

export function fillRoundRect(ops, spec) {
  const { x, y, w, h, r, rgb } = spec;
  const k = KAPPA * r;
  ops.push(`${fmtRgb(rgb)} rg`);
  ops.push(`${n(x + r)} ${n(y)} m`);
  ops.push(`${n(x + w - r)} ${n(y)} l`);
  curve(ops, { x1: x + w - r + k, y1: y, x2: x + w, y2: y + r - k, x3: x + w, y3: y + r });
  pushRoundSides(ops, spec, k);
}

export function drawChip(ops, spec) {
  const w = courierWidth(spec.label, CHIP_SIZE) + CHIP_PAD * 2;
  const x = spec.right - w;
  fillRoundRect(ops, { x, y: spec.midY - CHIP_H / 2, w, h: CHIP_H, r: CHIP_R, rgb: spec.color });
  const tx = x + (w - courierWidth(spec.label, CHIP_SIZE)) / 2;
  drawText(ops, { font: "CoB", size: CHIP_SIZE, x: tx, y: spec.midY - CHIP_SIZE * CHIP_BASE, text: spec.label, rgb: WHITE });
  return x;
}

export function drawHeader(ops, queue) {
  fillRect(ops, { x: 0, y: PAGE_H - BAND, w: PAGE_W, h: BAND, rgb: NAVY });
  drawText(ops, { font: "HeB", size: TITLE_SIZE, x: MARGIN, y: TITLE_Y, text: queue.title ?? "", rgb: WHITE });
  drawText(ops, { font: "Co", size: SUB_SIZE, x: MARGIN, y: SUB_Y, text: queue.subtitle ?? "", rgb: LIGHT });
  const date = queue.date_label ?? "";
  drawText(ops, { font: "CoB", size: DATE_SIZE, x: rightX(date, DATE_SIZE), y: TITLE_Y, text: date, rgb: WHITE });
  const counts = countLine(queue.counts);
  drawText(ops, { font: "Co", size: SUB_SIZE, x: rightX(counts, SUB_SIZE), y: SUB_Y, text: counts, rgb: WHITE });
}

export function drawSectionHead(ops, spec) {
  const y = spec.y;
  fillRect(ops, { x: MARGIN, y: y - HEAD_H, w: BAR_W, h: HEAD_H, rgb: spec.accent });
  const title = `${pad2(spec.index + 1)}  ${String(spec.section.name ?? "").toUpperCase()}`;
  drawText(ops, { font: "HeB", size: HEAD_SIZE, x: HEAD_TITLE_X, y: y - HEAD_BASE, text: title, rgb: NAVY });
  drawSource(ops, spec.section.source, y);
  fillRect(ops, { x: MARGIN, y: y - HEAD_H, w: CONTENT_W, h: RULE, rgb: spec.accent });
  return y - HEAD_H - HEAD_GAP;
}

export function measureRow(item) {
  const lines = wrapText(item.text ?? "", ITEM_SIZE, TEXT_W);
  const who = item.who ? WHO_LEAD : 0;
  const h = Math.max(lines.length * LEADING + who, CHIP_H) + ROW_PAD * 2;
  return { lines, h };
}

export function drawRow(ops, spec) {
  const { lines, h } = measureRow(spec.item);
  const bottom = spec.y - h;
  if (spec.rowIndex % 2 === 0) fillRect(ops, { x: MARGIN, y: bottom, w: CONTENT_W, h, rgb: ZEBRA });
  const base = spec.y - ROW_PAD - ITEM_SIZE;
  strokeRect(ops, { x: CHECK_X, y: base - 1, w: BOX, h: BOX, rgb: SLATE, sw: BOX_SW });
  drawItemLines(ops, { lines, base, who: spec.item.who });
  drawDueChip(ops, spec.item, base);
  return bottom;
}

export function drawNote(ops, note, y) {
  if (!note) return y;
  drawText(ops, { font: "He", size: NOTE_SIZE, x: TEXT_X, y: y - NOTE_SIZE, text: `+ ${note}`, rgb: SLATE });
  return y - NOTE_GAP;
}

export function drawFooter(ops, text) {
  fillRect(ops, { x: MARGIN, y: FOOT_RULE_Y, w: CONTENT_W, h: RULE, rgb: RULE_C });
  drawText(ops, { font: "Co", size: FOOT_SIZE, x: MARGIN, y: FOOT_TEXT_Y, text: text ?? "", rgb: SLATE });
}

function pushRoundSides(ops, spec, k) {
  const { x, y, w, h, r } = spec;
  ops.push(`${n(x + w)} ${n(y + h - r)} l`);
  curve(ops, { x1: x + w, y1: y + h - r + k, x2: x + w - r + k, y2: y + h, x3: x + w - r, y3: y + h });
  ops.push(`${n(x + r)} ${n(y + h)} l`);
  curve(ops, { x1: x + r - k, y1: y + h, x2: x, y2: y + h - r + k, x3: x, y3: y + h - r });
  ops.push(`${n(x)} ${n(y + r)} l`);
  curve(ops, { x1: x, y1: y + r - k, x2: x + r - k, y2: y, x3: x + r, y3: y });
  ops.push("h f");
}

function drawSource(ops, source, y) {
  if (!source) return;
  drawText(ops, { font: "Co", size: SRC_SIZE, x: rightX(source, SRC_SIZE), y: y - SRC_BASE, text: source, rgb: SLATE });
}

function drawItemLines(ops, spec) {
  spec.lines.forEach((line, i) => {
    drawText(ops, { font: "He", size: ITEM_SIZE, x: TEXT_X, y: spec.base - i * LEADING, text: line, rgb: NAVY });
  });
  if (!spec.who) return;
  const y = spec.base - spec.lines.length * LEADING - 2;
  drawText(ops, { font: "Co", size: WHO_SIZE, x: TEXT_X, y, text: spec.who, rgb: SLATE });
}

function drawDueChip(ops, item, base) {
  const mid = base + ITEM_SIZE * ITEM_MID;
  const color = URGENCY_FILL[item.urgency] ?? URGENCY_FILL.later;
  const left = drawChip(ops, { label: item.urgency_label ?? "LATER", color, right: CHIP_RIGHT, midY: mid });
  if (!item.due_text) return;
  const dueX = left - DUE_GAP - courierWidth(item.due_text, DUE_SIZE);
  drawText(ops, { font: "Co", size: DUE_SIZE, x: dueX, y: mid - DUE_SIZE * CHIP_BASE, text: item.due_text, rgb: SLATE });
}

function countLine(counts) {
  const c = counts ?? {};
  return `${c.overdue ?? 0} overdue · ${c.today ?? 0} today · ${c.week ?? 0} this wk · ${c.later ?? 0} later`;
}

function rightX(text, size) {
  return PAGE_W - MARGIN - courierWidth(text, size);
}

function curve(ops, p) {
  ops.push(`${n(p.x1)} ${n(p.y1)} ${n(p.x2)} ${n(p.y2)} ${n(p.x3)} ${n(p.y3)} c`);
}

function fmtRgb(rgb) {
  return rgb.map((c) => n(c)).join(" ");
}

function n(value) {
  return Number(value).toFixed(2).replace(/\.00$/, "");
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

export const ACCENTS = [[0, 0.55, 0.6], [0.45, 0.3, 0.6], [0.2, 0.45, 0.25]];
export const HEAD_H = 18;
export const HEAD_GAP = 6;
export const FOOT_RULE_Y = 34;
export const BODY_TOP = 82;
export const MIN_Y = 44;
const BAND = 62;
const MARGIN = 40;
const CONTENT_W = 532;
const TEXT_X = 62;
const TEXT_W = CONTENT_W - 150;
const HEAD_TITLE_X = 50;
const CHECK_X = 46;
const CHIP_RIGHT = PAGE_W - 44;
const BAR_W = 4;
const RULE = 1;
const BOX = 8.5;
const BOX_SW = 0.8;
const TITLE_SIZE = 18;
const SUB_SIZE = 8.5;
const DATE_SIZE = 11;
const HEAD_SIZE = 12;
const SRC_SIZE = 7;
const ITEM_SIZE = 9.6;
const WHO_SIZE = 7;
const DUE_SIZE = 8;
const CHIP_SIZE = 6.8;
const NOTE_SIZE = 7.8;
const FOOT_SIZE = 6.8;
const TITLE_Y = PAGE_H - 36;
const SUB_Y = PAGE_H - 50;
const HEAD_BASE = 13;
const SRC_BASE = 12;
const LEADING = 12;
const WHO_LEAD = 9;
const ROW_PAD = 4;
const CHIP_H = 10;
const CHIP_R = 2;
const CHIP_PAD = 3;
const DUE_GAP = 10;
const NOTE_GAP = 14;
const FOOT_TEXT_Y = 24;
const KAPPA = 0.5522847498;
const CHIP_BASE = 0.35;
const ITEM_MID = 0.3;
const NAVY = [0.11, 0.17, 0.27];
const SLATE = [0.36, 0.42, 0.5];
const RULE_C = [0.82, 0.85, 0.89];
const ZEBRA = [0.955, 0.965, 0.975];
const WHITE = [1, 1, 1];
const LIGHT = [0.85, 0.88, 0.92];
const URGENCY_FILL = {
  overdue: [0.72, 0.16, 0.16],
  today: [0.85, 0.45, 0.05],
  week: [0.16, 0.4, 0.62],
  later: [0.55, 0.58, 0.62],
};
