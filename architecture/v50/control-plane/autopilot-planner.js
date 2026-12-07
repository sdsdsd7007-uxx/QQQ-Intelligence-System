'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { evaluateControlRequest } = require('./policy');

const AUTOPILOT_DIR = path.join(__dirname, '..', 'autopilots');
const OPERATIONAL_CATALOGUE = JSON.parse(fs.readFileSync(path.join(AUTOPILOT_DIR, 'autopilot-catalogue.json'), 'utf8'));
const STRATEGIC_LAYER = JSON.parse(fs.readFileSync(path.join(AUTOPILOT_DIR, 'strategic-autopilot-layer.json'), 'utf8'));
const ROADMAP = JSON.parse(fs.readFileSync(path.join(AUTOPILOT_DIR, 'autopilot-maturity-roadmap.json'), 'utf8'));

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

// Module-loaded catalogue graphs are immutable, keeping cached closures stable.
deepFreeze(OPERATIONAL_CATALOGUE);
deepFreeze(STRATEGIC_LAYER);
deepFreeze(ROADMAP);

const OPERATIONAL_LOOKUP = new Map(OPERATIONAL_CATALOGUE.autopilots.map((item) => [item.autopilot_id, item]));
const STRATEGIC_LOOKUP = new Map(STRATEGIC_LAYER.autopilots.map((item) => [item.autopilot_id, item]));
const REQUEST_KEYS = new Set([
  'strategic_autopilot_id', 'actor', 'tenant_id', 'correlation_id',
  'network', 'context_by_autopilot', 'idempotency_key'
]);

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function isUuid(value) {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (!isPlainObject(value)) return value;
  return Object.keys(value).sort().reduce((out, key) => {
    out[key] = canonicalize(value[key]);
    return out;
  }, {});
}
function fingerprint(value) {
  return createHash('sha256').update(JSON.stringify(canonicalize(value))).digest('hex');
}

const DEFAULT_DEPENDENCY_ORDER_CACHE = new Map();
const MAX_DEPENDENCY_CACHE_ENTRIES = 128;
const MAX_DEPENDENCY_ROOTS = 32;
let dependencyCacheHits = 0;
let dependencyCacheMisses = 0;

function resolveDependencyOrder(rootIds, catalogue = OPERATIONAL_CATALOGUE) {
  if (!Array.isArray(rootIds) || rootIds.length > MAX_DEPENDENCY_ROOTS ||
      rootIds.some((id) => typeof id !== 'string' || id.trim() === '')) {
    throw new Error('Dependency roots must be an array of up to 32 non-empty string IDs.');
  }

  const useDefaultCache = catalogue === OPERATIONAL_CATALOGUE;
  const cacheKey = useDefaultCache ? JSON.stringify(rootIds) : null;
  if (useDefaultCache && DEFAULT_DEPENDENCY_ORDER_CACHE.has(cacheKey)) {
    dependencyCacheHits += 1;
    const cached = DEFAULT_DEPENDENCY_ORDER_CACHE.get(cacheKey);
    DEFAULT_DEPENDENCY_ORDER_CACHE.delete(cacheKey);
    DEFAULT_DEPENDENCY_ORDER_CACHE.set(cacheKey, cached);
    return cached.slice();
  }

  const lookup = useDefaultCache
    ? OPERATIONAL_LOOKUP
    : new Map(catalogue.autopilots.map((item) => [item.autopilot_id, item]));
  const visiting = new Set();
  const visited = new Set();
  const ordered = [];

  function visit(id) {
    const item = lookup.get(id);
    if (!item) throw new Error('Unknown autopilot dependency: ' + id);
    if (visiting.has(id)) throw new Error('Autopilot dependency cycle detected at: ' + id);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of item.dependencies || []) visit(dependency);
    visiting.delete(id);
    visited.add(id);
    ordered.push(item);
  }

  for (const id of rootIds) visit(id);

  if (useDefaultCache) {
    dependencyCacheMisses += 1;
    if (DEFAULT_DEPENDENCY_ORDER_CACHE.size >= MAX_DEPENDENCY_CACHE_ENTRIES) {
      const oldestKey = DEFAULT_DEPENDENCY_ORDER_CACHE.keys().next().value;
      DEFAULT_DEPENDENCY_ORDER_CACHE.delete(oldestKey);
    }
    DEFAULT_DEPENDENCY_ORDER_CACHE.set(cacheKey, Object.freeze(ordered.slice()));
  }
  return ordered;
}

