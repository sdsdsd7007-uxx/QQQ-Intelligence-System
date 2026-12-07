'use strict';

const { performance } = require('node:perf_hooks');
const {
  OPERATIONAL_CATALOGUE,
  STRATEGIC_LAYER,
  resolveDependencyOrder,
  getDependencyCacheStats
} = require('../architecture/v50/control-plane/autopilot-planner');

const parsedIterations = Number.parseInt(process.argv[2] || '50000', 10);
const iterations = Number.isFinite(parsedIterations)
  ? Math.max(1000, Math.min(parsedIterations, 1000000))
  : 50000;
const roots = [...new Set(STRATEGIC_LAYER.autopilots.map((item) => item.maps_to[0]))];
if (roots.length === 0) throw new Error('No strategic autopilot roots are registered.');

const uncachedCatalogue = {
  ...OPERATIONAL_CATALOGUE,
  autopilots: OPERATIONAL_CATALOGUE.autopilots.map((item) => ({
    ...item,
    dependencies: [...(item.dependencies || [])]
  }))
};

for (const root of roots) {
  resolveDependencyOrder([root]);
  resolveDependencyOrder([root], uncachedCatalogue);
}

function measure(label, resolver) {
  const start = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    resolver(roots[index % roots.length]);
  }
  const elapsedMs = performance.now() - start;
  return {
    mode: label,
    iterations,
    elapsed_ms: Number(elapsedMs.toFixed(3)),
    operations_per_second: Math.round(iterations / (elapsedMs / 1000))
  };
}

const cacheBefore = getDependencyCacheStats();
const cached = measure('canonical_cached', (root) => resolveDependencyOrder([root]));
const cacheAfter = getDependencyCacheStats();
const uncached = measure('custom_catalogue_uncached', (root) =>
  resolveDependencyOrder([root], uncachedCatalogue)
);

process.stdout.write(JSON.stringify({
  benchmark: 'qqq-v50-dependency-resolution',
  root_count: roots.length,
  results: [cached, uncached],
  observed_speedup_ratio: Number(
    (cached.operations_per_second / Math.max(1, uncached.operations_per_second)).toFixed(2)
  ),
  cache_hits_during_cached_run: cacheAfter.hits - cacheBefore.hits,
  cache_entries: cacheAfter.entries,
  cache_max_entries: cacheAfter.max_entries,
  environment: 'LOCAL_OR_CI_DIAGNOSTIC_ONLY',
  production_capacity_claim: false
}, null, 2) + '\n');
