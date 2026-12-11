'use strict';

const REQUIRED_GATES = Object.freeze([
  'problem_validity',
  'evidence_quality',
  'correctness',
  'verifier_calibration',
  'adversarial_robustness',
  'blind_reproduction',
  'heldout_transfer',
  'transfer_regression',
  'cost_safety',
  'claim_audit'
]);

const GATE_STATES = new Set(['PASS', 'FAIL', 'UNKNOWN', 'NOT_RUN']);
const ROLE_FIELDS = Object.freeze([
  'proposer_id',
  'verifier_writer_id',
  'kernel_calibrator_id',
  'adversarial_auditor_id',
  'blind_rechecker_id',
  'claim_auditor_id'
]);
const SHA1 = /^[a-f0-9]{40}$/i;
const SHA256 = /^[a-f0-9]{64}$/i;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function addMissing(reasons, value, field) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    reasons.push(`MISSING_OR_INVALID:${field}`);
  }
}

function validateResourceBudget(budget, reasons) {
  if (!isPlainObject(budget)) {
    reasons.push('MISSING_OR_INVALID:resource_budget');
    return;
  }

  const pairs = [
    ['cost_usd_limit', 'cost_usd_observed'],
    ['cpu_seconds_limit', 'cpu_seconds_observed'],
    ['memory_mb_limit', 'memory_mb_observed'],
    ['wall_seconds_limit', 'wall_seconds_observed']
  ];

  for (const [limitKey, observedKey] of pairs) {
    const limit = budget[limitKey];
    const observed = budget[observedKey];
    if (!Number.isFinite(limit) || limit < 0) {
      reasons.push(`MISSING_OR_INVALID:${limitKey}`);
    }
    if (!Number.isFinite(observed) || observed < 0) {
      reasons.push(`MISSING_OR_INVALID:${observedKey}`);
    }
    if (Number.isFinite(limit) && Number.isFinite(observed) && observed > limit) {
      reasons.push(`BUDGET_EXCEEDED:${observedKey}`);
    }
  }
}

function validateRoles(roles, reasons) {
  if (!isPlainObject(roles)) {
    reasons.push('MISSING_OR_INVALID:roles');
    return;
  }

  const ids = [];
  for (const field of ROLE_FIELDS) {
    addMissing(reasons, roles[field], `roles.${field}`);
    if (typeof roles[field] === 'string' && roles[field].trim()) {
      ids.push(roles[field].trim());
    }
  }

  if (ids.length !== ROLE_FIELDS.length || new Set(ids).size !== ROLE_FIELDS.length) {
    reasons.push('ROLE_SEPARATION_NOT_ESTABLISHED');
  }
}

function evaluateResearchCandidate(run) {
  const reasons = [];
  if (!isPlainObject(run)) {
    return { decision: 'HOLD', reasons: ['INVALID_RUN_RECORD'] };
  }

  addMissing(reasons, run.run_id, 'run_id');
  addMissing(reasons, run.candidate_id, 'candidate_id');
  addMissing(reasons, run.objective, 'objective');

  if (typeof run.exact_commit_sha !== 'string' || !SHA1.test(run.exact_commit_sha)) {
    reasons.push('INVALID_OR_MISSING:exact_commit_sha');
  }
  for (const field of [
    'environment_digest_sha256',
    'dataset_fingerprint_sha256',
    'result_artifact_sha256'
  ]) {
    if (typeof run[field] !== 'string' || !SHA256.test(run[field])) {
      reasons.push(`INVALID_OR_MISSING:${field}`);
    }
  }

  if (!['A0', 'A1', 'A2', 'A3'].includes(run.autonomy_level)) {
    reasons.push('AUTONOMY_LEVEL_EXCEEDS_A3_OR_UNKNOWN');
  }

  const authority = run.authority;
  if (!isPlainObject(authority)) {
    reasons.push('MISSING_OR_INVALID:authority');
  } else {
    for (const field of [
      'external_network_access',
      'external_writes',
      'production_access',
      'self_approval'
    ]) {
      if (authority[field] !== false) {
        reasons.push(`AUTHORITY_BOUNDARY_VIOLATION:${field}`);
      }
    }
  }

  const gates = run.gates;
  let hasFailure = false;
  if (!isPlainObject(gates)) {
    reasons.push('MISSING_OR_INVALID:gates');
  } else {
    for (const gate of REQUIRED_GATES) {
      const state = gates[gate];
      if (!GATE_STATES.has(state)) {
        reasons.push(`MISSING_OR_INVALID_GATE:${gate}`);
      } else if (state === 'FAIL') {
        hasFailure = true;
        reasons.push(`GATE_FAILED:${gate}`);
      } else if (state !== 'PASS') {
        reasons.push(`GATE_NOT_PASSED:${gate}:${state}`);
      }
    }

    const unexpected = Object.keys(gates).filter(key => !REQUIRED_GATES.includes(key));
    if (unexpected.length) reasons.push('UNREGISTERED_GATES:' + unexpected.join(','));
  }

  validateRoles(run.roles, reasons);
  validateResourceBudget(run.resource_budget, reasons);

  if (!Array.isArray(run.evidence_refs) || run.evidence_refs.length === 0 ||
      run.evidence_refs.some(ref => typeof ref !== 'string' || ref.trim() === '')) {
    reasons.push('MISSING_OR_INVALID:evidence_refs');
  }

  if (run.negative_results_preserved !== true) {
    reasons.push('NEGATIVE_RESULTS_NOT_CONFIRMED_PRESERVED');
  }

  if (hasFailure) {
    return { decision: 'REJECTED', reasons };
  }
  if (reasons.length) {
    return { decision: 'HOLD', reasons };
  }

  return {
    decision: 'READY_FOR_HUMAN_REVIEW',
    reasons: [],
    limitation: 'Metadata gate only; no scientific validity, independent review, approval, staging acceptance or production readiness is asserted.'
  };
}