function getDependencyCacheStats() {
  return {
    hits: dependencyCacheHits,
    misses: dependencyCacheMisses,
    entries: DEFAULT_DEPENDENCY_ORDER_CACHE.size,
    max_entries: MAX_DEPENDENCY_CACHE_ENTRIES
  };
}

function validateContext(context, requiredInputs) {
  if (!isPlainObject(context)) {
    return { ready: false, missing: requiredInputs.slice(), errors: ['Context must be a plain JSON object.'] };
  }
  const allowed = new Set(requiredInputs);
  const unknown = Object.keys(context).filter((key) => !allowed.has(key));
  const missing = requiredInputs.filter((key) => !Object.prototype.hasOwnProperty.call(context, key));
  const errors = [];
  if (unknown.length) errors.push('Unknown context fields: ' + unknown.join(', '));

  for (const [key, value] of Object.entries(context)) {
    if (key === 'evidence_refs' || key.endsWith('_refs') || key === 'kpi_ids') {
      if (!Array.isArray(value) || value.length === 0 || value.length > 100 ||
          value.some((entry) => typeof entry !== 'string' || entry.trim() === '' || entry.length > 512)) {
        errors.push(key + ' must be a non-empty array of up to 100 bounded strings.');
      }
    } else if (key === 'scenario_inputs') {
      if (!isPlainObject(value) || Object.keys(value).length === 0) {
        errors.push('scenario_inputs must be a non-empty JSON object.');
      }
    } else if (key === 'as_of') {
      if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
        errors.push('as_of must be a valid ISO timestamp.');
      }
    } else if (typeof value !== 'string' || value.trim() === '' || value.length > 512) {
      errors.push(key + ' must be a non-empty string of up to 512 characters.');
    }
  }

  if (missing.length) errors.push('Missing required inputs: ' + missing.join(', '));
  if (!missing.length && !errors.length && (!Array.isArray(context.evidence_refs) || context.evidence_refs.length === 0)) {
    errors.push('At least one evidence reference is required.');
  }
  if (!missing.length && !errors.length && (typeof context.scope_ref !== 'string' || context.scope_ref.trim() === '')) {
    errors.push('A non-empty scope_ref is required.');
  }
  return { ready: missing.length === 0 && errors.length === 0, missing, errors };
}

