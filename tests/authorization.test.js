'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const {
  canonicalize,
  evaluateAuthorization,
  REQUIRED_DEPLOYMENT_CHECKS
} = require('../src/authorization/policy-engine');

const NOW = Date.parse('2026-12-03T08:00:00.000Z');
const tenantId = 'tenant-ug-001';
const systemCode = 'QQQ';

function identity(overrides = {}) {
  return {
    subject: 'user-contributor',
    kind: 'user',
    verified: true,
    active: true,
    roles: ['contributor'],
    tenantIds: [tenantId],
    systemCodes: [systemCode],
    ...overrides
  };
}

function basicRequest(overrides = {}) {
  return {
    identity: identity(),
    action: 'PROPOSE',
    resource: { tenantId, systemCode },
    ...overrides
  };
}

function signedApproval(subject, role, change, evidenceDigest, keyPair, suffix) {
  const payload = {
    approvalId: 'approval-' + suffix,
    subject,
    changeId: change.changeId,
    commitSha: change.commitSha,
    tenantId,
    systemCode,
    environment: 'production',
    decision: role === 'reviewer' ? 'APPROVE_REVIEW' : 'AUTHORIZE_PRODUCTION',
    issuedAt: '2026-12-03T07:00:00.000Z',
    expiresAt: '2026-12-03T09:00:00.000Z',
    releaseEvidenceDigest: evidenceDigest
  };
  const signature = crypto.sign(
    null,
    Buffer.from(canonicalize(payload), 'utf8'),
    keyPair.privateKey
  ).toString('base64');
  return { algorithm: 'Ed25519', payload, signature };
}

function deploymentFixture() {
  const change = {
    changeId: 'change-qqq-2026-1203',
    authorSubject: 'author-1',
    commitSha: 'a'.repeat(40),
    environment: 'production'
  };
  const releaseEvidence = {
    decision: 'READY',
    commitSha: change.commitSha,
    environment: 'production',
    digest: 'b'.repeat(64),
    observedAt: new Date(NOW).toISOString(),
    checks: Object.fromEntries(REQUIRED_DEPLOYMENT_CHECKS.map((name) => [name, 'PASS']))
  };

  const subjects = [
    ['reviewer-1', 'reviewer'],
    ['reviewer-2', 'reviewer'],
    ['release-owner-1', 'release_approver']
  ];
  const keyRegistry = Object.create(null);
  const privateKeys = Object.create(null);
  const approvals = subjects.map(([subject, role], index) => {
    const keyPair = crypto.generateKeyPairSync('ed25519');
    privateKeys[subject] = keyPair.privateKey;
    keyRegistry[subject] = {
      active: true,
      roles: [role],
      publicKeyPem: keyPair.publicKey.export({ type: 'spki', format: 'pem' })
    };
    return signedApproval(subject, role, change, releaseEvidence.digest, keyPair, index + 1);
  });

  return {
    request: {
      identity: identity({
        subject: 'deploy-operator-1',
        roles: ['deployment_operator']
      }),
      action: 'DEPLOY',
      resource: { tenantId, systemCode },
      change,
      releaseEvidence,
      approvals
    },
    keyRegistry,
    privateKeys
  };
}

test('denies unverified, inactive and anonymous identities', () => {
  for (const badIdentity of [
    identity({ verified: false }),
    identity({ active: false }),
    identity({ kind: 'anonymous' })
  ]) {
    const decision = evaluateAuthorization(basicRequest({ identity: badIdentity }));
    assert.equal(decision.allowed, false);
    assert.equal(decision.code, 'IDENTITY_NOT_VERIFIED');
  }
});

test('denies access outside the principal tenant or system scope', () => {
  const decision = evaluateAuthorization(basicRequest({
    resource: { tenantId: 'another-tenant', systemCode }
  }));
  assert.equal(decision.allowed, false);
  assert.equal(decision.code, 'SCOPE_DENIED');
});

test('allows a scoped contributor to propose but not approve a release', () => {
  const proposal = evaluateAuthorization(basicRequest());
  assert.equal(proposal.allowed, true);

  const release = evaluateAuthorization(basicRequest({
    action: 'DEPLOY',
    change: {
      changeId: 'change-1',
      authorSubject: 'another-person',
      commitSha: 'a'.repeat(40),
      environment: 'production'
    }
  }));
  assert.equal(release.allowed, false);
  assert.equal(release.code, 'ROLE_REQUIRED');
});

