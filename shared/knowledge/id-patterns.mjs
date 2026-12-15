function idParts(id) {
  const m = /^(.*?)(\d+)$/.exec(id);
  return m ? { prefix: m[1], num: Number(m[2]), width: m[2].length } : null;
}

function expandRange(a, b) {
  const [pa, pb] = [idParts(a), idParts(b)];
  if (!pa || !pb || pa.prefix !== pb.prefix || pb.num < pa.num || pb.num - pa.num > 200) return [a, b];
  return Array.from({ length: pb.num - pa.num + 1 }, (_, k) => pa.prefix + String(pa.num + k).padStart(pa.width, "0"));
}

export function createIdPatterns(idSource, { ignore = [] } = {}) {
  const ignored = new Set(ignore);
  const ID_RE = new RegExp(String.raw`(?<![\w$-])(${idSource})(?![\w-]|\.\d)`, "g");
  const RANGE_RE = new RegExp(String.raw`(?<![\w$-])(${idSource})\s*(?:–|—|-|through|to)\s*(${idSource})(?![\w-]|\.\d)`, "g");
  const RANGE_TAIL_RE = new RegExp(String.raw`^\s*(?:–|—|-|through|to)\s*(${idSource})`);
  const ID_EXACT = new RegExp(String.raw`^${idSource}$`);
  const LIST_DEF_RE = new RegExp(String.raw`^\s*[-*]\s+(${idSource})(?![\w-]|\.\d)`);
  const PIPE_ROW_DEF_RE = new RegExp(String.raw`^\s*\|\s*(?:\*\*)?(${idSource})(?:\*\*)?\s*\|`);
  const ROW_DEF_RE = new RegExp(String.raw`^\s*(${idSource})(?![\w-]|\.\d)`);
  const PAREN_DEF_RE = new RegExp(String.raw`\(((${idSource})(?:,\s*${idSource})*)\)`, "g");

  function idsIn(text) {
    const found = [];
    const taken = [];
    for (const m of text.matchAll(RANGE_RE)) {
      taken.push([m.index, m.index + m[0].length]);
      for (const id of expandRange(m[1], m[2])) found.push(id);
    }
    for (const m of text.matchAll(ID_RE)) {
      const insideRange = taken.some(([s, e]) => m.index >= s && m.index < e);
      if (!ignored.has(m[1]) && !/^\.\w/.test(text.slice(m.index + m[0].length)) && !insideRange) found.push(m[1]);
    }
    return found;
  }

  return { ID_RE, RANGE_RE, RANGE_TAIL_RE, ID_EXACT, LIST_DEF_RE, PIPE_ROW_DEF_RE, ROW_DEF_RE, PAREN_DEF_RE, idsIn };
}
