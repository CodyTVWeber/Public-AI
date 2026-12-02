import { createHash } from "node:crypto";
import { normalizeWords } from "./text.mjs";

const SNIPPET_CHARS = 120;

export function findViolations(docs, config) {
  return [...duplicateViolations(docs, config.k), ...ownedViolations(docs, config.owners), ...reasonViolations(docs)];
}

function duplicateViolations(docs, k) {
  const spans = mergeSpans(collectPairs(indexShingles(docs, k), k));
  return spans.map((span) => spanViolation({ docs, k }, span)).filter(Boolean);
}

function indexShingles(docs, k) {
  const index = new Map();
  docs.forEach((doc, di) => {
    for (let pos = 0; pos + k <= doc.tokens.length; pos++) {
      const key = shingleKey(doc.tokens.slice(pos, pos + k));
      index.set(key, [...(index.get(key) ?? []), [di, pos]]);
    }
  });
  return index;
}

function shingleKey(window) {
  return createHash("sha1").update(window.map((t) => t.w).join(" ")).digest("base64");
}

function collectPairs(index, k) {
  const spans = new Map();
  for (const [first, ...rest] of index.values()) {
    for (const other of rest) {
      if (other[0] === first[0] && other[1] - first[1] < k) continue;
      const id = `${first[0]}|${other[0]}|${other[1] - first[1]}`;
      spans.set(id, [...(spans.get(id) ?? []), [first[1], other[1]]]);
    }
  }
  return spans;
}

function mergeSpans(spans) {
  return [...spans].flatMap(([id, starts]) => runsOf(id, starts));
}

function runsOf(id, starts) {
  const [a, b] = id.split("|").map(Number);
  const runs = [];
  for (const [pa, pb] of starts.sort((x, y) => x[0] - y[0])) {
    const run = runs.at(-1);
    if (run && pa === run.pa + run.len) run.len++;
    else runs.push({ a, b, pa, pb, len: 1 });
  }
  return runs;
}

function spanViolation(ctx, span) {
  const last = span.len + ctx.k - 2;
  const a = side(ctx.docs[span.a], span.pa, span.pa + last);
  const b = side(ctx.docs[span.b], span.pb, span.pb + last);
  if (covered(a) || covered(b)) return null;
  const words = a.words.join(" ");
  return {
    rule: "duplicate",
    file: b.doc.shown,
    line: b.line,
    endLine: b.endLine,
    otherFile: a.doc.shown,
    otherLine: a.line,
    otherEndLine: a.endLine,
    words: a.words.length,
    text: words.length > SNIPPET_CHARS ? `${words.slice(0, SNIPPET_CHARS)}...` : words,
    detail: "same text as another doc; keep it in one owner file and link to it, or mark <!-- dry-ok: reason -->",
  };
}

function side(doc, first, last) {
  return {
    doc,
    line: doc.tokens[first].line,
    endLine: doc.tokens[last].line,
    words: doc.tokens.slice(first, last + 1).map((t) => t.w),
  };
}

function covered(span) {
  return span.doc.dryScopes.some(([from, to]) => span.line <= to && span.endLine >= from);
}

function ownedViolations(docs, owners) {
  return docs.flatMap((doc) => doc.headings.map((h) => ownedViolation(doc, h, owners)).filter(Boolean));
}

function ownedViolation(doc, heading, owners) {
  const title = normalizeWords(heading.title);
  const owner = owners.find((o) => o.name === title);
  if (!owner || owner.re.test(doc.rel)) return null;
  return {
    rule: "owned-section",
    file: doc.shown,
    line: heading.line,
    text: heading.title.trim(),
    detail: `section "${owner.label}" is owned by ${owner.glob}; link to it instead`,
  };
}

function reasonViolations(docs) {
  return docs.flatMap((doc) => doc.dryMissing.map((line) => ({
    rule: "dry-ok-reason",
    file: doc.shown,
    line,
    text: "<!-- dry-ok -->",
    detail: "dry-ok needs a reason: <!-- dry-ok: why this copy stays -->",
  })));
}
