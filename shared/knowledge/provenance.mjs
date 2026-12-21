export const TIERS = ["fast", "standard", "smart"];

export function provenanceViolations(facts) {
  return facts.flatMap((fact) => factViolations(fact).map((m) => `fact ${fact.id}: ${m}`));
}

function factViolations({ by, verifiedBy }) {
  if (by === undefined && verifiedBy === undefined) return [];
  if (rankOf(by) < 0) return [`unknown by "${by}"`];
  if (verifiedBy === undefined) return by === "fast" ? ["by fast needs verifiedBy from a higher tier"] : [];
  if (rankOf(verifiedBy) < 0) return [`unknown verifiedBy "${verifiedBy}"`];
  return rankOf(verifiedBy) > rankOf(by) ? [] : [`verifiedBy ${verifiedBy} is not above by ${by}`];
}

function rankOf(tier) {
  return TIERS.indexOf(tier);
}
