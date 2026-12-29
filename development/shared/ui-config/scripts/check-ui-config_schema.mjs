import { criticsErrors } from "./check-ui-config_critics.mjs";

const KEY_RADIUS = "radius";
const COLOR_KEYS = ["palette", "surfaces", "accent"];
const TOKEN_REQUIRED = ["typography", KEY_RADIUS, "motion"];
const DEPTH_KEYS = ["elevation", "light"];
const OVERRIDE_KEYS = ["era_floor", "slop_ceiling"];

export function validateConfig(value) {
  if (!isObject(value)) return ["config must be an object"];
  return [
    ...appErrors(value.app),
    ...vibeErrors(value),
    ...tokenErrors(value.tokens),
    ...chromeErrors(value.chrome),
    ...avoidErrors(value.avoid),
    ...overrideErrors(value.overrides),
    ...criticsErrors(value.critics),
  ];
}

function appErrors(app) {
  if (!isObject(app)) return ["app must be an object"];
  const nameOk = nonEmptyString(app.name);
  const idOk = nonEmptyString(app.id);
  if (!nameOk && "name" in app) return ["app.name must be a non-empty string"];
  if (!idOk && "id" in app) return ["app.id must be a non-empty string"];
  if (!nameOk && !idOk) return ["app must have non-empty name and/or id"];
  return [];
}

function vibeErrors(value) {
  const vibeOk = nonEmptyString(value.vibe);
  const personalityOk = nonEmptyString(value.personality);
  if ("vibe" in value && !vibeOk) return ["vibe must be a non-empty string"];
  if ("personality" in value && !personalityOk) return ["personality must be a non-empty string"];
  if (!vibeOk && !personalityOk) return ["vibe and/or personality must be a non-empty string"];
  return [];
}

function tokenErrors(tokens) {
  if (!isObject(tokens)) return ["tokens must be an object"];
  const errors = TOKEN_REQUIRED.filter((key) => !tokenValueOk(tokens[key], key === KEY_RADIUS))
    .map((key) => "tokens." + key + " must be a string, object" + (key === KEY_RADIUS ? ", or number" : ""));
  if (!COLOR_KEYS.some((key) => tokenValueOk(tokens[key], false))) {
    errors.push("tokens must include palette, surfaces, and/or accent");
  }
  if (!DEPTH_KEYS.some((key) => tokenValueOk(tokens[key], false))) {
    errors.push("tokens must include elevation or light");
  }
  return errors;
}

function tokenValueOk(value, allowNumber) {
  if (nonEmptyString(value) || isObject(value)) return true;
  return allowNumber && typeof value === "number" && Number.isFinite(value);
}

function chromeErrors(chrome) {
  if (nonEmptyString(chrome) || isObject(chrome)) return [];
  return ["chrome must be a non-empty string or object"];
}

function avoidErrors(avoid) {
  const ok = Array.isArray(avoid) && avoid.length && avoid.every((item) => nonEmptyString(item));
  return ok ? [] : ["avoid must be a non-empty string array"];
}

function overrideErrors(overrides) {
  if (overrides === undefined) return [];
  if (!isObject(overrides)) return ["overrides must be an object"];
  return OVERRIDE_KEYS.filter((key) => key in overrides && !overrideValueOk(overrides[key]))
    .map((key) => "overrides." + key + " must be a string or number");
}

function overrideValueOk(value) {
  return nonEmptyString(value) || (typeof value === "number" && Number.isFinite(value));
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
