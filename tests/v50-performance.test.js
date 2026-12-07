'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  resolveDependencyOrder,
  getDependencyCacheStats
} = require('../architecture/v50/control-plane/autopilot-planner');

test('default dependency composition is reused without exposing the cached array', () => {
  const roots = ['AP01_EVIDENCE_SENTINEL'];
  const before = getDependencyCacheStats();
  const first = resolveDependencyOrder(roots);
  const second = resolveDependencyOrder(roots);
  const after = getDependencyCacheStats();

  assert.deepEqual(second, first);
  assert.notStrictEqual(second, first, 'callers receive independent array containers');
  assert.ok(after.hits >= before.hits + 1, 'second resolution should be a cache hit');
  assert.ok(after.entries <= after.max_entries, 'cache must remain bounded');
});

test('custom catalogues bypass the static cache and preserve cycle detection', () => {
  const custom = {
    autopilots: [
      { autopilot_id: 'CACHE_TEST_A', dependencies: ['CACHE_TEST_B'] },
      { autopilot_id: 'CACHE_TEST_B', dependencies: ['CACHE_TEST_A'] }
    ]
  };
  assert.throws(
    () => resolveDependencyOrder(['CACHE_TEST_A'], custom),
    /cycle detected/i
  );
});

test('canonical catalogues are immutable and dependency roots are bounded', () => {
  const { OPERATIONAL_CATALOGUE } = require('../architecture/v50/control-plane/autopilot-planner');
  assert.equal(Object.isFrozen(OPERATIONAL_CATALOGUE), true);
  assert.equal(Object.isFrozen(OPERATIONAL_CATALOGUE.autopilots), true);
  assert.equal(Object.isFrozen(OPERATIONAL_CATALOGUE.autopilots[0].dependencies), true);
  assert.throws(() => resolveDependencyOrder('not-an-array'), /array/i);
  assert.throws(() => resolveDependencyOrder(Array(33).fill('AP01_EVIDENCE_SENTINEL')), /32/i);
});

test('cached dependency results cannot mutate the canonical dependency graph', () => {
  const first = resolveDependencyOrder(['AP01_EVIDENCE_SENTINEL']);
  assert.throws(() => { first[0].name = 'tampered'; }, TypeError);
  const second = resolveDependencyOrder(['AP01_EVIDENCE_SENTINEL']);
  assert.notEqual(second[0].name, 'tampered');
});

test('dependency cache remains bounded and refreshes recently used entries', () => {
  const { OPERATIONAL_CATALOGUE } = require('../architecture/v50/control-plane/autopilot-planner');
  const ids = OPERATIONAL_CATALOGUE.autopilots.map((item) => item.autopilot_id);
  const hotKey = [ids[0]];
  const before = getDependencyCacheStats();
  const generatedKeys = [];

  outer: for (const a of ids) {
    for (const b of ids) {
      for (const d of ids) {
        generatedKeys.push([a, b, d]);
        if (generatedKeys.length >= 140) break outer;
      }
    }
  }

  for (const roots of generatedKeys.slice(0, 100)) resolveDependencyOrder(roots);
  // Touch the hot key after the first wave; an LRU cache must retain it
  // while the remaining 40 distinct entries are inserted.
  resolveDependencyOrder(hotKey);
  for (const roots of generatedKeys.slice(100)) resolveDependencyOrder(roots);

  const full = getDependencyCacheStats();
  assert.equal(full.entries, full.max_entries);
  const hitsBeforeHotRead = full.hits;
  resolveDependencyOrder(hotKey);
  const afterHotRead = getDependencyCacheStats();
  assert.equal(afterHotRead.hits, hitsBeforeHotRead + 1, 'recently refreshed entry should remain cached');
  assert.ok(afterHotRead.entries <= 128);
  assert.ok(full.misses >= before.misses + 141);
});
