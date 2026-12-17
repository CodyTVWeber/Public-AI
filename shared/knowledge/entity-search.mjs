export function searchEntities(entities, query, textOf = () => "") {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return entities;
  const WEIGHT = { title: 4, key: 2, body: 1 };
  const scoreOf = (entity) => {
    const places = { title: entity.title.toLowerCase(), key: entity.key.toLowerCase(), body: `${entity.fields.map((field) => field[1]).join(" ")} ${textOf(entity)}`.toLowerCase() };
    let score = 0;
    for (const term of terms) {
      const found = Object.keys(WEIGHT).filter((place) => places[place].includes(term));
      if (!found.length) return 0;
      score += found.reduce((sum, place) => sum + WEIGHT[place], 0);
    }
    return score;
  };
  return entities
    .map((entity, order) => ({ entity, order, score: scoreOf(entity) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map((hit) => hit.entity);
}
