import { mkdirSync, symlinkSync } from "node:fs";
import { dirname, relative } from "node:path";

export function makeLink(dest, src) {
  mkdirSync(dirname(dest), { recursive: true });
  symlinkSync(relative(dirname(dest), src), dest);
}
