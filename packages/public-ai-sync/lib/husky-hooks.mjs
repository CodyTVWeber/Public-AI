import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const BEGIN = "# public-ai-sync:begin";
const END = "# public-ai-sync:end";
const SHEBANG = "#!/usr/bin/env sh\n";
const MODE = 0o755;

const HOOKS = {
  "pre-commit": [
    "[ -x repo/check-privacy.sh ] && { repo/check-privacy.sh || exit $?; }",
    "[ -x repo/setup-repo/assets/scripts/check-clean-code.sh ] && { repo/setup-repo/assets/scripts/check-clean-code.sh || exit $?; }",
  ],
  "pre-push": [
    "[ -x repo/check-privacy.sh ] && { repo/check-privacy.sh --range auto || exit $?; }",
    "[ -x repo/setup-repo/assets/scripts/pre-push-gate.sh ] && { repo/setup-repo/assets/scripts/pre-push-gate.sh || exit $?; }",
  ],
};

export function wireHusky(root) {
  const dir = join(root, ".husky");
  if (!existsSync(dir)) return;
  for (const [name, lines] of Object.entries(HOOKS)) writeHook(join(dir, name), lines);
}

function writeHook(file, lines) {
  const block = `${BEGIN}\n${lines.join("\n")}\n${END}\n`;
  const prev = existsSync(file) ? readFileSync(file, "utf8") : "";
  const next = withBlock(prev, block);
  if (next === prev) return;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, next, { mode: MODE });
}

function withBlock(prev, block) {
  if (!prev) return `${SHEBANG}${block}`;
  if (blockPattern().test(prev)) return prev.replace(blockPattern(), () => block);
  const trimmed = prev.endsWith("\n") ? prev : `${prev}\n`;
  return `${trimmed}\n${block}`;
}

function blockPattern() {
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`${escape(BEGIN)}[\\s\\S]*?${escape(END)}\\n?`);
}
