'use strict';

const REQUIRED_WEIGHTS = Object.freeze([
  'strategic_alignment',
  'user_or_public_benefit',
  'capability_gap_non_duplication',
  'feasibility_maturity',
  'security_privacy_safety',
  'total_cost_resource_fit',
  'interoperability_reversibility',
  'measurable_outcomes'
]);
const ALLOWED_DOMAINS = new Set(['Q', 'Z', 'QZ', 'QQQ', 'SIN', 'SAADA']);
const ALLOWED_PRIORITIES = new Set(['P0', 'P1', 'P2', 'P3']);

function isRecord(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function hasOnlyKeys(value, allowed) {
  return Object.keys(value).every(key => allowed.includes(key));
}

function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateBacklog(backlog) {
  const errors = [];
  if (!isRecord(backlog)) return { valid: false, errors: ['Backlog must be an object.'] };
  const rootKeys = ['registry_id', 'version', 'status', 'as_of', 'scoring_model', 'scoring_weights', 'decision_states', 'hard_gates', 'opportunities', 'governance'];
  if (!hasOnlyKeys(backlog, rootKeys)) errors.push('Backlog contains unsupported root properties.');
  if (backlog.registry_id !== 'QQQ-INNOVATION-BACKLOG') errors.push('registry_id is not canonical.');
  if (!/^\d+\.\d+\.\d+$/.test(backlog.version || '')) errors.push('version must be semantic versioning.');
  if (!['PROPOSED_RESEARCH_PORTFOLIO', 'ACTIVE_RESEARCH_PORTFOLIO'].includes(backlog.status)) errors.push('status is invalid.');
  if (!isIsoDate(backlog.as_of)) errors.push('as_of must be an ISO date.');
  if (!isRecord(backlog.scoring_weights)) errors.push('scoring_weights must be an object.');
  else {
    const keys = Object.keys(backlog.scoring_weights).sort();
    const expected = [...REQUIRED_WEIGHTS].sort();
    if (JSON.stringify(keys) !== JSON.stringify(expected)) errors.push('scoring_weights keys do not match the canonical model.');
    for (const key of REQUIRED_WEIGHTS) {
      const value = backlog.scoring_weights[key];
      if (!Number.isInteger(value) || value < 0 || value > 100) errors.push('Invalid scoring weight: ' + key);
    }
    const total = REQUIRED_WEIGHTS.reduce((sum, key) => sum + (Number.isInteger(backlog.scoring_weights[key]) ? backlog.scoring_weights[key] : 0), 0);
    if (total !== 100) errors.push('Scoring weights must total 100; found ' + total + '.');
  }
  if (!Array.isArray(backlog.decision_states) || !backlog.decision_states.length || backlog.decision_states.some(x => typeof x !== 'string' || !x.trim()) || new Set(backlog.decision_states).size !== backlog.decision_states.length) errors.push('decision_states must be a non-empty unique array.');
  if (!Array.isArray(backlog.hard_gates) || !backlog.hard_gates.length || backlog.hard_gates.some(x => typeof x !== 'string' || !x.trim()) || new Set(backlog.hard_gates).size !== backlog.hard_gates.length) errors.push('hard_gates must be a non-empty unique array.');
  if (!Array.isArray(backlog.opportunities) || !backlog.opportunities.length) errors.push('opportunities must be a non-empty array.');
  else {
    const ids = new Set();
    for (const item of backlog.opportunities) {
      if (!isRecord(item)) { errors.push('Every opportunity must be an object.'); continue; }
      if (!hasOnlyKeys(item, ['id', 'name', 'category', 'priority', 'owner_domain', 'status', 'rationale', 'dependencies', 'acceptance'])) errors.push('Unsupported properties for ' + String(item.id));
      if (!/^OPP-\d{3,}$/.test(item.id || '')) errors.push('Invalid opportunity ID: ' + String(item.id));
      if (ids.has(item.id)) errors.push('Duplicate opportunity ID: ' + item.id);
      ids.add(item.id);
      if (typeof item.name !== 'string' || item.name.trim().length < 3) errors.push('Invalid name for ' + item.id);
      if (typeof item.category !== 'string' || item.category.trim().length < 2) errors.push('Invalid category for ' + item.id);
      if (!ALLOWED_PRIORITIES.has(item.priority)) errors.push('Invalid priority for ' + item.id);
      if (!ALLOWED_DOMAINS.has(item.owner_domain)) errors.push('Invalid owner domain for ' + item.id);
      if (typeof item.status !== 'string' || item.status.trim().length < 2) errors.push('Invalid status for ' + item.id);
      if (typeof item.rationale !== 'string' || item.rationale.trim().length < 10) errors.push('Invalid rationale for ' + item.id);
      if (!Array.isArray(item.dependencies) || new Set(item.dependencies).size !== item.dependencies.length || item.dependencies.some(x => typeof x !== 'string' || !x.trim())) errors.push('Invalid dependencies for ' + item.id);
      if (!Array.isArray(item.acceptance) || !item.acceptance.length || new Set(item.acceptance).size !== item.acceptance.length || item.acceptance.some(x => typeof x !== 'string' || !x.trim())) errors.push('Invalid acceptance criteria for ' + item.id);
    }
  }
  const g = backlog.governance;
  const expectedGovernance = {
    default_mode: 'READ_ANALYZE_RECOMMEND',
    external_spend_usd: 0,
    background_jobs_enabled: false,
    production_release: 'HOLD',
    self_approval: false,
    rollback_required: true,
    manual_authorization_for_mutations: true
  };
  if (!isRecord(g)) errors.push('governance must be an object.');
  else {
    if (!hasOnlyKeys(g, Object.keys(expectedGovernance))) errors.push('Governance contains unsupported properties.');
    for (const [key, expected] of Object.entries(expectedGovernance)) {
      if (g[key] !== expected) errors.push('Governance invariant failed: ' + key);
    }
  }
  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
}

function scoreOpportunity(ratings, weights) {
  if (!isRecord(ratings) || !isRecord(weights)) throw new TypeError('ratings and weights must be objects.');
  const keys = [...REQUIRED_WEIGHTS];
  if (!hasOnlyKeys(ratings, keys) || !hasOnlyKeys(weights, keys)) throw new TypeError('ratings and weights must contain exactly the canonical keys.');
  for (const key of keys) {
    if (!Number.isInteger(ratings[key]) || ratings[key] < 0 || ratings[key] > 5) throw new RangeError('Rating must be an integer from 0 to 5: ' + key);
    if (!Number.isInteger(weights[key]) || weights[key] < 0 || weights[key] > 100) throw new RangeError('Weight must be an integer from 0 to 100: ' + key);
  }
  const totalWeight = keys.reduce((sum, key) => sum + weights[key], 0);
  if (totalWeight !== 100) throw new RangeError('Weights must total 100.');
  const score = keys.reduce((sum, key) => sum + (ratings[key] / 5) * weights[key], 0);
  return Number(score.toFixed(2));
}

function triageOpportunity(score, gateResults, requiredGates) {
  if (!Number.isFinite(score) || score < 0 || score > 100) throw new RangeError('score must be between 0 and 100.');
  if (!Array.isArray(requiredGates) || !requiredGates.length || requiredGates.some(gate => typeof gate !== 'string' || !gate.trim()) || new Set(requiredGates).size !== requiredGates.length) return Object.freeze({ decision: 'HOLD', reason: 'Canonical hard-gate requirements are missing or invalid.' });
  if (!isRecord(gateResults)) return Object.freeze({ decision: 'HOLD', reason: 'Hard-gate evidence is missing.' });
  const supplied = Object.keys(gateResults);
  if (supplied.length !== requiredGates.length || requiredGates.some(gate => !Object.prototype.hasOwnProperty.call(gateResults, gate)) || supplied.some(gate => !requiredGates.includes(gate))) return Object.freeze({ decision: 'HOLD', reason: 'Hard-gate evidence is incomplete or contains unexpected gates.' });
  const states = requiredGates.map(gate => gateResults[gate]);
  if (states.some(state => !['PASS', 'FAIL', 'UNKNOWN'].includes(state))) throw new TypeError('Hard-gate states must be PASS, FAIL or UNKNOWN.');
  if (states.some(state => state !== 'PASS')) return Object.freeze({ decision: 'HOLD', reason: 'At least one hard gate is failed or unverified.' });
  if (score >= 80) return Object.freeze({ decision: 'PROTOTYPE_CANDIDATE', reason: 'Score threshold met and all hard gates passed; separate authorization is still required.' });
  if (score >= 65) return Object.freeze({ decision: 'TIME_BOXED_RESEARCH', reason: 'Research threshold met and all hard gates passed.' });
  if (score >= 45) return Object.freeze({ decision: 'MONITOR', reason: 'Monitor until evidence or strategic fit improves.' });
  return Object.freeze({ decision: 'DEFER', reason: 'Score is below the minimum monitoring threshold.' });
}

function auditModuleAlignment(subprojects, modules) {
  if (!Array.isArray(subprojects) || !Array.isArray(modules)) throw new TypeError('subprojects and modules must be arrays.');
  const moduleIds = new Set(modules.map(module => module && module.module_id).filter(Boolean));
  const missing = [];
  let checked = 0;
  for (const project of subprojects) {
    for (const moduleId of (project && Array.isArray(project.existing_module_alignment) ? project.existing_module_alignment : [])) {
      checked += 1;
      if (!moduleIds.has(moduleId)) missing.push({ subproject_id: project.subproject_id || null, module_id: moduleId });
    }
  }
  return Object.freeze({ valid: missing.length === 0, checked, missing: Object.freeze(missing) });
}

module.exports = { REQUIRED_WEIGHTS, validateBacklog, scoreOpportunity, triageOpportunity, auditModuleAlignment };
