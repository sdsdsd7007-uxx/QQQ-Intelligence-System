const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeReconciliation } = require('../tools/qqq-ops-toolkit/src/reconciliation');

function entity(id, overrides = {}) {
  return { id, tenant_id: 'tenant-1', scope_id: 'UG', version: 1, content_hash: 'hash-' + id + '-v1', updated_at: '2026-12-07T08:00:00Z', evidence_status: 'VERIFIED', source_ref: 'source:' + id, ...overrides };
}
function relationship(id, source_id, target_id, overrides = {}) {
  return { id, source_id, target_id, type: 'DEPENDS_ON', tenant_id: 'tenant-1', version: 1, content_hash: 'hash-' + id + '-v1', evidence_status: 'VERIFIED', source_ref: 'source:' + id, ...overrides };
}
function snapshot(entities = [], relationships = []) { return { entities, relationships }; }

test('identical entities and relationships match without mutations', () => {
  const a = entity('A'), b = entity('B'), edge = relationship('R1', 'A', 'B');
  const result = analyzeReconciliation({ local: snapshot([a, b], [edge]), remote: snapshot([a, b], [edge]) });
  assert.equal(result.valid, true);
  assert.equal(result.decision, 'NO_CONFLICTS_FOUND');
  assert.equal(result.counts.matched, 3);
  assert.equal(result.controls.writes_performed, false);
  assert.equal(result.controls.merges_performed, false);
  assert.equal(result.controls.synchronization_performed, false);
});
test('unmatched records are proposals requiring review, not sync successes', () => {
  const result = analyzeReconciliation({ local: snapshot([entity('local-only')]), remote: snapshot([entity('remote-only')]) });
  assert.equal(result.counts.local_only, 1);
  assert.equal(result.counts.remote_only, 1);
  assert.equal(result.decision, 'PROPOSAL_REVIEW');
  assert.equal(result.controls.synchronization_performed, false);
});
test('same-version content differences produce HOLD', () => {
  const result = analyzeReconciliation({ local: snapshot([entity('A')]), remote: snapshot([entity('A', { content_hash: 'different' })]) });
  assert.equal(result.decision, 'HOLD');
  assert.equal(result.counts.conflicts, 1);
});
test('version divergence requires source-of-truth review', () => {
  const result = analyzeReconciliation({ local: snapshot([entity('A', { version: 2, content_hash: 'hash-v2' })]), remote: snapshot([entity('A')]) });
  assert.equal(result.decision, 'HOLD');
  assert.equal(result.counts.version_divergence, 1);
});
test('tenant and scope mismatches fail closed', () => {
  const result = analyzeReconciliation({ local: snapshot([entity('A')]), remote: snapshot([entity('A', { tenant_id: 'tenant-2', scope_id: 'KE' })]) });
  assert.equal(result.decision, 'HOLD');
  assert.equal(result.counts.conflicts, 1);
});
test('orphan and cross-tenant relationships are blocked', () => {
  const local = snapshot([entity('A'), entity('B', { tenant_id: 'tenant-2' })], [relationship('ORPHAN', 'A', 'missing'), relationship('CROSS', 'A', 'B')]);
  const result = analyzeReconciliation({ local, remote: snapshot() });
  assert.equal(result.decision, 'HOLD');
  assert.equal(result.counts.orphan_relationships, 1);
  assert.equal(result.counts.cross_tenant_relationships, 1);
});
test('unverified provenance requires review', () => {
  const result = analyzeReconciliation({ local: snapshot([entity('A', { evidence_status: 'REPORTED' })]), remote: snapshot([entity('A')]) });
  assert.equal(result.decision, 'HOLD');
  assert.equal(result.counts.review_required, 1);
});
test('duplicate ids and unsupported fields invalidate input', () => {
  const duplicate = analyzeReconciliation({ local: snapshot([entity('A'), entity('A')]), remote: snapshot() });
  assert.equal(duplicate.valid, false);
  const extra = analyzeReconciliation({ local: { entities: [], relationships: [], execute: true }, remote: snapshot() });
  assert.equal(extra.valid, false);
  assert.equal(extra.controls.writes_performed, false);
});
test('logical relationship identity with different IDs requires explicit mapping', () => {
  const local = snapshot([entity('A'), entity('B')], [relationship('REL-LOCAL', 'A', 'B', { content_hash: 'same-edge' })]);
  const remote = snapshot([entity('A'), entity('B')], [relationship('REL-REMOTE', 'A', 'B', { content_hash: 'same-edge' })]);
  const result = analyzeReconciliation({ local, remote });
  assert.equal(result.decision, 'HOLD');
  assert.equal(result.counts.identifier_divergence, 1);
});
test('malformed snapshot arrays are rejected without throwing', () => {
  const result = analyzeReconciliation({ local: { entities: {}, relationships: [] }, remote: snapshot() });
  assert.equal(result.valid, false);
  assert.equal(result.decision, 'HOLD');
});
