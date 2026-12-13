import { readFileSync } from "node:fs";
import { dirname, extname, resolve } from "node:path";
import { readOrDie } from "../common.mjs";

export const THEME_FILE = "theme.css";
const MIME = { ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp" };
const LOCAL = /url\((["']?)(?!data:|https?:|\/\/|#)([^"')]+)\1\)/g;

const inline = (css, base) => css.replace(LOCAL, (all, q, ref) => {
  const path = resolve(base, ref.split(/[?#]/)[0]);
  const mime = MIME[extname(path).toLowerCase()] ?? "application/octet-stream";
  return 'url("data:' + mime + ";base64," + readFileSync(path).toString("base64") + '")';
});

export const loadTheme = (path) => (path ? inline(readOrDie(path), dirname(resolve(path))) : null);
export const themeLink = (href) => (href ? '<link rel="stylesheet" href="' + href + '">' : "");
