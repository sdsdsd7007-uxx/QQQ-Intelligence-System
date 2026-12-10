'use strict';

function finiteNonNegative(value, name) {
  if (!Number.isFinite(value) || value < 0) {
    throw new TypeError(name + ' must be a finite non-negative number');
  }
  return value;
}

function ratio(numerator, denominator) {
  finiteNonNegative(numerator, 'numerator');
  finiteNonNegative(denominator, 'denominator');
  return denominator === 0 ? null : numerator / denominator;
}

function proofRatio(verifiedCapabilities, specifiedCapabilities) {
  return ratio(verifiedCapabilities, specifiedCapabilities);
}

function truthRatio(verifiedClaims, inScopeClaims) {
  return ratio(verifiedClaims, inScopeClaims);
}

function progressionRatio(actualProgress, plannedProgress) {
  finiteNonNegative(actualProgress, 'actualProgress');
  finiteNonNegative(plannedProgress, 'plannedProgress');
  return plannedProgress === 0 ? null : actualProgress / plannedProgress;
}

function weightedProgress(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new TypeError('items must be a non-empty array');
  }
  let totalWeight = 0;
  let completedWeight = 0;
  let unknownWeight = 0;
  for (const item of items) {
    const weight = finiteNonNegative(item.weight, 'weight');
    if (weight === 0) throw new RangeError('weight must be greater than zero');
    if (!['PASS', 'FAIL', 'UNKNOWN', 'NOT_APPLICABLE'].includes(item.status)) {
      throw new TypeError('status must be PASS, FAIL, UNKNOWN, or NOT_APPLICABLE');
    }
    totalWeight += weight;
    if (item.status === 'PASS') completedWeight += weight;
    if (item.status === 'UNKNOWN') unknownWeight += weight;
  }
  return {
    progress: completedWeight / totalWeight,
    totalWeight,
    completedWeight,
    unknownWeight,
    unknownCountedAsComplete: false
  };
}

function healthScore(indicators, mandatoryGateFailed = false) {
  if (!Array.isArray(indicators) || indicators.length === 0) {
    throw new TypeError('indicators must be a non-empty array');
  }
  let weighted = 0;
  let totalWeight = 0;
  for (const item of indicators) {
    const value = item.value;
    const weight = finiteNonNegative(item.weight, 'weight');
    if (weight === 0) throw new RangeError('weight must be greater than zero');
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new RangeError('indicator value must be in [0, 1]');
    }
    weighted += value * weight;
    totalWeight += weight;
  }
  const quantitative = weighted / totalWeight;
  return {
    quantitative,
    effective: mandatoryGateFailed ? 0 : quantitative,
    hardGateFailed: Boolean(mandatoryGateFailed)
  };
}

function keepScore({ value, usage, learning, complexity, maintenance }) {
  for (const [name, score] of Object.entries({ value, usage, learning, complexity, maintenance })) {
    if (!Number.isFinite(score) || score < 0 || score > 5) {
      throw new RangeError(name + ' must be in [0, 5]');
    }
  }
  return ((value + usage + learning) / 3) / (1 + (complexity + maintenance) / 10);
}

function attentionCost(events) {
  if (!Array.isArray(events)) throw new TypeError('events must be an array');
  return events.reduce((sum, event) => {
    const frequency = finiteNonNegative(event.frequency, 'frequency');
    const minutes = finiteNonNegative(event.minutesPerEvent, 'minutesPerEvent');
    const multiplier = finiteNonNegative(event.contextSwitchMultiplier, 'contextSwitchMultiplier');
    return sum + frequency * minutes * multiplier;
  }, 0);
}

function attentionEfficiency(weightedVerifiedFindings, attentionHours) {
  return ratio(weightedVerifiedFindings, attentionHours);
}

function releaseGate({ mandatoryGates, criticalBlockers = 0 }) {
  if (!Array.isArray(mandatoryGates) || mandatoryGates.length === 0) {
    throw new TypeError('mandatoryGates must be a non-empty array');
  }
  finiteNonNegative(criticalBlockers, 'criticalBlockers');
  const allPass = mandatoryGates.every(gate => gate === 'PASS');
  const eligibleForHumanReleaseReview = allPass && criticalBlockers === 0;
  return {
    eligibleForHumanReleaseReview,
    productionAuthorized: false,
    decision: eligibleForHumanReleaseReview ? 'HUMAN_RELEASE_REVIEW_REQUIRED' : 'HOLD'
  };
}

module.exports = {
  ratio, proofRatio, truthRatio, progressionRatio, weightedProgress,
  healthScore, keepScore, attentionCost, attentionEfficiency, releaseGate
};
