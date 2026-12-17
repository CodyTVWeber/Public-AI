export function evidenceHtml(escapedText) {
  const EVIDENCE = /(?<![\w@>])(?<repo>[A-Za-z][\w.-]*)@(?<sha>[0-9a-f]{7,40}):(?<path>[^\s,;():]*[^\s,;():.])(?::(?<lines>\d+(?:-\d+)?))?(?![\w/-])/g;
  const render = (...match) => {
    const { repo, sha, path, lines } = match.at(-1);
    const range = lines ? `<span class="lines"> L${lines}</span>` : "";
    return `<span class="src"><code>${repo}@${sha}:${path}</code>${range}</span>`;
  };
  return escapedText.replace(EVIDENCE, render);
}
