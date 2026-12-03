'use strict';

const crypto = require('node:crypto');

const POLICY_VERSION = '1.0.0';
const SHA256_RE = /^[a-f0-9]{64}$/i;
const COMMIT_RE = /^[a-f0-9]{40}$/i;

const ROLE_ACTIONS = Object.freeze({
  reader: new Set(['READ']),
  contributor: new Set(['READ', 'PROPOSE']),
  reviewer: new Set(['READ', 'PROPOSE', 'REVIEW']),
  release_approver: new Set(['READ', 'PROPOSE']),
  deployment_operator: new Set(['READ', 'DEPLOY']),
  auditor: new Set(['READ'])
});

const REQUIRED_DEPLOYMENT_CHECKS = Object.freeze([
  'exactHeadCi',
  'applicationTests',
  'integrationAcceptance',
  'stagingAcceptance',
  'rollbackVerification',
  'securityReview'
]);

function deny(code, reason) {
  return Object.freeze({
    allowed: false,
    code,
    reason,
    policyVersion: POLICY_VERSION
  });
}

function allow(code, reason) {
  return Object.freeze({
    allowed: true,
    code,
    reason,
    policyVersion: POLICY_VERSION
  });
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Canonical JSON used for signing approval payloads. Arrays retain their order;
 * object keys are sorted recursively. Signers and verifiers must use this exact
 * representation. Only JSON-compatible values are accepted.
 */
function canonicalize(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('Non-finite numbers are not signable');
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map(canonicalize).join(',') + ']';
  }
  if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const keys = Object.keys(value).sort();
    return '{' + keys.map((key) => JSON.stringify(key) + ':' + canonicalize(value[key])).join(',') + '}';
  }
  throw new TypeError('Approval payload must contain only plain JSON values');
}

/**
 * Verifies an Ed25519-signed approval against a trusted, server-managed key
 * registry. Never accept public keys or role assignments from the request body.
 */
function verifyApproval(approval, keyRegistry, nowMs = Date.now()) {
  try {
    if (!approval || typeof approval !== 'object' || !approval.payload ||
        typeof approval.payload !== 'object' || typeof approval.signature !== 'string') {
      return { valid: false, reason: 'Malformed approval envelope' };
    }

    const payload = approval.payload;
    const required = [
      'approvalId', 'subject', 'changeId', 'commitSha', 'tenantId',
      'systemCode', 'environment', 'decision', 'issuedAt', 'expiresAt',
      'releaseEvidenceDigest'
    ];
    if (!required.every((field) => isNonEmptyString(payload[field]))) {
      return { valid: false, reason: 'Approval payload is missing required fields' };
    }
    if (approval.algorithm !== 'Ed25519') {
      return { valid: false, reason: 'Unsupported approval signature algorithm' };
    }
    if (!COMMIT_RE.test(payload.commitSha) || !SHA256_RE.test(payload.releaseEvidenceDigest)) {
      return { valid: false, reason: 'Invalid commit or evidence digest' };
    }

    const issuedAt = Date.parse(payload.issuedAt);
    const expiresAt = Date.parse(payload.expiresAt);
    if (!Number.isFinite(issuedAt) || !Number.isFinite(expiresAt) ||
        issuedAt > nowMs + 5 * 60 * 1000 || expiresAt <= nowMs || expiresAt <= issuedAt ||
        expiresAt - issuedAt > 24 * 60 * 60 * 1000) {
      return { valid: false, reason: 'Approval is expired or has an invalid time window' };
    }

    const registryEntry = keyRegistry && keyRegistry[payload.subject];
    if (!registryEntry || registryEntry.active !== true ||
        !isNonEmptyString(registryEntry.publicKeyPem) ||
        !Array.isArray(registryEntry.roles)) {
      return { valid: false, reason: 'Approver is not active in the trusted key registry' };
    }

    let requiredRole;
    if (payload.decision === 'APPROVE_REVIEW') requiredRole = 'reviewer';
    else if (payload.decision === 'AUTHORIZE_PRODUCTION') requiredRole = 'release_approver';
    else return { valid: false, reason: 'Unsupported approval decision' };

    if (!registryEntry.roles.includes(requiredRole)) {
      return { valid: false, reason: 'Approver key is not authorized for this approval type' };
    }

    const signature = Buffer.from(approval.signature, 'base64');
    if (signature.length !== 64) {
      return { valid: false, reason: 'Invalid Ed25519 signature length' };
    }
    const publicKey = crypto.createPublicKey(registryEntry.publicKeyPem);
    const valid = crypto.verify(
      null,
      Buffer.from(canonicalize(payload), 'utf8'),
      publicKey,
      signature
    );
    if (!valid) return { valid: false, reason: 'Approval signature verification failed' };

    // A trusted key must not be registered under multiple principals to create
    // artificial reviewer diversity. The server-side key registry must also bind
    // each key to a separately attested human identity.
    const keyFingerprint = crypto
      .createHash('sha256')
      .update(publicKey.export({ type: 'spki', format: 'der' }))
      .digest('hex');

    return {
      valid: true,
      subject: payload.subject,
      role: requiredRole,
      keyFingerprint,
      payload
    };
  } catch {
    return { valid: false, reason: 'Approval could not be safely verified' };
  }
}