test('denies unknown actions by default', () => {
  const decision = evaluateAuthorization(basicRequest({ action: 'BYPASS_ALL' }));
  assert.equal(decision.allowed, false);
  assert.equal(decision.code, 'ACTION_UNKNOWN');
});

test('prevents a reviewer from reviewing their own change', () => {
  const decision = evaluateAuthorization(basicRequest({
    identity: identity({ subject: 'author-1', roles: ['reviewer'] }),
    action: 'REVIEW',
    change: { authorSubject: 'author-1' }
  }));
  assert.equal(decision.allowed, false);
  assert.equal(decision.code, 'SEPARATION_OF_DUTIES');
});

test('requires an authenticated service principal and an approved low-risk proposal to pass execution gate', () => {
  const serviceIdentity = identity({
    subject: 'qqq-service',
    kind: 'service',
    roles: ['service_executor']
  });
  const blocked = evaluateAuthorization(basicRequest({
    identity: serviceIdentity,
    action: 'EXECUTE_PROPOSAL',
    proposal: { tenantId, systemCode, actionType: 'refresh_kpi_cache', status: 'PROPOSED', executionEnabled: false, riskLevel: 'LOW' }
  }));
  assert.equal(blocked.allowed, false);

  const permitted = evaluateAuthorization(basicRequest({
    identity: serviceIdentity,
    action: 'EXECUTE_PROPOSAL',
    proposal: { tenantId, systemCode, actionType: 'refresh_kpi_cache', status: 'APPROVED', executionEnabled: true, riskLevel: 'LOW' }
  }));
  assert.equal(permitted.allowed, true);
});

test('requires two distinct signed reviewers and a separate release approver for production', () => {
  const { request, keyRegistry } = deploymentFixture();
  const decision = evaluateAuthorization(request, { keyRegistry, nowMs: NOW });
  assert.equal(decision.allowed, true);
  assert.equal(decision.code, 'PRODUCTION_GATE_AUTHORIZED');
});

test('denies production when any required release gate is missing', () => {
  const { request, keyRegistry } = deploymentFixture();
  request.releaseEvidence.checks.rollbackVerification = 'NOT_VERIFIED';
  const decision = evaluateAuthorization(request, { keyRegistry, nowMs: NOW });
  assert.equal(decision.allowed, false);
  assert.equal(decision.code, 'RELEASE_EVIDENCE_INCOMPLETE');
});

test('denies altered signatures and evidence digest mismatches', () => {
  const altered = deploymentFixture();
  altered.request.approvals[0].payload.commitSha = 'c'.repeat(40);
  const signatureFailure = evaluateAuthorization(altered.request, {
    keyRegistry: altered.keyRegistry,
    nowMs: NOW
  });
  assert.equal(signatureFailure.allowed, false);
  assert.equal(signatureFailure.code, 'APPROVAL_QUORUM_NOT_MET');

  const mismatch = deploymentFixture();
  mismatch.request.approvals[0].payload.releaseEvidenceDigest = 'd'.repeat(64);
  const digestFailure = evaluateAuthorization(mismatch.request, {
    keyRegistry: mismatch.keyRegistry,
    nowMs: NOW
  });
  assert.equal(digestFailure.allowed, false);
  assert.equal(digestFailure.code, 'APPROVAL_QUORUM_NOT_MET');
});

test('denies expired approvals and same-person separation-of-duties violations', () => {
  const expired = deploymentFixture();
  expired.request.approvals[0].payload.expiresAt = '2026-12-03T07:59:00.000Z';
  const expiredDecision = evaluateAuthorization(expired.request, {
    keyRegistry: expired.keyRegistry,
    nowMs: NOW
  });
  assert.equal(expiredDecision.allowed, false);

  const duplicate = deploymentFixture();
  duplicate.request.approvals[1] = duplicate.request.approvals[0];
  const duplicateDecision = evaluateAuthorization(duplicate.request, {
    keyRegistry: duplicate.keyRegistry,
    nowMs: NOW
  });
  assert.equal(duplicateDecision.allowed, false);
  assert.equal(duplicateDecision.code, 'APPROVAL_QUORUM_NOT_MET');
});



