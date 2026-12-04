'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  evaluateTraceabilityCoverage,
  evaluateMeanAbsoluteError,
  evaluateEvidenceAdjustedAlignment,
  paretoFront
} = require('../src/formula-engine');

test('traceability coverage calculates only valid, non-empty compatible counts', () => {
  assert.deepEqual(evaluateTraceabilityCoverage({ linked_required_elements: 8, total_required_elements: 10 }), { status: 'PASS', value: 0.8, reason: null });
  assert.equal(evaluateTraceabilityCoverage({ linked_required_elements: 0, total_required_elements: 0 }).status, 'HOLD');
  assert.equal(evaluateTraceabilityCoverage({ linked_required_elements: 11, total_required_elements: 10 }).status, 'INVALID_INPUT');
  assert.equal(evaluateTraceabilityCoverage({ linked_required_elements: null, total_required_elements: 10 }).status, 'HOLD');
});

test('MAE requires paired finite observations and explicit matching dimensions', () => {
  const base = { actual: [2, 4], predicted: [1, 6], actualUnit: 'kg', predictedUnit: 'kg', actualDimension: 'mass', predictedDimension: 'mass' };
  assert.equal(evaluateMeanAbsoluteError(base).value, 1.5);
  assert.equal(evaluateMeanAbsoluteError({ ...base, predictedUnit: 'm' }).status, 'INVALID_INPUT');
  assert.equal(evaluateMeanAbsoluteError({ ...base, actual: [1], predicted: [] }).status, 'INVALID_INPUT');
  assert.equal(evaluateMeanAbsoluteError({ ...base, actual: [1, NaN] }).status, 'INVALID_INPUT');
  assert.equal(evaluateMeanAbsoluteError({ ...base, actualUnit: null }).status, 'HOLD');
  assert.equal(evaluateMeanAbsoluteError({ ...base, actual: [], predicted: [] }).status, 'HOLD');
  const tooMany = Array(100001).fill(1);
  assert.equal(evaluateMeanAbsoluteError({ ...base, actual: tooMany, predicted: tooMany }).reason, 'OBSERVATION_LIMIT_EXCEEDED');
});

test('alignment validates weights, bounds, uncertainty and hard gates before scoring', () => {
  const base = { weights: [0.5, 0.5], scores: [1, 0.5], maturity: [1, 1], mandatoryGates: [{ id: 'safety', status: 'PASS' }] };
  assert.equal(evaluateEvidenceAdjustedAlignment(base).value, 0.75);
  assert.equal(evaluateEvidenceAdjustedAlignment({ ...base, weights: [0.2, 0.2] }).status, 'INVALID_INPUT');
  assert.equal(evaluateEvidenceAdjustedAlignment({ ...base, maturity: [1, null] }).status, 'HOLD');
  assert.equal(evaluateEvidenceAdjustedAlignment({ ...base, mandatoryGates: [{ id: 'legal', status: 'FAIL' }] }).status, 'HOLD');
  assert.equal(evaluateEvidenceAdjustedAlignment({ ...base, mandatoryGates: [{ id: 'privacy', status: 'UNKNOWN' }] }).status, 'HOLD');
  assert.equal(evaluateEvidenceAdjustedAlignment({ ...base, scores: [1, 1.1] }).status, 'INVALID_INPUT');
  assert.equal(evaluateEvidenceAdjustedAlignment({ ...base, mandatoryGates: [] }).status, 'HOLD');
});

test('Pareto screening preserves trade-offs and rejects missing metric data', () => {
  const candidates = [
    { id: 'balanced', metrics: { impact: 8, cost: 5 } },
    { id: 'high-impact', metrics: { impact: 10, cost: 9 } },
    { id: 'dominated', metrics: { impact: 6, cost: 8 } }
  ];
  const result = paretoFront(candidates, [{ key: 'impact', direction: 'max' }, { key: 'cost', direction: 'min' }]);
  assert.deepEqual(result.value.sort(), ['balanced', 'high-impact']);
  assert.equal(paretoFront([{ id: 'x', metrics: { impact: 1 } }], [{ key: 'impact', direction: 'max' }, { key: 'cost', direction: 'min' }]).status, 'HOLD');
  assert.equal(paretoFront(Array(5001).fill({ id: 'x', metrics: { impact: 1, cost: 1 } }), [{ key: 'impact', direction: 'max' }]).reason, 'CANDIDATE_LIMIT_EXCEEDED');
});
