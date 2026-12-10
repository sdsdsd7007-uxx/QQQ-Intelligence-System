'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../src/evidence-first-metrics');

test('proof and truth ratios handle empty denominators explicitly', () => {
  assert.equal(m.proofRatio(0, 0), null);
  assert.equal(m.truthRatio(4, 8), 0.5);
});

test('progression ratio is N/A when planned progress is zero', () => {
  assert.equal(m.progressionRatio(0, 0), null);
  assert.equal(m.progressionRatio(0.45, 0.5), 0.9);
});

test('weighted progress never counts UNKNOWN as complete', () => {
  const result = m.weightedProgress([
    { weight: 2, status: 'PASS' },
    { weight: 1, status: 'UNKNOWN' },
    { weight: 1, status: 'FAIL' }
  ]);
  assert.equal(result.progress, 0.5);
  assert.equal(result.unknownWeight, 1);
  assert.equal(result.unknownCountedAsComplete, false);
});

test('weighted progress rejects invalid statuses and zero weights', () => {
  assert.throws(() => m.weightedProgress([{ weight: 1, status: 'DONE' }]), TypeError);
  assert.throws(() => m.weightedProgress([{ weight: 0, status: 'PASS' }]), RangeError);
});

test('critical mandatory gate failure forces effective health to zero', () => {
  const result = m.healthScore([{ value: 1, weight: 10 }, { value: 0.8, weight: 1 }], true);
  assert.equal(result.effective, 0);
  assert.equal(result.hardGateFailed, true);
});

test('health indicators are range checked', () => {
  assert.throws(() => m.healthScore([{ value: 1.1, weight: 1 }]), RangeError);
});

test('keep score follows the normalized five-factor rubric', () => {
  const score = m.keepScore({ value: 5, usage: 5, learning: 5, complexity: 0, maintenance: 0 });
  assert.equal(score, 5);
});

test('attention cost includes the context-switch multiplier', () => {
  assert.equal(m.attentionCost([
    { frequency: 4, minutesPerEvent: 5, contextSwitchMultiplier: 2 }
  ]), 40);
});

test('attention efficiency is undefined when attention hours are zero', () => {
  assert.equal(m.attentionEfficiency(5, 0), null);
});

test('release gate never grants production authorization', () => {
  const pass = m.releaseGate({ mandatoryGates: ['PASS', 'PASS'], criticalBlockers: 0 });
  assert.equal(pass.eligibleForHumanReleaseReview, true);
  assert.equal(pass.productionAuthorized, false);
  const hold = m.releaseGate({ mandatoryGates: ['PASS', 'UNKNOWN'], criticalBlockers: 0 });
  assert.equal(hold.decision, 'HOLD');
});

test('negative and non-finite metric inputs are rejected', () => {
  assert.throws(() => m.ratio(-1, 2), TypeError);
  assert.throws(() => m.progressionRatio(1, Infinity), TypeError);
});
