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


const MAX_SENSITIVITY_CANDIDATES = 500;
const MAX_WEIGHT_SCENARIOS = 100;
const MAX_EVIDENCE_RECORDS = 10000;

/**
 * Evaluate whether an evidence bundle has enough distinct, fresh and
 * attributable sources. This is a gate report, not a probabilistic truth score.
 */
function evaluateEvidenceIndependence(input) {
  if (!input || !Array.isArray(input.records) || !Number.isSafeInteger(input.minIndependentSources) ||
      input.minIndependentSources < 1 || !Number.isFinite(Date.parse(input.asOf)) ||
      !Number.isFinite(input.maxAgeDays) || input.maxAgeDays < 0) {
    return result('HOLD', null, 'VALID_EVIDENCE_POLICY_AND_AS_OF_REQUIRED');
  }
  const { records, minIndependentSources, asOf, maxAgeDays } = input;
  if (records.length > MAX_EVIDENCE_RECORDS) {
    return result('INVALID_INPUT', null, 'EVIDENCE_RECORD_LIMIT_EXCEEDED');
  }
  const asOfMs = Date.parse(asOf);
  const cutoff = asOfMs - maxAgeDays * 86400000;
  const seenIds = new Set();
  const acceptedFamilies = new Set();
  const rejected = [];
  for (const record of records) {
    if (!record || typeof record.id !== 'string' || !record.id ||
        typeof record.sourceFamily !== 'string' || !record.sourceFamily ||
        !['VERIFIED', 'CORROBORATED', 'UNVERIFIED', 'CONFLICTED', 'STALE'].includes(record.status) ||
        !Number.isFinite(Date.parse(record.observedAt))) {
      return result('HOLD', null, 'MALFORMED_OR_INCOMPLETE_EVIDENCE_RECORD');
    }
    if (seenIds.has(record.id)) {
      rejected.push({ id: record.id, reason: 'DUPLICATE_EVIDENCE_ID' });
      continue;
    }
    seenIds.add(record.id);
    const observed = Date.parse(record.observedAt);
    if (observed > asOfMs) {
      rejected.push({ id: record.id, reason: 'FUTURE_DATED' });
    } else if (observed < cutoff || record.status === 'STALE') {
      rejected.push({ id: record.id, reason: 'STALE' });
    } else if (!['VERIFIED', 'CORROBORATED'].includes(record.status)) {
      rejected.push({ id: record.id, reason: record.status });
    } else if (acceptedFamilies.has(record.sourceFamily)) {
      rejected.push({ id: record.id, reason: 'NON_INDEPENDENT_SOURCE_FAMILY' });
    } else {
      acceptedFamilies.add(record.sourceFamily);
    }
  }
  const accepted = acceptedFamilies.size;
  const status = accepted >= minIndependentSources ? 'PASS' : 'HOLD';
  return result(status, {
    independentSourceFamilies: accepted,
    requiredIndependentSourceFamilies: minIndependentSources,
    acceptedFamilies: [...acceptedFamilies].sort(),
    rejected
  }, status === 'PASS' ? null : 'INSUFFICIENT_INDEPENDENT_FRESH_EVIDENCE');
}

/**
 * Test whether candidate ordering is robust to a supplied set of approved
 * weight scenarios. Metrics must already be normalized to [0,1].
 * Candidates with any non-PASS mandatory gate are excluded from ranking.
 */
function analyzeWeightSensitivity(input) {
  if (!input || !Array.isArray(input.candidates) || !Array.isArray(input.scenarios) ||
      !Array.isArray(input.metricKeys) || !input.metricKeys.length) {
    return result('HOLD', null, 'CANDIDATES_METRICS_AND_WEIGHT_SCENARIOS_REQUIRED');
  }
  const { candidates, scenarios, metricKeys } = input;
  if (!candidates.length || candidates.length > MAX_SENSITIVITY_CANDIDATES ||
      !scenarios.length || scenarios.length > MAX_WEIGHT_SCENARIOS) {
    return result('INVALID_INPUT', null, 'SENSITIVITY_INPUT_LIMIT_OR_EMPTY_SET');
  }
  if (new Set(metricKeys).size !== metricKeys.length || metricKeys.some(k => typeof k !== 'string' || !k)) {
    return result('INVALID_INPUT', null, 'METRIC_KEYS_MUST_BE_UNIQUE_NONEMPTY_STRINGS');
  }
  for (const candidate of candidates) {
    if (!candidate || typeof candidate.id !== 'string' || !candidate.id ||
        !candidate.metrics || metricKeys.some(k => !finiteNumber(candidate.metrics[k]) ||
          candidate.metrics[k] < 0 || candidate.metrics[k] > 1) ||
        !Array.isArray(candidate.mandatoryGates) || !candidate.mandatoryGates.length ||
        candidate.mandatoryGates.some(g => !g || !['PASS', 'FAIL'].includes(g.status))) {
      return result('HOLD', null, 'CANDIDATE_METRICS_OR_GATE_EVIDENCE_INCOMPLETE');
    }
  }
  if (new Set(candidates.map(c => c.id)).size !== candidates.length) {
    return result('INVALID_INPUT', null, 'CANDIDATE_IDS_MUST_BE_UNIQUE');
  }
  const scenarioRanks = [];
  const topCounts = Object.fromEntries(candidates.map(c => [c.id, 0]));
  const eligible = candidates.filter(c => c.mandatoryGates.every(g => g.status === 'PASS'));
  if (!eligible.length) return result('HOLD', null, 'NO_CANDIDATE_PASSES_ALL_MANDATORY_GATES');
  for (const scenario of scenarios) {
    if (!scenario || !scenario.weights || metricKeys.some(k => !finiteNumber(scenario.weights[k]) || scenario.weights[k] < 0)) {
      return result('INVALID_INPUT', null, 'INVALID_WEIGHT_SCENARIO');
    }
    const total = metricKeys.reduce((sum, key) => sum + scenario.weights[key], 0);
    if (Math.abs(total - 1) > EPSILON ||
        Object.keys(scenario.weights).some(k => !metricKeys.includes(k))) {
      return result('INVALID_INPUT', null, 'SCENARIO_WEIGHTS_MUST_SUM_TO_ONE_AND_MATCH_METRICS');
    }
    const ranked = eligible.map(candidate => ({
      id: candidate.id,
      score: metricKeys.reduce((sum, key) => sum + scenario.weights[key] * candidate.metrics[key], 0)
    })).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    topCounts[ranked[0].id] += 1;
    scenarioRanks.push({ scenario: scenario.id || 'unnamed', ranking: ranked });
  }
  const stability = Object.fromEntries(Object.entries(topCounts)
    .map(([id, count]) => [id, count / scenarios.length]));
  return result('PASS', {
    scenarioCount: scenarios.length,
    eligibleCandidateIds: eligible.map(c => c.id).sort(),
    scenarioRanks,
    topRankFrequency: stability,
    robustTopCandidateIds: Object.keys(stability).filter(id => stability[id] === 1),
    interpretation: 'Sensitivity only; not an approval or authorization.'
  });
}

module.exports = {
  evaluateTraceabilityCoverage,
  evaluateMeanAbsoluteError,
  evaluateEvidenceAdjustedAlignment,
  paretoFront,
  evaluateEvidenceIndependence,
  analyzeWeightSensitivity
};
