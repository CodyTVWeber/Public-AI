import fs from "node:fs";
import path from "node:path";
import { emit, extOf, isJs, pkgName, readJson, readText, walkFiles, wordHit } from "./dead-code_lib.mjs";

const PACKAGE_JSON = "package.json";
const PYPROJECT = "pyproject.toml";
const PY_IMPORT = /^\s*(?:import|from)\s+([A-Za-z_][\w]*)/;
const REQUIRE_LINE = /^\s*([A-Za-z0-9._\-/@]+)/;
const CARGO_KEY = /^([A-Za-z0-9_-]+)\s*=/;
const GO_MOD = /^\s*([A-Za-z0-9._\-\/]+)(?:\s+\S+)?\s*$/;

export function scanUnusedDeps(root, tools) {
  let bad = 0;
  bad |= flagNpm(root, tools);
  bad |= flagPython(root, tools);
  bad |= flagCargo(root, tools);
  bad |= flagGo(root, tools);
  return bad;
}

function flagNpm(root, tools) {
  const declared = npmDeclared(root);
  if (!declared.length) return 0;
  return flagMissing({ declared, used: npmUsed(root, declared), file: PACKAGE_JSON, tools });
}

function flagPython(root, tools) {
  const declared = pyDeclared(root);
  if (!declared.length) return 0;
  const file = fs.existsSync(path.join(root, PYPROJECT)) ? PYPROJECT : "requirements.txt";
  return flagMissing({ declared, used: pyUsed(root), file, tools });
}

function flagCargo(root, tools) {
  const declared = cargoDeclared(root);
  if (!declared.length) return 0;
  return flagMissing({ declared, used: rustUsed(root, declared), file: "Cargo.toml", tools });
}

function flagGo(root, tools) {
  const declared = goDeclared(root);
  if (!declared.length) return 0;
  return flagMissing({ declared, used: goUsed(root, declared), file: "go.mod", tools });
}

function flagMissing(job) {
  let bad = 0;
  for (const name of job.declared) {
    if (job.used.has(name) || job.used.has(name.replaceAll("-", "_"))) continue;
    emit({ group: "zombie-dep", file: job.file, line: 0, message: `${name} declared, never imported. ${job.tools}` });
    bad = 1;
  }
  return bad;
}

function npmDeclared(root) {
  const pkg = readJson(path.join(root, PACKAGE_JSON));
  if (!pkg) return [];
  return Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies, ...pkg.peerDependencies });
}

function npmUsed(root, declared) {
  const used = new Set();
  const pkg = readJson(path.join(root, PACKAGE_JSON));
  const scripts = pkg && pkg.scripts ? JSON.stringify(pkg.scripts) : "";
  for (const name of declared) {
    if (scripts && wordHit(scripts, name)) used.add(name);
  }
  for (const rel of walkFiles(root)) {
    if (!isJs(rel) && extOf(rel) !== "sh") continue;
    addNpmHits(used, { text: readText(root, rel), declared });
  }
  return used;
}

function addNpmHits(used, src) {
  const re = /(?:from\s+|require\s*\(|import\s*\()\s*['"]([^'"]+)['"]/g;
  let match = re.exec(src.text);
  while (match) {
    const name = pkgName(match[1]);
    if (name) used.add(name);
    match = re.exec(src.text);
  }
  for (const name of src.declared) {
    if (wordHit(src.text, name)) used.add(name);
  }
}

function pyDeclared(root) {
  const req = path.join(root, "requirements.txt");
  if (fs.existsSync(req)) return reqNames(fs.readFileSync(req, "utf8"));
  const py = path.join(root, PYPROJECT);
  if (!fs.existsSync(py)) return [];
  return tomlDepNames(fs.readFileSync(py, "utf8"));
}

function pyUsed(root) {
  const used = new Set();
  for (const rel of walkFiles(root).filter((p) => extOf(p) === "py")) {
    for (const line of readText(root, rel).split(/\r?\n/)) {
      const match = PY_IMPORT.exec(line);
      if (match) used.add(match[1]);
    }
  }
  return used;
}

function cargoDeclared(root) {
  const file = path.join(root, "Cargo.toml");
  if (!fs.existsSync(file)) return [];
  return sectionKeys(fs.readFileSync(file, "utf8"), "[dependencies]");
}

function rustUsed(root, declared) {
  const used = new Set();
  for (const rel of walkFiles(root).filter((p) => extOf(p) === "rs")) {
    const text = readText(root, rel);
    for (const name of declared) {
      if (wordHit(text, name.replaceAll("-", "_")) || wordHit(text, name)) used.add(name);
    }
  }
  return used;
}

function goDeclared(root) {
  const file = path.join(root, "go.mod");
  if (!fs.existsSync(file)) return [];
  return goRequire(fs.readFileSync(file, "utf8"));
}

function goUsed(root, declared) {
  const used = new Set();
  for (const rel of walkFiles(root).filter((p) => extOf(p) === "go")) {
    const text = readText(root, rel);
    for (const name of declared) {
      if (text.includes(name)) used.add(name);
    }
  }
  return used;
}

function reqNames(text) {
  const names = [];
  for (const line of text.split(/\r?\n/)) {
    const match = REQUIRE_LINE.exec(line.split("[")[0].split("#")[0]);
    if (match) names.push(match[1]);
  }
  return names;
}

function tomlDepNames(text) {
  const names = [];
  for (const line of (text.split("dependencies")[1] || "").split(/\r?\n/)) {
    const match = line.match(/["']([A-Za-z0-9_-]+)/);
    if (match) names.push(match[1]);
    if (line.includes("]") && names.length) break;
  }
  return names;
}

function sectionKeys(text, header) {
  const start = text.indexOf(header);
  if (start < 0) return [];
  const names = [];
  for (const line of text.slice(start + header.length).split(/\r?\n/)) {
    if (line.startsWith("[")) break;
    const match = CARGO_KEY.exec(line);
    if (match) names.push(match[1]);
  }
  return names;
}

function goRequire(text) {
  const names = [];
  for (const line of text.split(/\r?\n/)) {
    if (!/require/.test(line) && !/^\s+\S/.test(line)) continue;
    const match = GO_MOD.exec(line.replace(/require\s*\(?/, ""));
    if (match && match[1] !== "require") names.push(match[1]);
  }
  return names;
}
