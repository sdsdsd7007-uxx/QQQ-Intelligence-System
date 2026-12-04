'use strict';

const EPSILON = 1e-9;
const MAX_OBSERVATIONS = 100000;
const MAX_CANDIDATES = 5000;

function result(status, value = null, reason = null) {
  return Object.freeze({ status, value, reason });
}

function finiteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function validCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function evaluateTraceabilityCoverage(input) {
  if (!input || input.linked_required_elements == null || input.total_required_elements == null) {
    return result('HOLD', null, 'REQUIRED_EVIDENCE_UNKNOWN');
  }
  const { linked_required_elements: linked, total_required_elements: total } = input;
  if (!validCount(linked) || !validCount(total) || linked > total) {
    return result('INVALID_INPUT', null, 'COUNTS_MUST_BE_NON_NEGATIVE_SAFE_INTEGERS_AND_LINKED_CANNOT_EXCEED_TOTAL');
  }
  if (total === 0) return result('HOLD', null, 'EMPTY_DENOMINATOR');
  return result('PASS', linked / total);
}

function evaluateMeanAbsoluteError(input) {
  if (!input || input.actual == null || input.predicted == null) {
    return result('HOLD', null, 'OBSERVATIONS_UNKNOWN');
  }
  const { actual, predicted, actualUnit, predictedUnit, actualDimension, predictedDimension } = input;
  if (!Array.isArray(actual) || !Array.isArray(predicted) || actual.length !== predicted.length) {
    return result('INVALID_INPUT', null, 'PAIRED_ARRAYS_REQUIRED');
  }
  if (!actual.length) return result('HOLD', null, 'NO_VALID_PAIRED_OBSERVATIONS');
  if (actual.length > MAX_OBSERVATIONS) return result('INVALID_INPUT', null, 'OBSERVATION_LIMIT_EXCEEDED');
  if (!actualUnit || !predictedUnit || !actualDimension || !predictedDimension) {
    return result('HOLD', null, 'UNIT_AND_DIMENSION_METADATA_REQUIRED');
  }
  if (actualUnit !== predictedUnit || actualDimension !== predictedDimension) {
    return result('INVALID_INPUT', null, 'INCOMPATIBLE_UNITS_OR_DIMENSIONS');
  }
  if (![...actual, ...predicted].every(finiteNumber)) {
    return result('INVALID_INPUT', null, 'ALL_OBSERVATIONS_MUST_BE_FINITE_NUMBERS');
  }
  const totalError = actual.reduce((sum, value, index) => sum + Math.abs(value - predicted[index]), 0);
  const value = totalError / actual.length;
  return finiteNumber(value) ? result('PASS', value) : result('INVALID_INPUT', null, 'NON_FINITE_RESULT');
}

function evaluateEvidenceAdjustedAlignment(input) {
  if (!input || !Array.isArray(input.weights) || !Array.isArray(input.scores) || !Array.isArray(input.maturity)) {
    return result('HOLD', null, 'WEIGHTS_SCORES_AND_EVIDENCE_MATURITY_REQUIRED');
  }
  const { weights, scores, maturity, mandatoryGates } = input;
  if (!weights.length || weights.length !== scores.length || weights.length !== maturity.length) {
    return result('INVALID_INPUT', null, 'CRITERIA_ARRAYS_MUST_HAVE_EQUAL_NONZERO_LENGTH');
  }
  if (![...weights, ...scores, ...maturity].every(finiteNumber)) {
    return result('HOLD', null, 'UNKNOWN_OR_NON_FINITE_CRITERION');
  }
  if (weights.some(x => x < 0) || scores.some(x => x < 0 || x > 1) || maturity.some(x => x < 0 || x > 1)) {
    return result('INVALID_INPUT', null, 'WEIGHTS_MUST_BE_NONNEGATIVE_AND_SCORES_MATURITY_WITHIN_ZERO_ONE');
  }
  const weightTotal = weights.reduce((a, b) => a + b, 0);
  if (Math.abs(weightTotal - 1) > EPSILON) {
    return result('INVALID_INPUT', null, 'WEIGHTS_MUST_SUM_TO_ONE');
  }
  if (!Array.isArray(mandatoryGates) || mandatoryGates.length === 0) {
    return result('HOLD', null, 'EXPLICIT_MANDATORY_GATE_RESULTS_REQUIRED');
  }
  if (mandatoryGates.some(g => !g || !['PASS', 'FAIL'].includes(g.status))) {
    return result('HOLD', null, 'UNKNOWN_MANDATORY_GATE');
  }
  if (mandatoryGates.some(g => g.status === 'FAIL')) {
    return result('HOLD', null, 'MANDATORY_GATE_FAILED');
  }
  const value = weights.reduce((sum, weight, i) => sum + weight * scores[i] * maturity[i], 0);
  return finiteNumber(value) ? result('PASS', value) : result('INVALID_INPUT', null, 'NON_FINITE_RESULT');
}

/**
 * Pareto screening only. Each candidate supplies finite metrics and each metric
 * declares direction: 'max' or 'min'. Missing values are not imputed.
 */
function paretoFront(candidates, metricDirections) {
  if (!Array.isArray(candidates) || !Array.isArray(metricDirections) || !metricDirections.length) {
    return result('INVALID_INPUT', null, 'CANDIDATES_AND_METRIC_DIRECTIONS_REQUIRED');
  }
  if (metricDirections.some(m => !m || !m.key || !['max', 'min'].includes(m.direction))) {
    return result('INVALID_INPUT', null, 'EACH_METRIC_REQUIRES_KEY_AND_MAX_OR_MIN_DIRECTION');
  }
  if (candidates.length > MAX_CANDIDATES) return result('INVALID_INPUT', null, 'CANDIDATE_LIMIT_EXCEEDED');
  if (candidates.some(c => !c || !c.id || metricDirections.some(m => !finiteNumber(c.metrics?.[m.key])))) {
    return result('HOLD', null, 'MISSING_OR_NON_FINITE_METRIC');
  }
  const dominates = (a, b) => {
    let strictlyBetter = false;
    for (const metric of metricDirections) {
      const av = a.metrics[metric.key], bv = b.metrics[metric.key];
      const atLeastAsGood = metric.direction === 'max' ? av >= bv : av <= bv;
      const better = metric.direction === 'max' ? av > bv : av < bv;
      if (!atLeastAsGood) return false;
      if (better) strictlyBetter = true;
    }
    return strictlyBetter;
  };
  const frontier = candidates.filter(candidate =>
    !candidates.some(other => other.id !== candidate.id && dominates(other, candidate))
  );
  return result('PASS', frontier.map(c => c.id));
}

module.exports = {
  evaluateTraceabilityCoverage,
  evaluateMeanAbsoluteError,
  evaluateEvidenceAdjustedAlignment,
  paretoFront
};
