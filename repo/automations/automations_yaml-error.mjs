export function fail(no, message) {
  throw new YamlError(`line ${no}: ${message}`);
}

export class YamlError extends Error {}