function auditClaimEvidence(claim) {
  const reasons = [];
  if (!isPlainObject(claim)) {
    return { decision: 'HOLD', reasons: ['INVALID_CLAIM_RECORD'] };
  }

  addMissing(reasons, claim.claim_id, 'claim_id');
  if (typeof claim.claim_text_sha256 !== 'string' || !SHA256.test(claim.claim_text_sha256)) {
    reasons.push('INVALID_OR_MISSING:claim_text_sha256');
  }

  if (!Array.isArray(claim.source_evidence_ids) || claim.source_evidence_ids.length === 0 ||
      claim.source_evidence_ids.some(id => typeof id !== 'string' || id.trim() === '') ||
      new Set(claim.source_evidence_ids).size !== claim.source_evidence_ids.length) {
    reasons.push('SOURCE_EVIDENCE_INCOMPLETE_OR_DUPLICATED');
  }

  if (!Array.isArray(claim.source_timestamps) || claim.source_timestamps.length === 0 ||
      claim.source_timestamps.some(value => typeof value !== 'string' || Number.isNaN(Date.parse(value)))) {
    reasons.push('SOURCE_TIMESTAMPS_MISSING_OR_INVALID');
  }

  if (!isPlainObject(claim.scope)) reasons.push('MISSING_OR_INVALID:scope');
  if (!isPlainObject(claim.artifact)) {
    reasons.push('MISSING_OR_INVALID:artifact');
  } else {
    addMissing(reasons, claim.artifact.run_id, 'artifact.run_id');
    addMissing(reasons, claim.artifact.evaluator_version, 'artifact.evaluator_version');
    addMissing(reasons, claim.artifact.verifier_version, 'artifact.verifier_version');
    if (typeof claim.artifact.exact_commit_sha !== 'string' || !SHA1.test(claim.artifact.exact_commit_sha)) {
      reasons.push('INVALID_OR_MISSING:artifact.exact_commit_sha');
    }
    for (const field of [
      'dataset_fingerprint_sha256',
      'environment_digest_sha256',
      'result_artifact_sha256'
    ]) {
      if (typeof claim.artifact[field] !== 'string' || !SHA256.test(claim.artifact[field])) {
        reasons.push(`INVALID_OR_MISSING:artifact.${field}`);
      }
    }
  }

  addMissing(reasons, claim.author_id, 'author_id');

  const verification = claim.verification;
  if (!isPlainObject(verification)) {
    reasons.push('MISSING_OR_INVALID:verification');
  } else {
    for (const field of ['adversarial_audit', 'blind_reexecution', 'claim_support_check']) {
      const state = verification[field];
      if (!GATE_STATES.has(state)) reasons.push(`INVALID_OR_MISSING:verification.${field}`);
      else if (state === 'FAIL') reasons.push(`VERIFICATION_FAILED:${field}`);
      else if (state !== 'PASS') reasons.push(`VERIFICATION_NOT_PASSED:${field}`);
    }
    addMissing(reasons, verification.reviewer_id, 'verification.reviewer_id');
    if (verification.reviewer_id === claim.author_id) {
      reasons.push('REVIEWER_MUST_BE_DISTINCT_FROM_AUTHOR');
    }
  }

  const review = claim.review;
  if (!isPlainObject(review)) {
    reasons.push('MISSING_OR_INVALID:review');
  } else {
    if (review.status !== 'ACCEPTED') reasons.push('INDEPENDENT_REVIEW_NOT_ACCEPTED');
    addMissing(reasons, review.reviewer_id, 'review.reviewer_id');
    if (review.reviewer_id === claim.author_id) {
      reasons.push('REVIEWER_MUST_BE_DISTINCT_FROM_AUTHOR');
    }
    if (!review.reviewed_at || Number.isNaN(Date.parse(review.reviewed_at))) {
      reasons.push('REVIEW_TIMESTAMP_MISSING_OR_INVALID');
    }
  }

  if (reasons.some(reason => reason.startsWith('VERIFICATION_FAILED:'))) {
    return { decision: 'UNSUPPORTED', reasons };
  }
  if (reasons.length) {
    return { decision: 'HOLD', reasons };
  }

  return {
    decision: 'METADATA_COMPLETE_NOT_CONTENT_VERIFIED',
    reasons: [],
    limitation: 'This function checks metadata consistency only; a competent independent reviewer must still inspect the actual evidence and its support for the claim.'
  };
}

module.exports = {
  REQUIRED_GATES,
  evaluateResearchCandidate,
  auditClaimEvidence
};
