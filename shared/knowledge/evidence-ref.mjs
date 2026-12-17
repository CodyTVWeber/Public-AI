export function evidenceHtml(escapedText) {
  const EVIDENCE = /(?:(?<![\w@>])(?<repo>[A-Za-z][\w.-]*)|(?<link><a [^>]*>[A-Za-z][\w.-]*<\/a>))@(?<sha>[0-9a-f]{7,40}):(?<path>[^\s,;():]*[^\s,;():.])(?::(?<lines>\d+(?:-\d+)?))?(?![\w/-])/g;
  const render = (...match) => {
    const { repo, link, sha, path, lines } = match.at(-1);
    const range = lines ? `<span class="lines"> L${lines}</span>` : "";
    if (link) return `<span class="src">${link}<code>@${sha}:${path}</code>${range}</span>`;
    return `<span class="src"><code>${repo}@${sha}:${path}</code>${range}</span>`;
  };
  return escapedText.replace(EVIDENCE, render);
}
