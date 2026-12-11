'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  REQUIRED_GATES,
  evaluateResearchCandidate,
  auditClaimEvidence
} = require('../src/qqq-verif-gates');

const root = path.resolve(__dirname, '..');
const runSchema = JSON.parse(fs.readFileSync(path.join(root, 'schemas/qqq-verif-research-run.schema.json'), 'utf8'));
const claimSchema = JSON.parse(fs.readFileSync(path.join(root, 'schemas/qqq-verif-claim-evidence.schema.json'), 'utf8'));
const charter = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-verif-capability-charter.json'), 'utf8'));

function validRun() {
  return {
    schema_version: '1.0',
    run_id: 'RUN-001',
    candidate_id: 'CANDIDATE-001',
    objective: 'Compare a bounded candidate against a frozen reference baseline.',
    observed_at: '2026-12-11T10:00:00Z',
    exact_commit_sha: 'a'.repeat(40),
    environment_digest_sha256: 'b'.repeat(64),
    dataset_fingerprint_sha256: 'c'.repeat(64),
    result_artifact_sha256: 'd'.repeat(64),
    autonomy_level: 'A3',
    gates: Object.fromEntries(REQUIRED_GATES.map(gate => [gate, 'PASS'])),
    roles: {
      proposer_id: 'role-proposer',
      verifier_writer_id: 'role-verifier',
      kernel_calibrator_id: 'role-calibrator',
      adversarial_auditor_id: 'role-adversary',
      blind_rechecker_id: 'role-rechecker',
      claim_auditor_id: 'role-claim-auditor'
    },
    resource_budget: {
      cost_usd_limit: 2,
      cost_usd_observed: 1.2,
      cpu_seconds_limit: 600,
      cpu_seconds_observed: 300,
      memory_mb_limit: 2048,
      memory_mb_observed: 1024,
      wall_seconds_limit: 900,
      wall_seconds_observed: 450
    },
    authority: {
      external_network_access: false,
      external_writes: false,
      production_access: false,
      self_approval: false
    },
    evidence_refs: ['EVIDENCE-001'],
    negative_results_preserved: true
  };
}

function validClaim() {
  return {
    schema_version: '1.0',
    claim_id: 'CLAIM-001',
    claim_text_sha256: 'e'.repeat(64),
    claim_type: 'REPORTED_NUMBER',
    source_evidence_ids: ['EVIDENCE-001', 'EVIDENCE-002'],
    source_timestamps: ['2026-12-11T09:00:00Z', '2026-12-11T09:15:00Z'],
    scope: {
      project_id: 'PRJ-QQQ-VERIF',
      domain: 'QQQ',
      geography: 'GLOBAL',
      time_window: '2026-12-11'
    },
    artifact: {
      exact_commit_sha: 'a'.repeat(40),
      run_id: 'RUN-001',
      dataset_fingerprint_sha256: 'c'.repeat(64),
      environment_digest_sha256: 'b'.repeat(64),
      evaluator_version: 'evaluator-1.0.0',
      verifier_version: 'verifier-1.0.0',
      result_artifact_sha256: 'd'.repeat(64)
    },
    author_id: 'research-author',
    verification: {
      adversarial_audit: 'PASS',
      blind_reexecution: 'PASS',
      claim_support_check: 'PASS',
      reviewer_id: 'independent-reviewer'
    },
    review: {
      status: 'ACCEPTED',
      reviewer_id: 'independent-reviewer',
      reviewed_at: '2026-12-11T11:00:00Z'
    }
  };
}

