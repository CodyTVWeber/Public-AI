import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function migrationFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();
}

export function fileSha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

export function checksumLines(dir) {
  return migrationFiles(dir).map((name) => `${fileSha256(join(dir, name))}  ${name}`);
}

export function writeChecksums(dir, file) {
  writeFileSync(file, `${checksumLines(dir).join("\n")}\n`);
}

export function checksumMismatches(dir, file) {
  if (!existsSync(file)) return ["checksums file missing"];
  const expected = readFileSync(file, "utf8").trim().split("\n").filter(Boolean);
  const actual = checksumLines(dir);
  if (expected.join("\n") === actual.join("\n")) return [];
  return ["migration checksum mismatch"];
}
