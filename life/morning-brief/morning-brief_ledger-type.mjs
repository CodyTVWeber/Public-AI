export function wrapText(text, fontSize, maxWidth) {
  return fillLines(wrapTokens(text, fontSize, maxWidth), fontSize, maxWidth);
}

export function courierWidth(text, size) {
  return String(text).length * size * COURIER_RATIO;
}

export function helveticaWidth(text, size) {
  let w = 0;
  for (const ch of String(text)) w += helveticaUnits(ch);
  return (w * size) / UNIT_SCALE;
}

function wrapTokens(text, fontSize, maxWidth) {
  return String(text ?? "").split(/\s+/).filter(Boolean).flatMap((word) => splitWord(word, fontSize, maxWidth));
}

function fillLines(tokens, fontSize, maxWidth) {
  if (tokens.length === 0) return [""];
  const state = { lines: [], line: "", fontSize, maxWidth };
  for (const word of tokens) pushWrappedWord(state, word);
  if (state.line) state.lines.push(state.line);
  return state.lines;
}

function pushWrappedWord(state, word) {
  const next = state.line ? `${state.line} ${word}` : word;
  if (helveticaWidth(next, state.fontSize) <= state.maxWidth) {
    state.line = next;
    return;
  }
  if (state.line) state.lines.push(state.line);
  state.line = word;
}

function splitWord(word, fontSize, maxWidth) {
  if (helveticaWidth(word, fontSize) <= maxWidth) return [word];
  return cutWord(word, fontSize, maxWidth);
}

function cutWord(word, fontSize, maxWidth) {
  const parts = [];
  let cut = "";
  for (const ch of word) {
    const next = cut + ch;
    if (helveticaWidth(next, fontSize) > maxWidth && cut) {
      parts.push(cut);
      cut = ch;
      continue;
    }
    cut = next;
  }
  if (cut) parts.push(cut);
  return parts.length ? parts : [word];
}

function helveticaUnits(ch) {
  const i = ch.charCodeAt(0) - ASCII_SPACE;
  if (i < 0 || i >= HELVETICA_COUNT) return MISSING_WIDTH;
  return Number(HELVETICA_PACK.slice(i * WIDTH_DIGITS, i * WIDTH_DIGITS + WIDTH_DIGITS));
}

const COURIER_RATIO = 0.6;
const UNIT_SCALE = 1000;
const ASCII_SPACE = 32;
const WIDTH_DIGITS = 4;
const MISSING_WIDTH = 500;
const HELVETICA_PACK = "02780278035505560556088906670222033303330389058402780333027802780556055605560556055605560556055605560556027802780584058405840556101506670667072207220667061107780722027805000667055608330722077806670778072206670611072206670944066706670611027802780278046905560222055605560500055605560278055605560222022205000222083305560556055605560333050002780556050007220500050005000334026003340584";
const HELVETICA_COUNT = HELVETICA_PACK.length / WIDTH_DIGITS;