function buildAutopilotPlan(input, plans = new Map(), now = new Date()) {
  if (!isPlainObject(input)) return { decision: 'HOLD', reason: 'Request must be a plain JSON object.' };
  const unknown = Object.keys(input).filter((key) => !REQUEST_KEYS.has(key));
  if (unknown.length) return { decision: 'HOLD', reason: 'Unknown request fields are rejected.', unknown_fields: unknown };
  const required = Array.from(REQUEST_KEYS);
  const missing = required.filter((key) => !Object.prototype.hasOwnProperty.call(input, key));
  if (missing.length) return { decision: 'HOLD', reason: 'Required plan fields are missing.', missing_fields: missing };
  if (!isUuid(input.tenant_id) || !isUuid(input.correlation_id)) {
    return { decision: 'HOLD', reason: 'Tenant and correlation IDs must be valid UUIDs.' };
  }
  if (typeof input.actor !== 'string' || input.actor.trim() === '') {
    return { decision: 'HOLD', reason: 'A requester reference is required.' };
  }
  if (input.network !== false) {
    return { decision: 'HOLD', reason: 'Autopilot planning must explicitly disable network access.' };
  }
  if (typeof input.idempotency_key !== 'string' || input.idempotency_key.trim() === '' || input.idempotency_key.length > 160) {
    return { decision: 'HOLD', reason: 'A bounded idempotency key is required.' };
  }
  if (!isPlainObject(input.context_by_autopilot)) {
    return { decision: 'HOLD', reason: 'context_by_autopilot must be a JSON object keyed by operational autopilot ID.' };
  }

  const strategic = STRATEGIC_LOOKUP.get(input.strategic_autopilot_id);
  if (!strategic) return { decision: 'HOLD', reason: 'Strategic autopilot is not registered.' };

  let ordered;
  try {
    ordered = resolveDependencyOrder(strategic.maps_to);
  } catch (error) {
    return { decision: 'HOLD', reason: error.message };
  }
  const contextIds = Object.keys(input.context_by_autopilot);
  const allowedContextIds = new Set(ordered.map((unit) => unit.autopilot_id));
  const unexpectedContexts = contextIds.filter((id) => !allowedContextIds.has(id));
  if (unexpectedContexts.length) {
    return { decision: 'HOLD', reason: 'Context supplied for a unit outside the resolved dependency composition.', unexpected_contexts: unexpectedContexts };
  }

  const requestFingerprint = fingerprint({
    strategic_autopilot_id: input.strategic_autopilot_id,
    actor: input.actor,
    tenant_id: input.tenant_id,
    correlation_id: input.correlation_id,
    network: input.network,
    context_by_autopilot: input.context_by_autopilot
  });
  const existing = plans.get(input.idempotency_key);
  if (existing) {
    if (existing.input_fingerprint === requestFingerprint) return { decision: 'IDEMPOTENT_REPLAY', plan: existing };
    return { decision: 'HOLD', reason: 'Idempotency key was already used with a different plan payload.' };
  }

  const taskStates = new Map();
  const tasks = [];
  for (const unit of ordered) {
    const context = input.context_by_autopilot[unit.autopilot_id];
    const contextCheck = validateContext(context, unit.required_inputs);
    const blockedDependencies = (unit.dependencies || []).filter((dependency) =>
      taskStates.get(dependency) !== 'READY_TO_PROPOSE'
    );

    let policy = null;
    if (contextCheck.ready && blockedDependencies.length === 0) {
      const simulation = unit.capability === 'scenario_simulation';
      policy = evaluateControlRequest({
        action: simulation ? 'simulate' : 'recommend',
        capability: unit.capability,
        actor: input.actor,
        role_id: unit.role_id,
        requested_autonomy: unit.max_autonomy,
        environment: unit.environment,
        network: false,
        tenant_id: input.tenant_id,
        correlation_id: input.correlation_id,
        purpose: 'Prepare a proposal-only task for ' + unit.name
      });
    }

    let state = 'READY_TO_PROPOSE';
    const blockers = [];
    if (!contextCheck.ready) {
      state = 'HOLD';
      blockers.push(...contextCheck.errors);
    }
    if (blockedDependencies.length) {
      state = 'HOLD';
      blockers.push('Dependencies are not ready: ' + blockedDependencies.join(', '));
    }
    if (policy && !policy.allowed) {
      state = 'HOLD';
      blockers.push(policy.reason);
    }
    if (!contextCheck.ready || blockedDependencies.length || !policy) {
      if (!policy && !blockers.length) blockers.push('Policy preflight was not completed.');
    }

    taskStates.set(unit.autopilot_id, state);
    tasks.push({
      task_id: randomUUID(),
      autopilot_id: unit.autopilot_id,
      name: unit.name,
      role_id: unit.role_id,
      capability: unit.capability,
      autonomy_ceiling: unit.max_autonomy,
      dependencies: unit.dependencies || [],
      input_fingerprint: context ? fingerprint(context) : null,
      required_inputs: unit.required_inputs,
      evidence_status: 'NOT_VERIFIED',
      preflight_status: 'SCHEMA_AND_ROLE_POLICY_ONLY',
      state,
      policy_decision: policy ? policy.decision : 'NOT_EVALUATED',
      execution_authorized: false,
      worker_started: false,
      network_enabled: false,
      blockers
    });
  }

  const blocked = tasks.filter((task) => task.state === 'HOLD');
  const createdAt = now.toISOString();
  const plan = Object.freeze({
    plan_id: randomUUID(),
    strategic_autopilot_id: strategic.autopilot_id,
    strategic_autopilot_name: strategic.name,
    tenant_id: input.tenant_id,
    correlation_id: input.correlation_id,
    requester_ref: input.actor,
    idempotency_key: input.idempotency_key,
    input_fingerprint: requestFingerprint,
    evidence_status: 'NOT_VERIFIED',
    evidence_validation: 'NOT_PERFORMED_NO_SOURCE_CONNECTOR',
    state: blocked.length ? 'HOLD' : 'PROPOSED_NOT_EXECUTED',
    tasks,
    task_count: tasks.length,
    ready_task_count: tasks.length - blocked.length,
    held_task_count: blocked.length,
    execution_authorized: false,
    workers_started: false,
    network_enabled: false,
    created_at: createdAt,
    expires_at: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    limitations: [
      'Plan creation does not start a worker, queue or scheduler.',
      'Identity and role labels are not cryptographically authenticated by this local prototype.',
      'All tasks remain proposals; no source data is changed.',
      'Required input shapes and local role policy are checked; referenced evidence content is not fetched or verified.',
      'A complete proposal is not approval or release authorization.'
    ]
  });
  plans.set(input.idempotency_key, plan);
  return { decision: plan.state, plan };
}

module.exports = {
  OPERATIONAL_CATALOGUE,
  STRATEGIC_LAYER,
  ROADMAP,
  resolveDependencyOrder,
  getDependencyCacheStats,
  validateContext,
  buildAutopilotPlan
};
