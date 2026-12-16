export const wordCount = (text) => (text.match(/\S+/g) ?? []).length;

export function budgetViolations({ sizes, caps, total }) {
  const entries = Object.entries(sizes);
  const over = entries
    .filter(([name, words]) => caps[name] !== undefined && words > caps[name])
    .map(([name, words]) => `${name}: ${words} words over its cap of ${caps[name]}; cut ${words - caps[name]}`);
  const missing = entries.filter(([name]) => caps[name] === undefined).map(([name]) => `${name}: no word cap`);
  const sum = entries.reduce((n, [, words]) => n + words, 0);
  const all = total !== undefined && sum > total ? [`total: ${sum} words over the cap of ${total}; cut ${sum - total}`] : [];
  return [...over, ...missing, ...all];
}

const REF = /^[A-Za-z0-9][\w.-]*(@[0-9a-f]{6,})?(:\S+)?$/;

export const isRef = (text) => REF.test(text) && !/\s/.test(text);

export const overWords = (text, limit) => wordCount(text ?? "") > limit;
