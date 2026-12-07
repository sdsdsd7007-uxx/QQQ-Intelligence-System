'use strict';

const fs = require('node:fs');
const path = require('node:path');
const ROLE_REGISTRY_PATH = path.join(__dirname, 'agent-constitution.json');
const ROLE_REGISTRY = JSON.parse(fs.readFileSync(ROLE_REGISTRY_PATH, 'utf8'));
const ROLE_LOOKUP = new Map(ROLE_REGISTRY.roles.map((role) => [role.role_id, role]));

const CAPABILITY_MAX_AUTONOMY = Object.freeze({
  research: 'A1',
  analysis: 'A1',
  planning: 'A1',
  evidence_audit: 'A1',
  risk_review: 'A1',
  scenario_simulation: 'A3'
});
const AUTONOMY_ORDER = Object.freeze({ A0: 0, A1: 1, A2: 2, A3: 3, A4: 4, A5: 5 });
const ALLOWED_ACTIONS = new Set(['observe', 'analyze', 'recommend', 'simulate']);
const ALLOWED_FIELDS = new Set([
  'action', 'capability', 'actor', 'requested_autonomy', 'environment',
  'network', 'tenant_id', 'correlation_id', 'purpose', 'role_id'
]);
const BLOCKED_ACTIONS = new Set([
  'execute', 'write', 'delete', 'deploy', 'publish', 'merge', 'sync',
  'synchronize', 'grant', 'revoke', 'purchase', 'transfer', 'send',
  'approve', 'change_policy', 'change_permissions', 'create_connector'
]);

