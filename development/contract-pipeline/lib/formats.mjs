import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { markdownToDocx } from "./docx.mjs";

const SKIP_NO_PANDOC = "needs pandoc (not installed)";

export function hasPandoc() {
  return spawnSync("pandoc", ["--version"], { encoding: "utf8" }).status === 0;
}

export function buildPdf(htmlPath, outputPath) {
  return convertWithPandoc(htmlPath, outputPath);
}

export function buildDocx(markdown, outputPath) {
  writeFileSync(outputPath, markdownToDocx(markdown));
  return null;
}

function convertWithPandoc(inputPath, outputPath) {
  if (!hasPandoc()) return SKIP_NO_PANDOC;
  const result = spawnSync("pandoc", [inputPath, "-o", outputPath], { encoding: "utf8" });
  return result.status === 0 ? null : `pandoc failed: ${result.stderr.trim().slice(0, 200)}`;
}
