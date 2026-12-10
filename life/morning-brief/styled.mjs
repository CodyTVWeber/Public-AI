import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { validateModel } from "./model.mjs";

const PACK = dirname(fileURLToPath(import.meta.url));
const RENDER = join(PACK, "vendor/styled-pdf/render.py");
const FONTS = join(PACK, "vendor/styled-pdf/fonts");

export function renderStyled(path, model) {
  const errors = validateModel(model);
  if (errors.length) fail(`styled: invalid model (${errors[0]})`);
  const py = python();
  const result = spawnSync(py, [RENDER, "--model", "-", "--out", path], {
    encoding: "utf8",
    input: JSON.stringify(model),
    env: { ...process.env, MORNING_BRIEF_FONT_DIR: process.env.MORNING_BRIEF_FONT_DIR || FONTS },
  });
  if (result.status !== 0) fail(styledFail(result));
}

function python() {
  for (const cand of [process.env.MORNING_BRIEF_PYTHON, process.env.PYTHON, "python3"]) {
    if (!cand) continue;
    const probe = spawnSync(cand, ["-c", "from reportlab.pdfgen import canvas"], { encoding: "utf8" });
    if (probe.status === 0) return cand;
  }
  fail("styled: python with reportlab is missing");
}

function styledFail(result) {
  const err = (result.stderr || result.stdout || "").trim();
  if (result.error?.code === "ENOENT") return "styled: python with reportlab is missing";
  if (!existsSync(RENDER)) return "styled: renderer missing";
  return err ? `styled: ${head(err)}` : "styled: renderer failed";
}

function head(text) {
  return text.split("\n")[0].slice(0, ERR_HEAD);
}

function fail(message) {
  const err = new Error(message);
  err.name = "StyledRenderError";
  throw err;
}

const ERR_HEAD = 200;
