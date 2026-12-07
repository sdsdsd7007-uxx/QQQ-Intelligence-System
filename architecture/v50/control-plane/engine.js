'use strict';

const { createHash, randomUUID } = require('node:crypto');
const { evaluateControlRequest } = require('./policy');

const ALLOWED_JOB_CAPABILITIES = new Set([
  'research', 'analysis', 'planning', 'evidence_audit', 'risk_review', 'scenario_simulation'
]);

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, canonicalize(value[key])])
    );
  }
  return value;
}

function fingerprint(value) {
  return createHash('sha256')
    .update(JSON.stringify(canonicalize(value)))
    .digest('hex');
}

function createJobProposal(input, jobs = new Map(), now = new Date()) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { decision: 'HOLD', error: 'Job request must be a JSON object.' };
  }
  const allowed = new Set([
    'capability', 'purpose', 'actor', 'role_id', 'tenant_id', 'correlation_id',
    'requested_autonomy', 'environment', 'network', 'input_refs', 'idempotency_key'
  ]);
  const unknown = Object.keys(input).filter((key) => !allowed.has(key));
  if (unknown.length) return { decision: 'HOLD', error: 'Unknown job fields are rejected.', unknown_fields: unknown };
  const required = ['capability', 'purpose', 'actor', 'role_id', 'tenant_id', 'correlation_id', 'requested_autonomy', 'environment', 'network', 'idempotency_key'];
  const missing = required.filter((key) => !Object.prototype.hasOwnProperty.call(input, key));
  if (missing.length) return { decision: 'HOLD', error: 'Required job fields are missing.', missing_fields: missing };
  if (typeof input.capability !== 'string' || !ALLOWED_JOB_CAPABILITIES.has(input.capability)) {
    return { decision: 'HOLD', error: 'Job capability is not registered.' };
  }
  if (typeof input.purpose !== 'string' || input.purpose.trim().length < 8) {
    return { decision: 'HOLD', error: 'Purpose must contain at least eight non-whitespace characters.' };
  }
  if (!Array.isArray(input.input_refs) && input.input_refs !== undefined) {
    return { decision: 'HOLD', error: 'input_refs must be an array.' };
  }
  const refs = input.input_refs || [];
  if (refs.some((ref) => typeof ref !== 'string' || ref.trim() === '')) {
    return { decision: 'HOLD', error: 'Every input reference must be a non-empty string.' };
  }
  if (typeof input.idempotency_key !== 'string' || input.idempotency_key.trim() === '') {
    return { decision: 'HOLD', error: 'A non-empty idempotency key is required.' };
  }
  const idempotencyKey = input.idempotency_key.trim();
  if (idempotencyKey.length > 256) {
    return { decision: 'HOLD', error: 'Idempotency key must not exceed 256 characters.' };
  }
  const { idempotency_key: _ignoredKey, ...requestPayload } = input;
  const requestFingerprint = fingerprint(requestPayload);
  const existing = jobs.get(idempotencyKey);
  if (existing) {
    if (existing.request_fingerprint !== requestFingerprint) {
      return { decision: 'HOLD', error: 'Idempotency key is already bound to a different request payload.' };
    }
    return { decision: 'IDEMPOTENT_REPLAY', job: existing };
  }

  const action = input.capability === 'scenario_simulation' ? 'simulate' : 'recommend';
  const control = evaluateControlRequest({
    action,
    capability: input.capability,
    actor: input.actor,
    role_id: input.role_id,
    tenant_id: input.tenant_id,
    correlation_id: input.correlation_id,
    requested_autonomy: input.requested_autonomy,
    environment: input.environment,
    network: input.network,
    purpose: input.purpose
  });
  if (!control.allowed) return { decision: 'HOLD', policy: control };

  const createdAt = now.toISOString();
  const job = {
    job_id: randomUUID(),
    idempotency_key: idempotencyKey,
    capability: input.capability,
    purpose: input.purpose,
    requester_ref: input.actor,
    role_id: input.role_id,
    tenant_id: input.tenant_id,
    correlation_id: input.correlation_id,
    input_refs: refs.slice(),
    state: 'PROPOSED',
    execution_authorized: false,
    worker_started: false,
    network_enabled: false,
    policy_decision: control.decision,
    created_at: createdAt,
    expires_at: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
  };
  Object.defineProperty(job, 'request_fingerprint', { value: requestFingerprint, enumerable: false });
  Object.freeze(job);
  jobs.set(idempotencyKey, job);
  return { decision: 'PROPOSAL_CREATED', job };
}

module.exports = { createJobProposal };
