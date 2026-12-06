import { existsSync } from 'node:fs';

export function pickRoot(dir, fixturesDir) {
  if (dir && existsSync(dir)) return dir;
  if (fixturesDir && existsSync(fixturesDir)) return fixturesDir;
  return null;
}