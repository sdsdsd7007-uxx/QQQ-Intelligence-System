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
