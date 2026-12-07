'use strict';

const { performance } = require('node:perf_hooks');
const {
  STRATEGIC_LAYER,
  resolveDependencyOrder,
  getDependencyCacheStats
} = require('../architecture/v50/control-plane/autopilot-planner');

const iterations = Math.max(1, Math.min(
  Number.parseInt(process.argv[2] || '50000', 10) || 50000,
  1000000
));
const roots = STRATEGIC_LAYER.autopilots.map((item) => item.maps_to[0]);
const uniqueRoots = [...new Set(roots)];

for (const root of uniqueRoots) resolveDependencyOrder([root]);
const before = getDependencyCacheStats();
const start = performance.now();

for (let index = 0; index < iterations; index += 1) {
  resolveDependencyOrder([uniqueRoots[index % uniqueRoots.length]]);
}

const elapsedMs = performance.now() - start;
const after = getDependencyCacheStats();

process.stdout.write(JSON.stringify({
  benchmark: 'qqq-v50-dependency-resolution',
  iterations,
  unique_root_count: uniqueRoots.length,
  elapsed_ms: Number(elapsedMs.toFixed(3)),
  operations_per_second: Math.round(iterations / (elapsedMs / 1000)),
  cache_hits_during_run: after.hits - before.hits,
  cache_entries: after.entries,
  cache_max_entries: after.max_entries,
  environment: 'LOCAL_DIAGNOSTIC_ONLY',
  production_capacity_claim: false
}, null, 2) + '\n');
