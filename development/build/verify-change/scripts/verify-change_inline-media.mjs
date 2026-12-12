#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

const VIDEO_EXT = /\.(mp4|webm|mov)(?:\?|$)/i;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg|bmp)(?:\?|$)/i;
const FENCE = /^\s*(`{3,}|~{3,}).*?^\s*\1\s*$/gms;
const LOCAL_ROOT = /^\/(?:opt\/cursor\/|tmp\/|home\/|Users\/|var\/)/;
const CURSOR_HOST = /(^|\.)cursor\.(com|sh)$/i;
const LOOPBACK = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i;
const HOST_MISS = {
  local: "proof:media_local",
  artifact: "proof:media_artifact",
  external: "proof:media_not_hosted",
};
const DESCRIPTION = `Usage: verify-change_inline-media.mjs BODY_FILE [--require-image] [--require-video]
Checks image and video embeds in a PR/MR body. Inline means ![alt](url) or <img>/<video>/<source>,
hosted on the forge (GitLab /uploads/<hash>/<file>, GitHub raw/blob/user-attachments/release assets).
Fails local paths (/opt/cursor/artifacts, file:, relative files) and cursor.com / cursor.sh artifact hosts.
Stdout: {"ok","missing":[],"counts":{"image","video"}}
Exit: 0 ok, 1 missing, 2 usage`;

export function proseOf(body) {
  return body.replace(FENCE, "");
}

export function scanInlineMedia(text) {
  const refs = collectRefs(text);
  const missing = [];
  let image = 0;
  let video = 0;
  for (const ref of uniqueUrls(refs)) {
    const host = hostClass(ref.url);
    if (host !== "ok") {
      pushUnique(missing, HOST_MISS[host]);
      continue;
    }
    const kind = mediaKind(ref);
    if (kind === "image" || kind === "either") image += 1;
    if (kind === "video" || kind === "either") video += 1;
  }
  return { image, video, missing, refs };
}

function collectRefs(text) {
  return [
    ...pull(text, /!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, "bang"),
    ...pull(text, /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi, "img"),
    ...pull(text, /<video\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi, "video"),
    ...pull(text, /<source\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi, "source"),
  ];
}

function pull(text, re, form) {
  const urlAt = form === "bang" ? 2 : 1;
  return [...text.matchAll(re)].map((m) => ({ form, url: m[urlAt], alt: form === "bang" ? m[1] : "" }));
}

function uniqueUrls(refs) {
  const seen = new Set();
  return refs.filter((ref) => {
    if (seen.has(ref.url)) return false;
    seen.add(ref.url);
    return true;
  });
}

function hostClass(url) {
  const raw = url.trim();
  if (!raw) return "external";
  if (/^file:/i.test(raw) || LOCAL_ROOT.test(raw) || /\/opt\/cursor\/artifacts\//.test(raw)) return "local";
  if (/^\/uploads\//.test(raw)) return "ok";
  if (!/^https?:\/\//i.test(raw)) return "local";
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return "external";
  }
  if (LOOPBACK.test(parsed.hostname)) return "local";
  if (CURSOR_HOST.test(parsed.hostname)) return "artifact";
  return isForgeUrl(parsed) ? "ok" : "external";
}

function isForgeUrl(parsed) {
  const host = parsed.hostname.toLowerCase();
  const path = `${parsed.pathname}${parsed.search}`;
  if (host === "raw.githubusercontent.com") return true;
  if (host === "user-images.githubusercontent.com") return true;
  if (host === "objects.githubusercontent.com") return true;
  if (host.endsWith("github.com")) return /\/raw\/|\/releases\/download\/|\/user-attachments\/|\/blob\//.test(path);
  return /\/uploads\//.test(parsed.pathname);
}

function mediaKind(ref) {
  if (ref.form === "video" || ref.form === "source") return "video";
  if (ref.form === "img") return "image";
  if (VIDEO_EXT.test(ref.url)) return "video";
  if (IMAGE_EXT.test(ref.url)) return "image";
  if (/\/user-attachments\//.test(ref.url)) return "either";
  return "other";
}

function pushUnique(list, item) {
  if (item && !list.includes(item)) list.push(item);
}

function parseCli(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        help: { type: "boolean", short: "h" },
        "require-image": { type: "boolean" },
        "require-video": { type: "boolean" },
      },
      allowPositionals: true,
    });
  } catch (err) {
    return { error: err.message };
  }
  return parsed;
}

export function runCli(argv, read = readFileSync) {
  const parsed = parseCli(argv);
  if (parsed.error) return usageExit(parsed.error);
  if (parsed.values.help) {
    console.log(DESCRIPTION);
    return 0;
  }
  if (parsed.positionals.length !== 1) return usageExit(DESCRIPTION);
  const path = parsed.positionals[0];
  let body;
  try {
    body = path === "-" ? read(0, "utf8") : read(path, "utf8");
  } catch {
    return usageExit(`no such file: ${path}`);
  }
  const scan = scanInlineMedia(proseOf(body));
  const missing = [...scan.missing];
  if (parsed.values["require-image"] && scan.image < 1) missing.push("proof:image");
  if (parsed.values["require-video"] && scan.video < 1) missing.push("proof:video");
  console.log(JSON.stringify({ ok: missing.length === 0, missing, counts: { image: scan.image, video: scan.video } }));
  return missing.length ? 1 : 0;
}

function usageExit(message) {
  process.stderr.write(`${message}\n`);
  console.log(JSON.stringify({ error: message, file: null }));
  return 2;
}

const invoked = process.argv[1] && process.argv[1].endsWith("verify-change_inline-media.mjs");
if (invoked) process.exit(runCli(process.argv.slice(2)));
