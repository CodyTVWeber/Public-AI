export function secretErrors(value, path = "$") {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => secretErrors(item, `${path}[${index}]`));
  }
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => {
      const here = `${path}.${key}`;
      const keyHit = secretKey(key) ? [`${here} names a secret`] : [];
      return [...keyHit, ...secretErrors(child, here)];
    });
  }
  if (typeof value === "string" && secretValue(value)) return [`${path} holds a secret-shaped value`];
  return [];
}

function secretKey(key) {
  return SECRET_KEY.test(key);
}

function secretValue(value) {
  if (PASSWORD_ASSIGN.test(value)) return true;
  if (PRIVATE_KEY.test(value)) return true;
  return false;
}

const SECRET_KEY = /(password|passwd|secret|token|api[_-]?key|private[_-]?key|credential)/i;
const PASSWORD_ASSIGN = /(password|passwd|secret|token)\s*[:=]\s*\S+/i;
const PRIVATE_KEY = /-----BEGIN [A-Z ]*PRIVATE KEY-----/;