function hold(reason, details = {}) {
  return {
    decision: 'HOLD',
    allowed: false,
    execution_authorized: false,
    reason,
    missing_or_invalid: details
  };
}
function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function isUuid(value) {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function evaluateControlRequest(request) {
  if (!isPlainObject(request)) return hold('Request must be a plain object.');
  const unknown = Object.keys(request).filter((key) => !ALLOWED_FIELDS.has(key));
  if (unknown.length) return hold('Unknown fields are rejected by default.', { unknown_fields: unknown });
  const required = ['action', 'capability', 'actor', 'role_id', 'requested_autonomy', 'environment', 'network', 'tenant_id', 'correlation_id'];
  const missing = required.filter((key) => !Object.prototype.hasOwnProperty.call(request, key));
  if (missing.length) return hold('Required fields are missing.', { missing_fields: missing });
  if (typeof request.action !== 'string' || typeof request.capability !== 'string' || typeof request.actor !== 'string' || typeof request.role_id !== 'string') {
    return hold('Action, capability and actor must be strings.');
  }
  if (typeof request.requested_autonomy !== 'string' || !Object.prototype.hasOwnProperty.call(AUTONOMY_ORDER, request.requested_autonomy)) {
    return hold('Autonomy level is invalid.');
  }
  if (request.network !== false) return hold('Network access must be explicitly false.');
  if (!isUuid(request.tenant_id) || !isUuid(request.correlation_id)) return hold('Tenant and correlation IDs must be valid UUIDs.');
  if (request.actor.trim() === '') return hold('Actor reference is required.');
  if (request.purpose !== undefined && (typeof request.purpose !== 'string' || request.purpose.trim() === '')) {
    return hold('Purpose must be a non-empty string when supplied.');
  }

  const action = request.action.trim().toLowerCase();
  const capability = request.capability.trim().toLowerCase();
  const environment = typeof request.environment === 'string' ? request.environment.trim().toLowerCase() : '';
  if (BLOCKED_ACTIONS.has(action)) return hold('This control plane does not authorize consequential or external actions.');
  if (!ALLOWED_ACTIONS.has(action)) return hold('Unknown action; default-deny policy applies.');
  if (!Object.prototype.hasOwnProperty.call(CAPABILITY_MAX_AUTONOMY, capability)) {
    return hold('Capability is not registered in the V50 logical capability set.');
  }
  const role = ROLE_LOOKUP.get(request.role_id);
  if (!role) return hold('Agent role is not registered in the V50 constitution.');
  if (!role.capabilities.includes(capability)) return hold('The registered role is not permitted to request this capability.');
  if (role.may_approve !== false || role.may_execute !== false || role.may_change_policy !== false || role.network !== false) {
    return hold('The role registry violates the non-execution V50 constitution.');
  }
  const capabilityCeiling = Math.min(AUTONOMY_ORDER[CAPABILITY_MAX_AUTONOMY[capability]], AUTONOMY_ORDER[role.max_autonomy]);
  if (AUTONOMY_ORDER[request.requested_autonomy] > capabilityCeiling) {
    return hold('Requested autonomy exceeds the capability ceiling.');
  }

  if (action === 'simulate') {
    if (environment !== 'isolated_sandbox') return hold('Simulation requires the isolated_sandbox environment.');
    if (request.requested_autonomy !== 'A3') return hold('Scenario simulation requires an explicit A3 sandbox request.');
    return {
      decision: 'ALLOW_LOCAL_SIMULATION_PROPOSAL',
      allowed: true,
      execution_authorized: false,
      reason: 'A bounded simulation proposal may be prepared; no worker or execution adapter is enabled.',
      constraints: { network: false, environment: 'isolated_sandbox', autonomy_ceiling: 'A3', side_effects: false }
    };
  }

  if (environment !== 'local_offline') return hold('Observation, analysis and recommendation require local_offline mode.');
  return {
    decision: action === 'recommend' ? 'RECOMMENDATION_ONLY' : 'ALLOW_OFFLINE_ANALYSIS',
    allowed: true,
    execution_authorized: false,
    reason: 'Local offline decision-support work only; this is not approval or execution authority.',
    constraints: { network: false, environment: 'local_offline', autonomy_ceiling: 'A1', side_effects: false }
  };
}

function evaluateSeparationOfDuties({ author, requester, reviewer, approver } = {}) {
  const actors = { author, requester, reviewer, approver };
  const missing = Object.entries(actors)
    .filter(([, value]) => typeof value !== 'string' || value.trim() === '')
    .map(([key]) => key);
  if (missing.length) return hold('All four role identities are required for this high-impact approval pattern.', { missing });

  // Compare normalized identity references so whitespace or letter-case differences
  // cannot accidentally satisfy a separation-of-duties rule.
  const normalized = Object.fromEntries(
    Object.entries(actors).map(([role, value]) => [role, value.trim().toLowerCase()])
  );
  const rolesByIdentity = new Map();
  for (const [role, identity] of Object.entries(normalized)) {
    const roles = rolesByIdentity.get(identity) || [];
    roles.push(role);
    rolesByIdentity.set(identity, roles);
  }
  const duplicateRoles = Array.from(rolesByIdentity.values()).filter((roles) => roles.length > 1);
  if (duplicateRoles.length) {
    return hold(
      'Requester, author, independent reviewer and release approver must all be distinct identities.',
      { duplicate_roles: duplicateRoles }
    );
  }
  return {
    decision: 'SEPARATION_OF_DUTIES_CHECK_PASSED',
    allowed: true,
    execution_authorized: false,
    reason: 'All four normalized role identities are distinct; identity authenticity and authorization still require a trusted provider.'
  };
}

const RELEASE_GATES = Object.freeze([
  'requirements_accepted',
  'exact_head_ci',
  'application_tests',
  'integration_acceptance',
  'independent_review',
  'staging_acceptance',
  'rollback_verified',
  'trusted_authorization',
  'release_approval'
]);
function evaluateReleaseGates(gates = {}) {
  if (!isPlainObject(gates)) return hold('Release gates must be an object.');
  const missing = RELEASE_GATES.filter((key) => gates[key] !== true);
  return missing.length
    ? hold('One or more mandatory release gates are not evidenced as PASS.', { missing_gates: missing })
    : {
      decision: 'ALL_GATES_EVIDENCED',
      allowed: true,
      execution_authorized: false,
      reason: 'Gate inputs are all true; final deployment still requires a trusted release controller.',
      gates: RELEASE_GATES.slice()
    };
}

module.exports = {
  CAPABILITY_MAX_AUTONOMY,
  AUTONOMY_ORDER,
  ALLOWED_ACTIONS,
  evaluateControlRequest,
  evaluateSeparationOfDuties,
  evaluateReleaseGates,
  RELEASE_GATES
};
