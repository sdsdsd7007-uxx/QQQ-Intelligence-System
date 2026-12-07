const test = require('node:test');
const assert = require('node:assert/strict');
const { listTools } = require('../tools/qqq-ops-toolkit/src/registry');
const { evaluateAction } = require('../tools/qqq-ops-toolkit/src/policy');
const { validateEvidenceRecord } = require('../tools/qqq-ops-toolkit/src/evidence');

test('registry exposes governed tool families without external connectivity', () => {
  const tools = listTools();
  assert.ok(tools.length >= 7);
  assert.ok(tools.every((tool) => tool.network === false));
  assert.ok(tools.some((tool) => tool.id === 'approval-controller'));
});

test('policy permits only explicit local offline analysis and simulation', () => {
  assert.equal(evaluateAction({ operation: 'analyze', mode: 'read_only', network: false }).allowed, true);
  assert.equal(evaluateAction({ operation: 'deploy', mode: 'simulation', network: false }).decision, 'HOLD');
  assert.equal(evaluateAction({ operation: 'inspect', mode: 'read_only', network: true }).decision, 'HOLD');
  assert.equal(evaluateAction({ operation: 'unknown', mode: 'read_only', network: false }).decision, 'HOLD');
  assert.equal(evaluateAction({ operation: 'inspect', mode: 'read_only' }).decision, 'HOLD');
});

test('policy rejects malformed network flags and malformed request structures', () => {
  for (const network of ['true', 'false', 0, 1, null, {}, []]) {
    assert.equal(evaluateAction({ operation: 'inspect', mode: 'read_only', network }).decision, 'HOLD');
  }
  for (const request of [null, [], 'inspect', 42]) {
    assert.equal(evaluateAction(request).decision, 'HOLD');
  }
  assert.equal(evaluateAction({ operation: 'inspect', mode: 'read_only', network: false, extra: true }).decision, 'HOLD');
  assert.equal(evaluateAction({ operation: 7, mode: 'read_only', network: false }).decision, 'HOLD');
  assert.equal(evaluateAction({ operation: 'inspect', mode: 'read_only', network: false, environment: {} }).decision, 'HOLD');
});

test('evidence validator accepts a complete record and rejects incomplete metadata', () => {
  const record = {
    schema_version: '1.0',
    record_id: 'EV-001',
    subject: 'Local prototype test',
    evidence_status: 'VERIFIED',
    action_state: 'PASS',
    owner: 'test-suite',
    source: { system: 'local-test', reference: 'test-fixture' },
    observed_at: '2026-12-07T08:00:00Z',
    review: { status: 'NOT_REQUESTED', reviewer: null },
    decision: 'NO_DECISION'
  };
  assert.equal(validateEvidenceRecord(record).valid, true);
  assert.equal(validateEvidenceRecord({}).valid, false);
});
