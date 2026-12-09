export function resolveConfig(raw) {
  const src = objectOf(raw);
  const identity = objectOf(src.identity);
  return {
    printer: printerOf(src, identity),
    lp_options: lpOptionsOf(src, identity),
    coords: coordsOf(src, identity),
    todos_adapter: adapterOf(src, identity),
  };
}

function printerOf(src, identity) {
  return printerName(src.printer) || printerName(identity.printer);
}

function printerName(field) {
  if (typeof field === STR) return field.trim();
  const name = objectOf(field).name;
  return typeof name === STR ? name.trim() : "";
}

function lpOptionsOf(src, identity) {
  const lists = [
    objectOf(src.print).options,
    src.lp_options,
    objectOf(src.printer).lp_options,
    objectOf(identity.printer).lp_options,
  ];
  return lists.map(stringList).find((list) => list.length > 0) ?? [];
}

function coordsOf(src, identity) {
  return latLon(objectOf(src.coords).lat, objectOf(src.coords).lon)
    || latLon(identity.wx_lat, identity.wx_lon);
}

function adapterOf(src, identity) {
  return firstString(
    objectOf(src.todos).adapter,
    src.adapter,
    src.todos_adapter,
    identity.todos_adapter,
  );
}

function latLon(lat, lon) {
  if (missing(lat) || missing(lon)) return null;
  const a = Number(lat);
  const b = Number(lon);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return { lat: a, lon: b };
}

function firstString(...values) {
  return values.map(trimmed).find(Boolean) ?? "";
}

function trimmed(value) {
  return typeof value === STR ? value.trim() : "";
}

function stringList(value) {
  return Array.isArray(value) ? value.map(String).filter((item) => item.length > 0) : [];
}

function objectOf(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value;
}

function missing(value) {
  return value === undefined || value === null || value === "";
}

const STR = "string";
