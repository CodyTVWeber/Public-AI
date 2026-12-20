import { createHash } from "node:crypto";
import { absOf, isLink, readText } from "./ai-health_fs.mjs";
import { MINHASH, SHINGLE } from "./ai-health_const.mjs";
import { aiFiles } from "./ai-health_graph.mjs";

export function dupesReport(root) {
  const docs = signedDocs(loadDocs(root));
  return {
    advisory: true,
    business: clusters({ docs, min: BUSINESS_MIN, kind: "business" }),
    logic: clusters({ docs, min: LOGIC_MIN, kind: "logic" }),
    lineHashes: sharedLines(docs),
  };
}

function loadDocs(root) {
  return aiFiles(root).flatMap((rel) => docOf(root, rel));
}

function docOf(root, rel) {
  const path = absOf(root, rel);
  if (isLink(path) || rel.includes("setup-repo/assets/")) return [];
  const text = readText(path) || "";
  return text ? [{ rel, text }] : [];
}

function signedDocs(docs) {
  return docs.map((doc) => ({ ...doc, sig: minhash(shingles(doc.text)) }));
}

function clusters(job) {
  const found = pairHits(job.docs, job.kind);
  return groupByMin(found, job.min);
}

function pairHits(docs, kind) {
  const found = [];
  for (let i = 0; i < docs.length; i += 1) addPairs({ found, docs, i, kind });
  return found;
}

function addPairs(job) {
  for (let j = job.i + 1; j < job.docs.length; j += 1) {
    const score = sigScore(job.docs[job.i].sig, job.docs[j].sig);
    if (score >= DUP_MIN) job.found.push({ a: job.docs[job.i].rel, b: job.docs[j].rel, score, kind: job.kind });
  }
}

function groupByMin(pairs, min) {
  const counts = new Map();
  for (const pair of pairs) bump(counts, pair);
  return pairs.filter((pair) => (counts.get(pair.a) || 0) >= min || (counts.get(pair.b) || 0) >= min);
}

function bump(counts, pair) {
  counts.set(pair.a, (counts.get(pair.a) || 1) + 1);
  counts.set(pair.b, (counts.get(pair.b) || 1) + 1);
}

function sigScore(left, right) {
  if (!left.length || !right.length) return 0;
  let same = 0;
  for (let i = 0; i < MINHASH; i += 1) if (left[i] === right[i]) same += 1;
  return same / MINHASH;
}

function shingles(text) {
  const words = wordsOf(text);
  const set = new Set();
  for (let i = 0; i + SHINGLE <= words.length; i += 1) set.add(words.slice(i, i + SHINGLE).join(" "));
  return set;
}

function wordsOf(text) {
  return normalize(text).split(" ").filter(Boolean);
}

function minhash(set) {
  if (!set.size) return [];
  const hashes = Array(MINHASH).fill(MAX_HASH);
  for (const item of set) writeMinHash(hashes, item);
  return hashes;
}

function writeMinHash(hashes, item) {
  for (let i = 0; i < MINHASH; i += 1) hashes[i] = Math.min(hashes[i], hash32(`${i}:${item}`));
}

function sharedLines(docs) {
  const map = new Map();
  for (const doc of docs) addLines(map, doc);
  return rankedLines(map);
}

function addLines(map, doc) {
  for (const line of uniqueLines(doc.text)) {
    const list = map.get(line) || [];
    list.push(doc.rel);
    map.set(line, list);
  }
}

function rankedLines(map) {
  return [...map.entries()]
    .filter((entry) => entry[1].length >= BUSINESS_MIN)
    .slice(0, LINE_CAP)
    .map(([line, files]) => ({ line, files, n: files.length }));
}

function uniqueLines(text) {
  const lines = text.split("\n").map(normalize).filter((line) => line.length >= LINE_MIN);
  return [...new Set(lines)];
}

function normalize(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function hash32(text) {
  return createHash("sha256").update(text).digest().readUInt32BE(0);
}

const BUSINESS_MIN = 2;
const LOGIC_MIN = 3;
const DUP_MIN = 0.5;
const LINE_MIN = 24;
const LINE_CAP = 50;
const MAX_HASH = 0xffffffff;
