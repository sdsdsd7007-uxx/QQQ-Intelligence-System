const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateAction } = require('../tools/qqq-ops-toolkit/src/policy');

const validRead = { operation: 'analyze', mode: 'read_only', network: false };
test('explicit local read-only requests are allowed', () => {
  assert.equal(evaluateAction(validRead).allowed, true);
});
test('null, arrays and non-object requests fail closed', () => {
  for (const value of [null, undefined, [], 'analyze', 5]) assert.equal(evaluateAction(value).decision, 'HOLD');
});
test('network must be explicitly false and boolean', () => {
  for (const value of [undefined, true, 'false', 0, null]) assert.equal(evaluateAction({ ...validRead, network: value }).decision, 'HOLD');
});
test('unknown fields and non-local environments fail closed', () => {
  assert.equal(evaluateAction({ ...validRead, execute: true }).decision, 'HOLD');
  assert.equal(evaluateAction({ ...validRead, environment: 'production' }).decision, 'HOLD');
});
test('merge and synchronization are never permitted by this toolkit', () => {
  for (const operation of ['merge', 'sync', 'synchronize', 'deploy', 'delete']) assert.equal(evaluateAction({ ...validRead, operation }).decision, 'HOLD');
});
