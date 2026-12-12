import { classifyUrgency, dueText, epochDay, urgencyLabel } from "./morning-brief_queue-time.mjs";

export function fillSections(todos, spec) {
  const bags = spec.sections.map(emptyBag);
  for (const todo of todos) routeTodo(todo, bags, spec.todayIso);
  for (const bag of bags) bag.items.sort(compareItems);
  return bags.map(publicSection);
}

export function footerOf(config, sections) {
  const custom = String(config?.footer ?? "").trim();
  if (custom) return custom;
  return sections.map((section) => section.source).filter(Boolean).join(" · ");
}

export function countUrgency(items) {
  const counts = { overdue: 0, today: 0, week: 0, later: 0 };
  for (const item of items) counts[item.urgency] += 1;
  return counts;
}

function emptyBag(section) {
  return {
    id: String(section?.id ?? ""),
    name: String(section?.name ?? ""),
    source: String(section?.source ?? ""),
    note: String(section?.note ?? ""),
    match_tags: section?.match_tags,
    match_area: section?.match_area,
    default: section?.default === true,
    items: [],
  };
}

function publicSection(bag) {
  return { id: bag.id, name: bag.name, source: bag.source, note: bag.note, items: bag.items };
}

function routeTodo(todo, bags, todayIso) {
  const bag = bags.find((item) => matchesSection(todo, item));
  if (!bag) return;
  bag.items.push(decorate(todo, todayIso));
}

function matchesSection(todo, section) {
  if (tagHit(todo, section.match_tags)) return true;
  if (areaHit(todo, section.match_area)) return true;
  return section.default === true;
}

function tagHit(todo, match) {
  const want = normTags(match);
  if (want.length === 0) return false;
  return normTags(todo?.tags).some((tag) => want.includes(tag));
}

function areaHit(todo, match) {
  const area = String(todo?.area ?? "").trim().toLowerCase();
  const want = String(match ?? "").trim().toLowerCase();
  return Boolean(want) && area === want;
}

function decorate(todo, todayIso) {
  const urgency = classifyUrgency(todo?.due, todayIso);
  return {
    ...todo,
    urgency,
    urgency_label: urgencyLabel(urgency),
    due_text: dueText(todo?.due),
    who: whoOf(todo),
  };
}

function whoOf(todo) {
  return String(todo?.who ?? todo?.owner ?? "").trim();
}

function compareItems(a, b) {
  const rank = (RANK[a.urgency] ?? RANK.later) - (RANK[b.urgency] ?? RANK.later);
  return rank !== 0 ? rank : compareDue(a.due, b.due);
}

function compareDue(a, b) {
  const da = epochDay(a);
  const db = epochDay(b);
  if (da == null && db == null) return 0;
  if (da == null) return 1;
  if (db == null) return -1;
  return da - db;
}

function normTags(value) {
  return list(value).map((tag) => String(tag).trim().toLowerCase()).filter(Boolean);
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

const RANK = { overdue: 0, today: 1, week: 2, later: 3 };
