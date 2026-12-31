export function buildAreaCatalog(files) {
  const areas = new Map();
  for (const rel of files || []) addPathAreas(areas, rel);
  return [...areas.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function areaMap(rows, areas) {
  const tallies = blankTallies(areas);
  for (const row of rows) applyIssueAreas(tallies, areas, row);
  return rankedAreas(tallies);
}

function blankTallies(areas) {
  return new Map(areas.map((area) => [area.name, { name: area.name, kind: area.kind, count: 0, issues: [] }]));
}

function applyIssueAreas(tallies, areas, row) {
  const text = `${row.title}\n${row.body}`.toLowerCase();
  for (const area of areas) {
    if (!mentionsArea(text, area)) continue;
    const slot = tallies.get(area.name);
    slot.count += 1;
    slot.issues.push(row.number);
  }
}

function rankedAreas(tallies) {
  return [...tallies.values()]
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function mentionsArea(text, area) {
  for (const token of area.tokens || []) {
    if (text.includes(String(token).toLowerCase())) return true;
  }
  return false;
}

function addPathAreas(areas, rel) {
  const parts = String(rel).split("/");
  if (parts[0] && parts[0] !== ".") addFolderArea(areas, parts[0]);
  const skill = skillName(parts);
  if (skill) addNamedArea(areas, { name: skill, kind: "skill", tokens: [skill, `skills/${skill}`] });
  if (parts[0] === "development" && parts[1] === "chains" && parts[2]) {
    addNamedArea(areas, { name: parts[2], kind: "chain", tokens: [parts[2], `chains/${parts[2]}`] });
  }
}

function addFolderArea(areas, name) {
  addNamedArea(areas, { name, kind: "folder", tokens: [name, `${name}/`] });
}

function addNamedArea(areas, area) {
  const key = `${area.kind}:${area.name}`;
  if (areas.has(key)) return;
  areas.set(key, area);
}

function skillName(parts) {
  const idx = parts.indexOf("skills");
  if (idx < 0 || !parts[idx + 1]) return "";
  return parts[idx + 1];
}
