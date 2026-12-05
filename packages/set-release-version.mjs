#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isPlaceholder, parseReleaseVersion } from "./release-version.mjs";

const VERSION_KEY = "version";
const PRINT = "--print";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MANIFESTS = [
  {
    name: "python",
    rel: "packages/public-ai-python/pyproject.toml",
    read: quotedVersion,
    write: setQuotedVersion,
  },
  {
    name: "npm",
    rel: "packages/public-ai-sync/package.json",
    read: jsonVersion,
    write: setJsonVersion,
  },
  {
    name: "cargo",
    rel: "packages/public-ai-cargo/Cargo.toml",
    read: quotedVersion,
    write: setQuotedVersion,
  },
  {
    name: "gem",
    rel: "packages/public-ai-gem/public-ai-install.gemspec",
    read: gemspecVersion,
    write: setGemspecVersion,
  },
  {
    name: "dotnet",
    rel: "packages/public-ai-dotnet/PublicAiInstall.csproj",
    read: csprojVersion,
    write: setCsprojVersion,
  },
  {
    name: "nuspec",
    rel: "packages/public-ai-dotnet/PublicAiInstall.nuspec",
    read: nuspecVersion,
    write: setNuspecVersion,
  },
  {
    name: "maven",
    rel: "packages/public-ai-maven/pom.xml",
    read: mavenProjectVersion,
    write: setMavenProjectVersion,
  },
];

function main(argv) {
  const version = versionFromEnv(process.env);
  if (argv.includes(PRINT)) {
    process.stdout.write(`${version}\n`);
    return;
  }
  applyReleaseVersion(ROOT, version);
  process.stdout.write(`set-release-version: ${version}\n`);
}

export { isPlaceholder, parseReleaseVersion };

export function applyReleaseVersion(root, version) {
  for (const spec of MANIFESTS) {
    assertManifestVersion(spec.name, readSpec(root, spec), version);
    writeSpec(root, spec, version);
  }
}

export function overwriteReleaseVersion(root, version) {
  for (const spec of MANIFESTS) {
    writeSpec(root, spec, version);
  }
}

export function versionFromEnv(env) {
  const input = String(env.RELEASE_VERSION || "").trim();
  if (input) return parseReleaseVersion(input);
  const ref = String(env.RELEASE_REF || "");
  const prefix = "refs/tags/";
  if (ref.startsWith(prefix)) return parseReleaseVersion(ref.slice(prefix.length));
  throw new Error("set RELEASE_VERSION or push a v* tag");
}

export function assertManifestVersion(name, committed, tag) {
  if (isPlaceholder(committed) || committed === tag) return;
  throw new Error(`${name} version ${committed} does not match ${tag}`);
}

export function readManifests(root) {
  return MANIFESTS.map((spec) => ({
    name: spec.name,
    rel: spec.rel,
    version: readSpec(root, spec),
  }));
}

export function manifestRels() {
  return MANIFESTS.map((spec) => spec.rel);
}

function readSpec(root, spec) {
  return spec.read(readFileSync(join(root, spec.rel), "utf8"));
}

function writeSpec(root, spec, version) {
  const path = join(root, spec.rel);
  const before = readFileSync(path, "utf8");
  const committed = spec.read(before);
  const after = spec.write(before, version);
  if (after === before && committed !== version) {
    throw new Error(`${spec.name} version field not updated`);
  }
  writeFileSync(path, after);
}

function jsonVersion(text) {
  return JSON.parse(text).version;
}

function setJsonVersion(text, version) {
  const pkg = JSON.parse(text);
  pkg.version = version;
  return `${JSON.stringify(pkg, null, 2)}\n`;
}

function quotedVersion(text) {
  const match = text.match(new RegExp(`^${VERSION_KEY}\\s*=\\s*"([^"]+)"`, "m"));
  if (!match) throw new Error(`${VERSION_KEY} missing`);
  return match[1];
}

function setQuotedVersion(text, version) {
  return text.replace(
    new RegExp(`^${VERSION_KEY}\\s*=\\s*"[^"]+"`, "m"),
    `${VERSION_KEY} = "${version}"`,
  );
}

function gemspecVersion(text) {
  const match = text.match(/s\.version\s*=\s*"([^"]+)"/);
  if (!match) throw new Error("gemspec version missing");
  return match[1];
}

function setGemspecVersion(text, version) {
  return text.replace(/s\.version\s*=\s*"[^"]+"/, `s.version = "${version}"`);
}

function csprojVersion(text) {
  return xmlTag(text, "Version");
}

function setCsprojVersion(text, version) {
  return setXmlTag(text, "Version", version);
}

function nuspecVersion(text) {
  return xmlTag(text, VERSION_KEY);
}

function setNuspecVersion(text, version) {
  return setXmlTag(text, VERSION_KEY, version);
}

function xmlTag(text, tag) {
  const match = text.match(new RegExp(`<${tag}>([^<]+)</${tag}>`));
  if (!match) throw new Error(`${tag} missing`);
  return match[1];
}

function setXmlTag(text, tag, version) {
  return text.replace(
    new RegExp(`<${tag}>[^<]+</${tag}>`),
    `<${tag}>${version}</${tag}>`,
  );
}

function mavenProjectVersion(text) {
  const match = text.match(
    /<artifactId>public-ai-maven<\/artifactId>\s*<version>([^<]+)<\/version>/,
  );
  if (!match) throw new Error("maven project version missing");
  return match[1];
}

function setMavenProjectVersion(text, version) {
  return text.replace(
    /(<artifactId>public-ai-maven<\/artifactId>\s*<version>)([^<]+)(<\/version>)/,
    `$1${version}$3`,
  );
}

const invoked = process.argv[1];
if (invoked && import.meta.url === pathToFileURL(invoked).href) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`set-release-version: ${err.message}\n`);
    process.exit(1);
  }
}