function validateIdentity(identity) {
  if (!identity || identity.verified !== true || identity.active !== true ||
      !isNonEmptyString(identity.subject) ||
      !Array.isArray(identity.roles) ||
      !Array.isArray(identity.tenantIds) ||
      !Array.isArray(identity.systemCodes)) {
    return 'Identity is missing verified, active, subject, role or scope claims';
  }
  if (identity.kind !== 'user' && identity.kind !== 'service') {
    return 'Unknown principal type';
  }
  return null;
}

function isInScope(identity, resource) {
  return resource &&
    isNonEmptyString(resource.tenantId) &&
    isNonEmptyString(resource.systemCode) &&
    identity.tenantIds.includes(resource.tenantId) &&
    identity.systemCodes.includes(resource.systemCode);
}

function evaluateDeployment(request, { keyRegistry, nowMs }) {
  const { identity, resource, change, releaseEvidence } = request;
  if (identity.kind !== 'user' || !identity.roles.includes('deployment_operator')) {
    return deny('ROLE_REQUIRED', 'A verified deployment_operator identity is required');
  }
  if (!change || !isNonEmptyString(change.changeId) ||
      !isNonEmptyString(change.authorSubject) ||
      !COMMIT_RE.test(change.commitSha || '') ||
      !isNonEmptyString(change.environment)) {
    return deny('CHANGE_CONTEXT_INVALID', 'Deployment change context is incomplete');
  }
  if (change.environment !== 'production') {
    return deny('ENVIRONMENT_NOT_ALLOWED', 'This policy engine only authorizes production deployment gates');
  }
  if (change.authorSubject === identity.subject) {
    return deny('SEPARATION_OF_DUTIES', 'The change author cannot deploy their own change');
  }
  const evidenceObservedAt = Date.parse(releaseEvidence?.observedAt || '');
  const evidenceIsFresh = Number.isFinite(evidenceObservedAt) &&
    evidenceObservedAt <= nowMs + 5 * 60 * 1000 &&
    nowMs - evidenceObservedAt <= 24 * 60 * 60 * 1000;
  if (!releaseEvidence || releaseEvidence.decision !== 'READY' ||
      releaseEvidence.commitSha !== change.commitSha ||
      releaseEvidence.environment !== change.environment ||
      !SHA256_RE.test(releaseEvidence.digest || '') ||
      !evidenceIsFresh ||
      !releaseEvidence.checks ||
      !REQUIRED_DEPLOYMENT_CHECKS.every((name) => releaseEvidence.checks[name] === 'PASS')) {
    return deny('RELEASE_EVIDENCE_INCOMPLETE', 'Required exact-commit CI, application, integration, staging, security and rollback evidence is missing or mismatched');
  }
  if (!Array.isArray(request.approvals)) {
    return deny('APPROVALS_MISSING', 'Signed independent approvals are required');
  }

  const verified = request.approvals
    .map((approval) => verifyApproval(approval, keyRegistry, nowMs))
    .filter((result) => result.valid);

  const commonMatch = (result) => {
    const p = result.payload;
    return p.changeId === change.changeId &&
      p.commitSha === change.commitSha &&
      p.tenantId === resource.tenantId &&
      p.systemCode === resource.systemCode &&
      p.environment === change.environment &&
      p.releaseEvidenceDigest === releaseEvidence.digest;
  };

  const reviews = verified.filter((result) =>
    result.role === 'reviewer' &&
    result.payload.decision === 'APPROVE_REVIEW' &&
    commonMatch(result)
  );
  const releaseAuthorizations = verified.filter((result) =>
    result.role === 'release_approver' &&
    result.payload.decision === 'AUTHORIZE_PRODUCTION' &&
    commonMatch(result)
  );

  const reviewerSubjects = [...new Set(reviews.map((result) => result.subject))];
  const releaseSubjects = [...new Set(releaseAuthorizations.map((result) => result.subject))];
  const reviewerKeyFingerprints = [...new Set(reviews.map((result) => result.keyFingerprint))];
  const releaseKeyFingerprints = [...new Set(releaseAuthorizations.map((result) => result.keyFingerprint))];
  const allApprovalKeyFingerprints = [...reviewerKeyFingerprints, ...releaseKeyFingerprints];
  if (
    reviewerSubjects.length < 2 ||
    releaseSubjects.length < 1 ||
    reviewerKeyFingerprints.length !== reviewerSubjects.length ||
    releaseKeyFingerprints.length !== releaseSubjects.length ||
    new Set(allApprovalKeyFingerprints).size !== allApprovalKeyFingerprints.length
  ) {
    return deny('APPROVAL_QUORUM_NOT_MET', 'Two distinct reviewers and one separate release approver must use unique trusted signing keys for the same commit and evidence digest');
  }

  const requiredActors = new Set([change.authorSubject, identity.subject]);
  for (const subject of reviewerSubjects) requiredActors.add(subject);
  for (const subject of releaseSubjects) requiredActors.add(subject);
  if (requiredActors.size !== 2 + reviewerSubjects.length + releaseSubjects.length) {
    return deny('SEPARATION_OF_DUTIES', 'Author, deploy operator, reviewers and release approver must be distinct people');
  }

  return allow('PRODUCTION_GATE_AUTHORIZED', 'All policy checks and signed approval gates passed; this decision does not execute a deployment');
}

