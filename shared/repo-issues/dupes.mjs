export const TITLE_SIM_MIN = 0.6;
export const SCORE_SCALE = 1000;

export function normalizeTitle(title) {
  const raw = String(title || "").toLowerCase();
  const stripped = stripTypePrefix(raw);
  return stripped.replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

export function titleSimilarity(a, b) {
  const left = wordSet(normalizeTitle(a));
  const right = wordSet(normalizeTitle(b));
  if (!left.size || !right.size) return 0;
  return jaccard(left, right);
}

export function duplicateClusters(rows) {
  return clusterPairs(pairHits(rows), rows);
}

function stripTypePrefix(title) {
  return title.replace(
    /^(feat|fix|chore|docs|refactor|test|ci|build|style|perf)(\([^)]*\))?:\s*/i,
    "",
  );
}

function pairHits(rows) {
  const pairs = [];
  for (let i = 0; i < rows.length; i += 1) addPairsFor(pairs, rows, i);
  return pairs;
}

function addPairsFor(pairs, rows, i) {
  for (let j = i + 1; j < rows.length; j += 1) {
    const score = titleSimilarity(rows[i].title, rows[j].title);
    if (score >= TITLE_SIM_MIN) {
      pairs.push({ a: rows[i].number, b: rows[j].number, score: roundScore(score) });
    }
  }
}

function clusterPairs(pairs, rows) {
  const parent = new Map(rows.map((row) => [row.number, row.number]));
  for (const pair of pairs) unionFind(parent, pair);
  return groupClusters(parent, rows, pairs);
}

function groupClusters(parent, rows, pairs) {
  const groups = new Map();
  for (const row of rows) {
    const root = findRoot(parent, row.number);
    const list = groups.get(root) || [];
    list.push(row.number);
    groups.set(root, list);
  }
  return [...groups.values()]
    .filter((nums) => nums.length > 1)
    .map((nums) => slimCluster(nums, rows, pairs))
    .sort(byClusterSize);
}

function slimCluster(nums, rows, pairs) {
  const sorted = nums.slice().sort((a, b) => a - b);
  return {
    numbers: sorted,
    titles: sorted.map((num) => titleOf(rows, num)),
    score: maxPairScore(pairs, sorted),
  };
}

function titleOf(rows, num) {
  return rows.find((row) => row.number === num)?.title || "";
}

function maxPairScore(pairs, sorted) {
  let max = 0;
  for (const pair of pairs) {
    if (sorted.includes(pair.a) && sorted.includes(pair.b)) max = Math.max(max, pair.score);
  }
  return max;
}

function byClusterSize(a, b) {
  return b.numbers.length - a.numbers.length || a.numbers[0] - b.numbers[0];
}

function jaccard(left, right) {
  let same = 0;
  for (const word of left) if (right.has(word)) same += 1;
  return same / (left.size + right.size - same);
}

function wordSet(text) {
  return new Set(String(text).split(" ").filter(Boolean));
}

function roundScore(value) {
  return Math.round(value * SCORE_SCALE) / SCORE_SCALE;
}

function findRoot(parent, key) {
  const root = parent.get(key);
  if (root === key) return key;
  const next = findRoot(parent, root);
  parent.set(key, next);
  return next;
}

function unionFind(parent, pair) {
  const ra = findRoot(parent, pair.a);
  const rb = findRoot(parent, pair.b);
  if (ra !== rb) parent.set(ra, rb);
}
