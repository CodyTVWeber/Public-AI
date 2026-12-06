import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAdapter, adapterNames } from '../adapters/load.mjs';
import { harvestText } from './harvest-text.mjs';
import { fromHit } from './opportunity.mjs';
import { buildClusters } from './aggregate-lib.mjs';
import { inWindow, windowForCadence, windowRange } from './window.mjs';
import { buildReport } from './findings.mjs';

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
  return withReport({ opts, opportunities, access });
}

function withReport({ opts, opportunities, access }) {
  const cadence = opts.cadence || 'daily';
  const range = windowRange(opts.asOf || new Date().toISOString(), windowForCadence(cadence, opts.window));
  const kept = range ? opportunities.filter((row) => inWindow(row.occurred_at, range)) : opportunities;
  const clusters = buildClusters(kept, opts.min).clusters;
  const report = range ? buildReport({ opportunities: kept, clusters, access }, { cadence, range }) : null;
  return { opportunities: kept, clusters, access, report };
}

function wrapEnvelope(envelope) {
  return harvestText(envelope.messages).map((hit) => fromHit(hit, envelope));
}