/**
 * Deterministic policy decision only. It does not authenticate a JWT, access a
 * database, persist an audit record or execute an action. The caller must supply
 * identity claims from trusted token verification and release evidence fetched
 * from the authoritative evidence store, never from untrusted client input.
 */
function evaluateAuthorization(request, options = {}) {
  if (!request || typeof request !== 'object') {
    return deny('REQUEST_INVALID', 'Authorization request must be an object');
  }

  const { identity, action, resource } = request;
  const identityError = validateIdentity(identity);
  if (identityError) return deny('IDENTITY_NOT_VERIFIED', identityError);
  if (!isInScope(identity, resource)) {
    return deny('SCOPE_DENIED', 'Principal is not authorized for the requested tenant and system scope');
  }

  if (action === 'DEPLOY') {
    return evaluateDeployment(request, {
      keyRegistry: options.keyRegistry || Object.create(null),
      nowMs: options.nowMs ?? Date.now()
    });
  }

  if (action === 'EXECUTE_PROPOSAL') {
    if (identity.kind !== 'service' || !identity.roles.includes('service_executor')) {
      return deny('SERVICE_ROLE_REQUIRED', 'Proposal execution is limited to an authenticated service_executor');
    }
    const proposal = request.proposal;
    const safeInternalActions = new Set([
      'refresh_kpi_cache',
      'rebuild_search_index',
      'recompute_summary'
    ]);
    if (!proposal ||
        proposal.tenantId !== resource.tenantId ||
        proposal.systemCode !== resource.systemCode ||
        proposal.status !== 'APPROVED' ||
        proposal.executionEnabled !== true ||
        proposal.riskLevel !== 'LOW' ||
        !safeInternalActions.has(proposal.actionType)) {
      return deny('PROPOSAL_NOT_EXECUTABLE', 'Only approved, execution-enabled, low-risk, tenant-matched internal maintenance actions may pass this gate');
    }
    return allow('PROPOSAL_EXECUTION_GATE_PASSED', 'Execution policy gate passed; the caller remains responsible for audited execution');
  }

  const allowedForAction = Object.entries(ROLE_ACTIONS)
    .filter(([, actions]) => actions.has(action))
    .map(([role]) => role);
  if (allowedForAction.length === 0) {
    return deny('ACTION_UNKNOWN', 'Unknown actions are denied by default');
  }

  if (identity.kind !== 'user' || !identity.roles.some((role) => allowedForAction.includes(role))) {
    return deny('ROLE_REQUIRED', 'Principal does not hold a role permitted for this action');
  }

  if (action === 'REVIEW') {
    if (!request.change || !isNonEmptyString(request.change.authorSubject) ||
        request.change.authorSubject === identity.subject) {
      return deny('SEPARATION_OF_DUTIES', 'A reviewer cannot review their own change');
    }
  }

  return allow('POLICY_ALLOWED', 'Identity, role and resource scope checks passed');
}

module.exports = {
  POLICY_VERSION,
  REQUIRED_DEPLOYMENT_CHECKS,
  canonicalize,
  verifyApproval,
  evaluateAuthorization
};