test('research run schema and charter expose fail-closed governance', () => {
  assert.equal(runSchema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.deepEqual(runSchema.required.includes('gates'), true);
  assert.equal(runSchema.properties.authority.properties.production_access.const, false);
  assert.equal(runSchema.properties.authority.properties.self_approval.const, false);
  assert.equal(charter.status, 'DESIGN_CONTRACT_NOT_DEPLOYED');
  assert.equal(charter.governance.default_mode, 'cloud_read_only');
  assert.equal(charter.governance.maximum_autonomy, 'A3');
  assert.equal(charter.governance.production, 'HOLD');
  assert.equal(charter.governance.background_jobs_enabled, false);
  assert.equal(charter.governance.self_approval, false);
});

test('claim schema captures claim-level evidence lineage and independent review', () => {
  assert.equal(claimSchema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.ok(claimSchema.required.includes('source_evidence_ids'));
  assert.ok(claimSchema.required.includes('artifact'));
  assert.ok(claimSchema.required.includes('verification'));
  assert.equal(claimSchema.properties.review.properties.status.enum.includes('ACCEPTED'), true);
});

test('all ten mandatory gates must pass before human review eligibility', () => {
  const result = evaluateResearchCandidate(validRun());
  assert.equal(result.decision, 'READY_FOR_HUMAN_REVIEW');
  assert.deepEqual(result.reasons, []);
  assert.match(result.limitation, /metadata gate only/i);
});

test('missing, unknown or not-run gates produce HOLD', () => {
  const missing = validRun();
  delete missing.gates.claim_audit;
  assert.equal(evaluateResearchCandidate(missing).decision, 'HOLD');

  const unknown = validRun();
  unknown.gates.blind_reproduction = 'UNKNOWN';
  assert.equal(evaluateResearchCandidate(unknown).decision, 'HOLD');

  const notRun = validRun();
  notRun.gates.heldout_transfer = 'NOT_RUN';
  assert.equal(evaluateResearchCandidate(notRun).decision, 'HOLD');
});

test('a failed mandatory gate rejects the current candidate run', () => {
  const run = validRun();
  run.gates.adversarial_robustness = 'FAIL';
  const result = evaluateResearchCandidate(run);
  assert.equal(result.decision, 'REJECTED');
  assert.ok(result.reasons.includes('GATE_FAILED:adversarial_robustness'));
});

test('role identifiers must be distinct', () => {
  const run = validRun();
  run.roles.blind_rechecker_id = run.roles.proposer_id;
  const result = evaluateResearchCandidate(run);
  assert.equal(result.decision, 'HOLD');
  assert.ok(result.reasons.includes('ROLE_SEPARATION_NOT_ESTABLISHED'));
});

test('invalid exact-head, digest or elevated autonomy metadata holds', () => {
  const run = validRun();
  run.exact_commit_sha = 'not-a-sha';
  run.environment_digest_sha256 = 'bad';
  run.autonomy_level = 'A5';
  const result = evaluateResearchCandidate(run);
  assert.equal(result.decision, 'HOLD');
  assert.ok(result.reasons.includes('INVALID_OR_MISSING:exact_commit_sha'));
  assert.ok(result.reasons.includes('AUTONOMY_LEVEL_EXCEEDS_A3_OR_UNKNOWN'));
});

test('external access, production access and self-approval cannot pass', () => {
  const run = validRun();
  run.authority.production_access = true;
  run.authority.self_approval = true;
  const result = evaluateResearchCandidate(run);
  assert.equal(result.decision, 'HOLD');
  assert.ok(result.reasons.includes('AUTHORITY_BOUNDARY_VIOLATION:production_access'));
  assert.ok(result.reasons.includes('AUTHORITY_BOUNDARY_VIOLATION:self_approval'));
});

test('resource overrun prevents candidate eligibility', () => {
  const run = validRun();
  run.resource_budget.cost_usd_observed = 2.01;
  const result = evaluateResearchCandidate(run);
  assert.equal(result.decision, 'HOLD');
  assert.ok(result.reasons.includes('BUDGET_EXCEEDED:cost_usd_observed'));
});

test('unregistered gate names fail closed', () => {
  const run = validRun();
  run.gates.proxy_score = 'PASS';
  const result = evaluateResearchCandidate(run);
  assert.equal(result.decision, 'HOLD');
  assert.ok(result.reasons.some(reason => reason.startsWith('UNREGISTERED_GATES:')));
});

test('complete claim metadata is never labelled content-verified by this checker', () => {
  const result = auditClaimEvidence(validClaim());
  assert.equal(result.decision, 'METADATA_COMPLETE_NOT_CONTENT_VERIFIED');
  assert.match(result.limitation, /inspect the actual evidence/i);
});

test('claim evidence with missing sources or failed blind reproduction is held or unsupported', () => {
  const missing = validClaim();
  missing.source_evidence_ids = [];
  assert.equal(auditClaimEvidence(missing).decision, 'HOLD');

  const failed = validClaim();
  failed.verification.blind_reexecution = 'FAIL';
  assert.equal(auditClaimEvidence(failed).decision, 'UNSUPPORTED');
});

test('claim author cannot be their own reviewer', () => {
  const claim = validClaim();
  claim.review.reviewer_id = claim.author_id;
  const result = auditClaimEvidence(claim);
  assert.equal(result.decision, 'HOLD');
  assert.ok(result.reasons.includes('REVIEWER_MUST_BE_DISTINCT_FROM_AUTHOR'));
});

test('rejects invalid claim artifact digests and duplicate source references', () => {
  const claim = validClaim();
  claim.artifact.result_artifact_sha256 = 'invalid';
  claim.source_evidence_ids.push('EVIDENCE-001');
  const result = auditClaimEvidence(claim);
  assert.equal(result.decision, 'HOLD');
  assert.ok(result.reasons.includes('INVALID_OR_MISSING:artifact.result_artifact_sha256'));
  assert.ok(result.reasons.includes('SOURCE_EVIDENCE_INCOMPLETE_OR_DUPLICATED'));
});
