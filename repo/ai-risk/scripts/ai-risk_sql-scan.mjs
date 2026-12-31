export function sqlFromDiff(text) {
  if (!text) return "";
  if (text.startsWith(NEW_FILE)) return text.slice(NEW_FILE.length);
  const added = [];
  let sawDiff = false;
  for (const line of text.split("\n")) {
    if (isDiffMeta(line)) {
      sawDiff = true;
      continue;
    }
    if (line.startsWith("+")) {
      sawDiff = true;
      added.push(line.slice(1));
    }
  }
  return sawDiff ? added.join("\n") : text;
}

export function statementsOf(text) {
  const parsed = splitStatements(stripSqlComments(sqlFromDiff(text)));
  if (parsed.bad) return ["UNPARSED"];
  return parsed.statements;
}

export function tableKey(match) {
  if (!match) return "";
  if (!match[2]) return `public.${unquote(match[1] || "")}`.toLowerCase();
  return `${unquote(match[1] || "public")}.${unquote(match[2])}`.toLowerCase();
}

function isDiffMeta(line) {
  return /^(diff |index |new file|deleted file|--- |\+\+\+ |@@ )/.test(line);
}

function stripSqlComments(text) {
  return text.replace(/--.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

function splitStatements(sql) {
  const statements = [];
  let buf = "";
  let i = 0;
  while (i < sql.length) {
    const next = readChunk(sql, i);
    if (next.bad) return { bad: true, statements: [] };
    if (next.semi) {
      statements.push(buf);
      buf = "";
      i = next.i;
      continue;
    }
    buf += next.text;
    i = next.i;
  }
  if (buf.trim()) statements.push(buf);
  return { bad: false, statements: statements.map((row) => row.trim()).filter(Boolean) };
}

function readChunk(sql, i) {
  const ch = sql[i];
  if (ch === "'" || ch === '"') return readQuoted(sql, i);
  if (ch === "$") {
    const dollar = readDollar(sql, i);
    if (dollar) return dollar;
  }
  if (ch === ";") return { semi: true, i: i + 1, text: "" };
  return { text: ch, i: i + 1 };
}

function readQuoted(sql, start) {
  const quote = sql[start];
  let text = quote;
  let j = start + 1;
  while (j < sql.length) {
    text += sql[j];
    if (sql[j] === quote && sql[j + 1] === quote) {
      text += sql[j + 1];
      j += 2;
      continue;
    }
    if (sql[j] === quote) return { text, i: j + 1 };
    j += 1;
  }
  return { bad: true };
}

function readDollar(sql, i) {
  const open = sql.slice(i).match(/^\$[A-Za-z0-9_]*\$/);
  if (!open) return null;
  const tag = open[0];
  const end = sql.indexOf(tag, i + tag.length);
  if (end < 0) return { bad: true };
  return { text: sql.slice(i, end + tag.length), i: end + tag.length };
}

function unquote(value) {
  return String(value || "").replaceAll('"', "");
}

const NEW_FILE = "new file\n";
