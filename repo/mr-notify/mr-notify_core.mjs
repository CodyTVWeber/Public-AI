const DEFAULT_FORMAT = "{title}\\n{url}";
const DRAFT_PREFIX = /^\s*(draft:|\[draft\]|\(draft\))\s*/i;

export function parseConfig(text) {
  const blocks = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const head = line.match(/^\[(.+)\]$/);
    if (head) {
      blocks.push({ glob: head[1] });
      continue;
    }
    const sep = line.indexOf(":");
    if (sep < 0 || blocks.length === 0) continue;
    blocks[blocks.length - 1][line.slice(0, sep).trim()] = line.slice(sep + 1).trim();
  }
  return blocks;
}

function globToRegExp(glob) {
  const escaped = glob.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`);
}

export function repoPath(webUrl) {
  const match = webUrl.match(/^https?:\/\/([^/]+)\/(.+?)\/-\/merge_requests\/\d+/);
  return match ? `${match[1]}/${match[2]}` : null;
}

export function matchBlock(blocks, path) {
  return blocks.find((block) => globToRegExp(block.glob).test(path)) ?? null;
}

export function stackPosition(mr, mrs) {
  const parentOf = (cur) => mrs.find((m) => m !== cur && m.project_id === cur.project_id && m.source_branch === cur.target_branch);
  const childOf = (cur) => mrs.find((m) => m !== cur && m.project_id === cur.project_id && m.target_branch === cur.source_branch);
  const walk = (start, next) => {
    const seen = new Set([start]);
    for (let cur = next(start); cur && !seen.has(cur); cur = next(cur)) seen.add(cur);
    seen.delete(start);
    return seen;
  };
  const above = walk(mr, parentOf);
  const below = walk(mr, childOf);
  return { n: above.size + 1, total: new Set([mr, ...above, ...below]).size };
}

export function render(block, { n, total, title, url }) {
  const stacked = total > 1;
  const template = (stacked ? block.format : block.format_single ?? block.format) ?? DEFAULT_FORMAT;
  return template
    .replaceAll("{n}", String(n))
    .replaceAll("{total}", String(total))
    .replaceAll("{title}", title.replace(DRAFT_PREFIX, ""))
    .replaceAll("{url}", url)
    .split("\\n")
    .join("\n");
}

export function keyOf(mr) {
  return `${mr.project_id}!${mr.iid}`;
}

export function findTransitions(state, mrs) {
  const drafts = {};
  const ready = [];
  for (const mr of mrs) {
    const key = keyOf(mr);
    if (mr.draft) drafts[key] = true;
    else if (state.drafts?.[key]) ready.push(mr);
  }
  return { drafts, ready };
}

export function teamsCard(message) {
  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        content: {
          $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
          type: "AdaptiveCard",
          version: "1.4",
          body: message.split("\n").map((text) => ({ type: "TextBlock", text, wrap: true })),
        },
      },
    ],
  };
}
