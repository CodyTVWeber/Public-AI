import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAdapter, adapterNames } from '../adapters/load.mjs';
import { harvestText } from './harvest-text.mjs';
import { fromHit } from './opportunity.mjs';
import { buildClusters } from './aggregate-lib.mjs';

export function runLookback(opts) {
  const sources = opts.sources.length ? opts.sources : adapterNames();
  const opportunities = [];
  const access = [];
  const fixturesRoot = join(dirname(fileURLToPath(import.meta.url)), '..', 'tests', 'fixtures');
  for (const source of sources) {
    const adapter = loadAdapter(source);
    const fixturesDir = opts.fixtures ? join(fixturesRoot, source) : opts.fixturesDir;
    access.push({ source, ...adapter.access() });
    for (const envelope of adapter.load({ dir: opts.dir, fixturesDir })) {
      opportunities.push(...wrapEnvelope(envelope));
    }
  }
  return { opportunities, clusters: buildClusters(opportunities, opts.min).clusters, access };
}

function wrapEnvelope(envelope) {
  return harvestText(envelope.messages).map((hit) => fromHit(hit, envelope));
}