const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '../catalogues/qqq-algorithm-registry.json'), 'utf8'));

test('algorithm registry has unique IDs and consistent count', () => {
  assert.equal(registry.registry_id, 'QQQ-ALGORITHM-INTELLIGENCE');
  assert.equal(registry.status, 'DESIGN_ONLY');
  assert.equal(registry.algorithm_count, registry.algorithms.length);
  const ids = registry.algorithms.map((item) => item.algorithm_id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.length, 38);
});

test('all algorithms remain proposed, owned for assignment, reviewed independently and disabled for production', () => {
  for (const item of registry.algorithms) {
    assert.ok(item.algorithm_id && item.name && item.purpose);
    assert.ok(item.inputs.length && item.outputs.length && item.constraints.length);
    assert.equal(item.lifecycle_state, 'DESIGN_ONLY');
    assert.equal(item.production_enabled, false);
    assert.equal(item.owner, 'UNASSIGNED');
    assert.equal(item.independent_reviewer, 'REQUIRED');
    assert.equal(item.test_status, 'NOT_RUN');
    assert.equal(item.evidence_status, 'NOT_VERIFIED');
  }
});
