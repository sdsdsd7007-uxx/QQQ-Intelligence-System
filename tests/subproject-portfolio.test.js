const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Q / QZ / QQQ subproject catalogue has the approved 8/6/6 decomposition', () => {
  const file = path.resolve(__dirname, '../catalogues/q-qz-qqq-subproject-portfolio.json');
  const c = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(c.schema_version, '1.0');
  assert.equal(c.disposition, 'DESIGN_ONLY');
  assert.equal(c.records.length, 20);
  assert.deepEqual(c.counts, { Q: 8, QZ: 6, QQQ: 6, total: 20 });
  const ids = c.records.map(x => x.subproject_id);
  assert.equal(new Set(ids).size, 20);
  assert.deepEqual(ids.filter(x => x.startsWith('Q-')).length, 8);
  assert.deepEqual(ids.filter(x => x.startsWith('QZ-')).length, 6);
  assert.deepEqual(ids.filter(x => x.startsWith('QQQ-')).length, 6);
});

test('every proposed subproject remains non-executable and uninstantiated', () => {
  const file = path.resolve(__dirname, '../catalogues/q-qz-qqq-subproject-portfolio.json');
  const c = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const x of c.records) {
    assert.equal(x.lifecycle_state, 'DRAFT_PROPOSED');
    assert.equal(x.action_state, 'NOT_RUN');
    assert.equal(x.evidence_status, 'UNKNOWN');
    assert.equal(x.execution_authorized, false);
    assert.equal(x.production_enabled, false);
    assert.equal(x.owner, 'UNASSIGNED');
    assert.equal(x.independent_reviewer, 'REQUIRED');
    assert.equal(x.autonomy_ceiling, 'A3');
    assert.equal(x.network_requirement, 'NONE');
    assert.ok(Array.isArray(x.dependencies));
    assert.ok(Array.isArray(x.existing_module_alignment));
  }
});

test('all declared dependencies resolve to an existing subproject ID', () => {
  const file = path.resolve(__dirname, '../catalogues/q-qz-qqq-subproject-portfolio.json');
  const c = JSON.parse(fs.readFileSync(file, 'utf8'));
  const ids = new Set(c.records.map(x => x.subproject_id));
  for (const x of c.records) {
    for (const dep of x.dependencies) assert.ok(ids.has(dep), x.subproject_id + ' has unresolved dependency ' + dep);
  }
});

test('subproject dependency graph is acyclic', () => {
  const file = path.resolve(__dirname, '../catalogues/q-qz-qqq-subproject-portfolio.json');
  const c = JSON.parse(fs.readFileSync(file, 'utf8'));
  const byId = new Map(c.records.map(x => [x.subproject_id, x]));
  const visiting = new Set();
  const visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error('Dependency cycle detected at ' + id);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dep of byId.get(id).dependencies) visit(dep);
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of byId.keys()) visit(id);
  assert.equal(visited.size, c.records.length);
});