test('rejects signed approvals with validity windows longer than 24 hours', () => {
  const { request, keyRegistry, privateKeys } = deploymentFixture();
  const approval = request.approvals[0];
  approval.payload.expiresAt = '2026-12-04T09:00:00.000Z';
  approval.signature = crypto.sign(
    null,
    Buffer.from(canonicalize(approval.payload), 'utf8'),
    privateKeys[approval.payload.subject]
  ).toString('base64');

  const decision = evaluateAuthorization(request, { keyRegistry, nowMs: NOW });
  assert.equal(decision.allowed, false);
  assert.equal(decision.code, 'APPROVAL_QUORUM_NOT_MET');
});

test('proposal execution rejects cross-tenant, high-risk and non-allowlisted effects', () => {
  const serviceIdentity = identity({
    subject: 'qqq-service',
    kind: 'service',
    roles: ['service_executor']
  });
  for (const proposal of [
    { tenantId: 'other-tenant', systemCode, actionType: 'refresh_kpi_cache', status: 'APPROVED', executionEnabled: true, riskLevel: 'LOW' },
    { tenantId, systemCode, actionType: 'send_external_payment', status: 'APPROVED', executionEnabled: true, riskLevel: 'LOW' },
    { tenantId, systemCode, actionType: 'refresh_kpi_cache', status: 'APPROVED', executionEnabled: true, riskLevel: 'HIGH' }
  ]) {
    const decision = evaluateAuthorization(basicRequest({
      identity: serviceIdentity,
      action: 'EXECUTE_PROPOSAL',
      proposal
    }));
    assert.equal(decision.allowed, false);
  }
});

test('denies stale release evidence even when all checks say PASS', () => {
  const { request, keyRegistry } = deploymentFixture();
  request.releaseEvidence.observedAt = '2026-12-01T00:00:00.000Z';
  const decision = evaluateAuthorization(request, { keyRegistry, nowMs: NOW });
  assert.equal(decision.allowed, false);
  assert.equal(decision.code, 'RELEASE_EVIDENCE_INCOMPLETE');
});

test('does not treat a passing policy decision as an executed deployment', () => {
  const { request, keyRegistry } = deploymentFixture();
  const decision = evaluateAuthorization(request, { keyRegistry, nowMs: NOW });
  assert.equal(decision.allowed, true);
  assert.match(decision.reason, /does not execute a deployment/i);
});


test('rejects reviewer or release identities backed by a reused signing key', () => {
  const reviewerKeyReuse = deploymentFixture();
  reviewerKeyReuse.keyRegistry['reviewer-2'].publicKeyPem =
    reviewerKeyReuse.keyRegistry['reviewer-1'].publicKeyPem;
  reviewerKeyReuse.request.approvals[1].signature = crypto.sign(
    null,
    Buffer.from(canonicalize(reviewerKeyReuse.request.approvals[1].payload), 'utf8'),
    reviewerKeyReuse.privateKeys['reviewer-1']
  ).toString('base64');
  const reviewerReuseDecision = evaluateAuthorization(
    reviewerKeyReuse.request,
    { keyRegistry: reviewerKeyReuse.keyRegistry, nowMs: NOW }
  );
  assert.equal(reviewerReuseDecision.allowed, false);
  assert.equal(reviewerReuseDecision.code, 'APPROVAL_QUORUM_NOT_MET');

  const releaseKeyReuse = deploymentFixture();
  releaseKeyReuse.keyRegistry['release-owner-1'].publicKeyPem =
    releaseKeyReuse.keyRegistry['reviewer-1'].publicKeyPem;
  releaseKeyReuse.request.approvals[2].signature = crypto.sign(
    null,
    Buffer.from(canonicalize(releaseKeyReuse.request.approvals[2].payload), 'utf8'),
    releaseKeyReuse.privateKeys['reviewer-1']
  ).toString('base64');
  const releaseReuseDecision = evaluateAuthorization(
    releaseKeyReuse.request,
    { keyRegistry: releaseKeyReuse.keyRegistry, nowMs: NOW }
  );
  assert.equal(releaseReuseDecision.allowed, false);
  assert.equal(releaseReuseDecision.code, 'APPROVAL_QUORUM_NOT_MET');
});
