import path from "node:path";
import { buildSource } from "./analysis.mjs";
import { hasGeneratedHeader, isGeneratedPath } from "./languages.mjs";
import { chainFindings } from "./rules_chain.mjs";
import { checkComments } from "./rules_comments.mjs";
import { companionFindings } from "./rules_companion.mjs";
import { duplicateFindings, layerFindings, sizeFindings } from "./rules_file.mjs";
import { checkFunctions } from "./rules_functions.mjs";
import { emptyCatchFindings, magicFindings } from "./rules_lines.mjs";
import { globalFindings } from "./rules_global.mjs";
import { namingFindings } from "./rules_naming.mjs";
import { orderFindings } from "./rules_order.mjs";
import { trainFindings } from "./rules_train.mjs";

const CHECKS = [
  checkComments, emptyCatchFindings, checkFunctions, magicFindings, sizeFindings,
  layerFindings, duplicateFindings, orderFindings, chainFindings, companionFindings, namingFindings,
  trainFindings, globalFindings,
];

function analyzeTarget(target, config) {
  if (config.isExcluded?.(target.path)) return [];
  if (isGeneratedPath(target.path) || hasGeneratedHeader(target.text)) return [];
  const source = buildSource(target.path, target.text);
  if (source === null) return [];
  const ctx = { src: source, change: target.change, limits: config.limits };
  const extension = path.extname(target.path).replace(/^\.+/, "").toLowerCase();
  return CHECKS.flatMap((check) => check(ctx)).filter((item) => !config.isDisabled(item.rule, extension));
}

function compare(left, right) {
  if (left.file !== right.file) return left.file < right.file ? -1 : 1;
  if (left.line !== right.line) return left.line - right.line;
  if (left.rule === right.rule) return 0;
  return left.rule < right.rule ? -1 : 1;
}

export function analyzeAll(targets, config) {
  return targets.flatMap((target) => analyzeTarget(target, config)).sort(compare);
}
