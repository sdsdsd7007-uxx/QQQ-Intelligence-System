'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { evaluateControlRequest, evaluateSeparationOfDuties, evaluateReleaseGates, RELEASE_GATES } = require('../architecture/v50/control-plane/policy');
const { createJobProposal } = require('../architecture/v50/control-plane/engine');
const { createApiServer } = require('../architecture/v50/control-plane/server');
const { buildAutopilotPlan, resolveDependencyOrder, STRATEGIC_LAYER, ROADMAP, OPERATIONAL_CATALOGUE } = require('../architecture/v50/control-plane/autopilot-planner');

const root = path.join(__dirname, '../architecture/v50');
const kpis = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/v50-kpi-catalogue.json'), 'utf8'));
const dashboards = JSON.parse(fs.readFileSync(path.join(root, 'dashboards/v50-dashboard-spec.json'), 'utf8'));
const graph = JSON.parse(fs.readFileSync(path.join(root, 'model/graph-model.json'), 'utf8'));
const eventSchema = JSON.parse(fs.readFileSync(path.join(root, 'events/event-envelope.schema.json'), 'utf8'));
const openapi = JSON.parse(fs.readFileSync(path.join(root, 'openapi/v50-control-plane.openapi.json'), 'utf8'));
const roles = JSON.parse(fs.readFileSync(path.join(root, 'control-plane/agent-constitution.json'), 'utf8'));
const stateMachine = JSON.parse(fs.readFileSync(path.join(root, 'control-plane/job-state-machine.json'), 'utf8'));
const scorecard = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/operating-fitness-scorecard.json'), 'utf8'));
const kpiSchema = JSON.parse(fs.readFileSync(path.join(root, 'schemas/v50-kpi-catalogue.schema.json'), 'utf8'));
const sqlModel = fs.readFileSync(path.join(root, 'model/enterprise-v50.sql'), 'utf8');
const speakerNotes = fs.readFileSync(path.join(root, 'autopilots/strategic-autopilot-speaker-notes.md'), 'utf8');
const tenant = '123e4567-e89b-12d3-a456-426614174000';
const correlation = '123e4567-e89b-12d3-a456-426614174001';

function request(overrides = {}) {
  return {
    action: 'recommend',
    capability: 'analysis',
    actor: 'test-analyst',
    role_id: 'analysis',
    requested_autonomy: 'A1',
    environment: 'local_offline',
    network: false,
    tenant_id: tenant,
    correlation_id: correlation,
    ...overrides
  };
}


function validAutopilotContexts(strategicAutopilotId) {
  const strategic = STRATEGIC_LAYER.autopilots.find((item) => item.autopilot_id === strategicAutopilotId);
  const ordered = resolveDependencyOrder(strategic.maps_to);
  const result = {};
  for (const unit of ordered) {
    const context = {};
    for (const key of unit.required_inputs) {
      if (key === 'evidence_refs' || key.endsWith('_refs') || key === 'kpi_ids') context[key] = ['REF-' + key.toUpperCase()];
      else if (key === 'as_of') context[key] = '2026-12-07T00:00:00.000Z';
      else if (key === 'scenario_inputs') context[key] = { scenario: 'baseline' };
      else context[key] = key.toUpperCase() + '-VALUE';
    }
    result[unit.autopilot_id] = context;
  }
  return result;
}

test('strategic autopilot layer has ten named profiles with presenter notes and reuse mapping', () => {
  assert.equal(STRATEGIC_LAYER.autopilots.length, 10);
  const operationalIds = new Set(OPERATIONAL_CATALOGUE.autopilots.map((item) => item.autopilot_id));
  for (const item of STRATEGIC_LAYER.autopilots) {
    assert.ok(item.maps_to.length > 0, item.autopilot_id);
    for (const operationalId of item.maps_to) assert.ok(operationalIds.has(operationalId), operationalId);
    assert.ok(item.speaker_notes.length > 120, item.autopilot_id);
    assert.ok(item.stop_conditions.length > 0, item.autopilot_id);
    assert.equal(item.dashboard_state, 'UNASSESSED');
    assert.ok(speakerNotes.includes(item.name));
  }
});

test('strategic autopilot metrics remain proposals and avoid universal composite truth/wisdom scores', () => {
  const truth = STRATEGIC_LAYER.autopilots.find((item) => item.autopilot_id === 'STRAT_AP01_TRUTH');
  const knowledge = STRATEGIC_LAYER.autopilots.find((item) => item.autopilot_id === 'STRAT_AP02_KNOWLEDGE');
  assert.ok(truth.proposed_metrics.some((metric) => metric.name.startsWith('Truth Index')));
  assert.ok(truth.proposed_metrics.some((metric) => metric.name.startsWith('Source Trust Score')));
  assert.ok(knowledge.proposed_metrics.some((metric) => metric.name === 'Knowledge freshness'));
  assert.ok(STRATEGIC_LAYER.autopilots.every((item) => item.metric_state === 'PROPOSED_NOT_REGISTERED'));
  assert.equal(STRATEGIC_LAYER.autopilot_fitness_model.method, 'HARD_GATES_THEN_DIMENSION_VECTOR');
  assert.ok(STRATEGIC_LAYER.autopilot_fitness_model.rule.includes('Do not multiply'));
});

test('autopilot maturity roadmap is gated, dated by acceptance not calendar and unassessed', () => {
  assert.equal(ROADMAP.maturity_levels.length, 6);
  assert.deepEqual(ROADMAP.maturity_levels.map((item) => item.level), ['M0','M1','M2','M3','M4','M5']);
  assert.equal(ROADMAP.scheduling, 'NO_DATES_COMMITTED');
  assert.equal(ROADMAP.individual_sequences.length, 10);
  assert.ok(ROADMAP.promotion_rule.includes('unknown evidence means HOLD'));
});

test('autopilot planner expands dependencies, checks role policy and creates proposals only', () => {
  const plans = new Map();
  const id = 'STRAT_AP01_TRUTH';
  const contexts = validAutopilotContexts(id);
  const input = {
    strategic_autopilot_id: id,
    actor: 'test-requester',
    tenant_id: tenant,
    correlation_id: correlation,
    network: false,
    context_by_autopilot: contexts,
    idempotency_key: 'truth-plan-test-001'
  };
  const first = buildAutopilotPlan(input, plans, new Date('2026-12-07T01:00:00Z'));
  const replay = buildAutopilotPlan(input, plans, new Date('2026-12-07T01:01:00Z'));
  assert.equal(first.decision, 'PROPOSED_NOT_EXECUTED');
  assert.ok(first.plan.task_count >= 4);
  assert.equal(first.plan.held_task_count, 0);
  assert.ok(first.plan.tasks.every((item) => item.execution_authorized === false && item.worker_started === false && item.network_enabled === false));
  assert.equal(replay.decision, 'IDEMPOTENT_REPLAY');
  assert.equal(first.plan.evidence_status, 'NOT_VERIFIED');
  assert.ok(first.plan.tasks.every((task) => task.preflight_status === 'SCHEMA_AND_ROLE_POLICY_ONLY'));
  const changed = buildAutopilotPlan({...input, context_by_autopilot: {...contexts, AP01_EVIDENCE_SENTINEL: {...contexts.AP01_EVIDENCE_SENTINEL, scope_ref: 'changed-scope'}}}, plans, new Date('2026-12-07T01:02:00Z'));
  assert.equal(changed.decision, 'HOLD');
  assert.ok(changed.reason.includes('different plan payload'));
  assert.equal(plans.size, 1);
});

test('all ten strategic copilots resolve to valid proposal-only dependency plans', () => {
  for (const strategic of STRATEGIC_LAYER.autopilots) {
    const result = buildAutopilotPlan({
      strategic_autopilot_id: strategic.autopilot_id,
      actor: 'test-requester', tenant_id: tenant, correlation_id: correlation, network: false,
      context_by_autopilot: validAutopilotContexts(strategic.autopilot_id),
      idempotency_key: 'all-' + strategic.autopilot_id
    }, new Map(), new Date('2026-12-07T01:00:00Z'));
    assert.equal(result.decision, 'PROPOSED_NOT_EXECUTED', strategic.autopilot_id + ': ' + JSON.stringify(result));
    assert.equal(result.plan.execution_authorized, false);
    assert.ok(result.plan.tasks.every((task) => task.state === 'READY_TO_PROPOSE'));
  }
});

test('autopilot planner holds when a dependency context is missing and rejects extra contexts', () => {
  const plans = new Map();
  const input = {
    strategic_autopilot_id: 'STRAT_AP01_TRUTH',
    actor: 'test-requester',
    tenant_id: tenant,
    correlation_id: correlation,
    network: false,
    context_by_autopilot: {},
    idempotency_key: 'truth-plan-missing-001'
  };
  const held = buildAutopilotPlan(input, plans, new Date('2026-12-07T01:00:00Z'));
  assert.equal(held.decision, 'HOLD');
  assert.ok(held.plan.held_task_count > 0);
  assert.equal(held.plan.execution_authorized, false);
  const extra = buildAutopilotPlan({...input, context_by_autopilot:{UNKNOWN_UNIT:{evidence_refs:['x']}, AP01_EVIDENCE_SENTINEL:{}}},new Map());
  assert.equal(extra.decision,'HOLD');
  assert.ok(extra.unexpected_contexts.includes('UNKNOWN_UNIT'));
});

test('dependency resolver detects cycles and unknown dependency nodes', () => {
  const cyclic = {autopilots:[
    {autopilot_id:'A',dependencies:['B']},
    {autopilot_id:'B',dependencies:['A']}
  ]};
  assert.throws(() => resolveDependencyOrder(['A'],cyclic),/cycle/i);
  const unknown = {autopilots:[{autopilot_id:'A',dependencies:['MISSING']}]};
  assert.throws(() => resolveDependencyOrder(['A'],unknown),/Unknown/i);
});

test('V50 KPI catalogue is complete, unique, proposed and has no invented targets', () => {
  assert.equal(kpis.status, 'DESIGN_ONLY');
  assert.equal(kpis.definition_source_schema, 'architecture/v50/schemas/v50-kpi-catalogue.schema.json');
  assert.equal(kpiSchema.$id, 'urn:qqq:v50:kpi-catalogue:1.0.0');
  assert.equal(kpis.definitions.length, 20);
  const ids = kpis.definitions.map((item) => item.kpi_id);
  assert.equal(new Set(ids).size, ids.length);
  for (const item of kpis.definitions) {
    assert.equal(item.status, 'PROPOSED');
    assert.equal(item.owner, 'UNASSIGNED');
    assert.equal(item.independent_reviewer, 'REQUIRED');
    assert.equal(item.production_enabled, false);
    assert.equal(item.missing_value_policy, 'UNKNOWN_NOT_ZERO');
    assert.equal(item.baseline.value, null);
    assert.equal(item.target.state, 'UNSET');
  }
});

test('dashboard panels reference only defined KPI IDs and contain no live data', () => {
  const ids = new Set(kpis.definitions.map((item) => item.kpi_id));
  assert.equal(dashboards.status, 'SPECIFICATION_ONLY');
  assert.ok(dashboards.dashboards.length >= 6);
  for (const dashboard of dashboards.dashboards) {
    for (const panel of dashboard.panels) {
      for (const id of panel.kpi_ids) assert.ok(ids.has(id), id);
    }
  }
  assert.equal(dashboards.production_enabled, false);
});

test('graph model preserves one relational source of truth and tenant-bound edges', () => {
  assert.equal(graph.authoritative_store, 'PostgreSQL qqq_v50.enterprise_node and qqq_v50.enterprise_edge');
  assert.equal(graph.tenancy_rule.includes('Cross-tenant edges are invalid'), true);
  assert.equal(graph.logical_views.length, 6);
  assert.equal(graph.production_enabled, false);
});

test('event schema is parseable, versioned and carries actor, scope and provenance', () => {
  assert.equal(eventSchema.$schema.includes('2020-12'), true);
  for (const field of ['event_id','event_type','tenant_id','subject','occurred_at','actor','correlation_id','evidence_refs','payload']) {
    assert.ok(eventSchema.required.includes(field), field);
  }
});

test('OpenAPI declares local-only API endpoints without an execution or deployment route', () => {
  assert.equal(openapi.openapi, '3.1.0');
  assert.ok(openapi.components.schemas.AutopilotPlanRequest);
  assert.ok(openapi.components.schemas.AutopilotPlanResponse);
  for (const route of ['/dashboard','/autopilots','/health','/openapi.json','/v1/architecture','/v1/roles','/v1/scorecard','/v1/kpis','/v1/dashboards','/v1/autopilots','/v1/autopilot-maturity','/v1/autopilot-speaker-notes','/v1/autopilot-plans','/v1/autopilots/plan','/v1/control/evaluate','/v1/agent-jobs']) {
    assert.ok(openapi.paths[route], route);
  }
  const allRoutes = Object.keys(openapi.paths).join(' ');
  assert.equal(/deploy|execute|merge|sync/i.test(allRoutes), false);
});

test('policy allows recommendation-only analysis within the local offline boundary', () => {
  const result = evaluateControlRequest(request());
  assert.equal(result.allowed, true);
  assert.equal(result.execution_authorized, false);
  assert.equal(result.decision, 'RECOMMENDATION_ONLY');
});

test('policy denies network, unknown fields, high autonomy and consequential actions', () => {
  assert.equal(evaluateControlRequest(request({ network: true })).decision, 'HOLD');
  assert.equal(evaluateControlRequest(request({ unexpected: 'value' })).decision, 'HOLD');
  assert.equal(evaluateControlRequest(request({ requested_autonomy: 'A4' })).decision, 'HOLD');
  assert.equal(evaluateControlRequest(request({ requested_autonomy: 'toString' })).decision, 'HOLD');
  assert.equal(evaluateControlRequest(request({ capability: 'scenario_simulation', action: 'simulate', role_id: 'research', requested_autonomy: 'A3', environment: 'isolated_sandbox' })).decision, 'HOLD');
  assert.equal(evaluateControlRequest(request({ action: 'execute' })).decision, 'HOLD');
  assert.equal(evaluateControlRequest(request({ action: 'simulate', capability: 'scenario_simulation', requested_autonomy: 'A3', environment: 'local_offline' })).decision, 'HOLD');
});

test('policy permits only a bounded isolated simulation proposal', () => {
  const result = evaluateControlRequest(request({
    action: 'simulate',
    capability: 'scenario_simulation',
    role_id: 'planning',
    requested_autonomy: 'A3',
    environment: 'isolated_sandbox'
  }));
  assert.equal(result.allowed, true);
  assert.equal(result.execution_authorized, false);
  assert.equal(result.constraints.side_effects, false);
});

test('operating fitness scorecard is hard-gate-first and references defined KPIs', () => {
  const ids = new Set(kpis.definitions.map((item) => item.kpi_id));
  assert.equal(scorecard.hard_gate_semantics.gates.length, 11);
  assert.equal(scorecard.dimensions.length, 14);
  assert.equal(scorecard.production_enabled, false);
  assert.equal(scorecard.optional_weighted_analysis.enabled_by_default, false);
  for (const dimension of scorecard.dimensions) {
    for (const id of dimension.kpi_ids) assert.ok(ids.has(id), id);
  }
});

test('agent constitution gives no agent approval, execution or policy-publishing authority', () => {
  assert.equal(roles.roles.length, 7);
  for (const role of roles.roles) {
    assert.equal(role.may_approve, false, role.role_id);
    assert.equal(role.may_execute, false, role.role_id);
    assert.equal(role.may_change_policy, false, role.role_id);
    assert.equal(role.network, false, role.role_id);
  }
  assert.ok(roles.forbidden_agent_authorities.includes('self_approval'));
  assert.equal(stateMachine.production_enabled, false);
  assert.ok(stateMachine.excluded_states.includes('RUNNING'));
});

test('separation of duties requires four distinct normalized identities', () => {
  assert.equal(evaluateSeparationOfDuties({
    author: 'a', requester: 'r', reviewer: 'a', approver: 'p'
  }).decision, 'HOLD');
  assert.equal(evaluateSeparationOfDuties({
    author: 'a', requester: 'r', reviewer: 'i', approver: 'a'
  }).decision, 'HOLD');
  assert.equal(evaluateSeparationOfDuties({
    author: 'a', requester: 'a', reviewer: 'i', approver: 'p'
  }).decision, 'HOLD');
  assert.equal(evaluateSeparationOfDuties({
    author: 'a', requester: 'r', reviewer: 'r', approver: 'p'
  }).decision, 'HOLD');
  assert.equal(evaluateSeparationOfDuties({
    author: 'Alice', requester: 'requester', reviewer: ' alice ', approver: 'approver'
  }).decision, 'HOLD');
  assert.equal(evaluateSeparationOfDuties({
    author: 'a', requester: 'r', reviewer: 'i', approver: 'p'
  }).decision, 'SEPARATION_OF_DUTIES_CHECK_PASSED');
});

test('release gate evaluation holds when any mandatory evidence is missing', () => {
  assert.equal(evaluateReleaseGates({}).decision, 'HOLD');
  const allTrue = Object.fromEntries(RELEASE_GATES.map((key) => [key, true]));
  assert.equal(evaluateReleaseGates(allTrue).decision, 'ALL_GATES_EVIDENCED');
  allTrue.rollback_verified = false;
  assert.equal(evaluateReleaseGates(allTrue).decision, 'HOLD');
});

test('agent jobs create proposals only and enforce idempotency', () => {
  const jobs = new Map();
  const input = {
    capability: 'analysis',
    purpose: 'Review supplied evidence and draft options',
    actor: 'analyst-1',
    role_id: 'analysis',
    tenant_id: tenant,
    correlation_id: correlation,
    requested_autonomy: 'A1',
    environment: 'local_offline',
    network: false,
    input_refs: ['EV-REF-1'],
    idempotency_key: 'test-job-001'
  };
  const first = createJobProposal(input, jobs, new Date('2026-12-07T00:00:00Z'));
  const second = createJobProposal(input, jobs, new Date('2026-12-07T00:00:01Z'));
  const changedPayload = createJobProposal({
    ...input,
    purpose: 'A different request with the same key'
  }, jobs, new Date('2026-12-07T00:00:02Z'));
  assert.equal(first.decision, 'PROPOSAL_CREATED');
  assert.equal(first.job.state, 'PROPOSED');
  assert.equal(first.job.execution_authorized, false);
  assert.equal(first.job.worker_started, false);
  assert.equal(first.job.network_enabled, false);
  assert.equal(second.decision, 'IDEMPOTENT_REPLAY');
  assert.equal(changedPayload.decision, 'HOLD');
  assert.match(changedPayload.error, /different request payload/i);
  assert.equal(jobs.size, 1);
});

test('loopback API serves reference contracts and policy evaluation', async () => {
  const server = createApiServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const dashboardPage = await fetch(base + '/dashboard');
    assert.equal(dashboardPage.status, 200);
    assert.equal((await dashboardPage.text()).includes('Enterprise Intelligence Workbench'), true);

    const autopilotDashboard = await fetch(base + '/autopilots');
    assert.equal(autopilotDashboard.status, 200);
    const autopilotDashboardText = await autopilotDashboard.text();
    assert.equal(autopilotDashboardText.includes('Executive Autopilot Dashboard'), true);

    const autopilotsResponse = await fetch(base + '/v1/autopilots');
    assert.equal(autopilotsResponse.status, 200);
    assert.equal((await autopilotsResponse.json()).strategic_autopilots.length, 10);

    const maturityResponse = await fetch(base + '/v1/autopilot-maturity');
    assert.equal(maturityResponse.status, 200);
    const maturityPayload = await maturityResponse.json();
    assert.equal(maturityPayload.assessments.length, 10);
    assert.equal(maturityPayload.assessments.every((item) =>
      item.current_level === 'UNASSESSED' &&
      item.target_level === 'M1' &&
      item.evidence_status === 'UNKNOWN' &&
      item.owner === 'UNASSIGNED' &&
      item.independent_reviewer === 'REQUIRED' &&
      item.last_assessed_at === null &&
      item.blockers.length > 0 &&
      item.next_acceptance_criteria.length === 1 &&
      item.decision === 'HOLD'
    ), true);
    assert.equal(maturityPayload.roadmap.individual_sequences.length, 10);
    assert.equal(autopilotDashboardText.includes('Individual autopilot maturity paths'), true);
    assert.equal(autopilotDashboardText.includes('Maturity assessment'), true);

    const speakerResponse = await fetch(base + '/v1/autopilot-speaker-notes');
    assert.equal(speakerResponse.status, 200);
    assert.equal((await speakerResponse.json()).strategic_autopilot_count, 10);

    const planResponse = await fetch(base + '/v1/autopilots/plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        strategic_autopilot_id: 'STRAT_AP01_TRUTH',
        actor: 'api-test-requester',
        tenant_id: tenant,
        correlation_id: correlation,
        network: false,
        context_by_autopilot: validAutopilotContexts('STRAT_AP01_TRUTH'),
        idempotency_key: 'api-truth-plan-test'
      })
    });
    assert.equal(planResponse.status, 202);
    const planPayload = await planResponse.json();
    assert.equal(planPayload.plan.execution_authorized, false);
    assert.equal(planPayload.plan.workers_started, false);
    const planListResponse = await fetch(base + '/v1/autopilot-plans');
    assert.equal((await planListResponse.json()).items.length, 1);

    const health = await fetch(base + '/health');
    assert.equal(health.status, 200);
    assert.equal((await health.json()).production_enabled, false);

    const openapiResponse = await fetch(base + '/openapi.json');
    assert.equal(openapiResponse.status, 200);
    assert.equal((await openapiResponse.json()).openapi, '3.1.0');

    const scorecardResponse = await fetch(base + '/v1/scorecard');
    assert.equal(scorecardResponse.status, 200);
    assert.equal((await scorecardResponse.json()).dimensions.length, 14);

    const rolesResponse = await fetch(base + '/v1/roles');
    assert.equal(rolesResponse.status, 200);
    assert.equal((await rolesResponse.json()).roles.length, 7);

    const kpiResponse = await fetch(base + '/v1/kpis');
    assert.equal(kpiResponse.status, 200);
    assert.equal((await kpiResponse.json()).definitions.length, 20);

    const response = await fetch(base + '/v1/control/evaluate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request())
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).execution_authorized, false);

    const jobResponse = await fetch(base + '/v1/agent-jobs', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        capability: 'analysis', purpose: 'Review supplied evidence and draft options', actor: 'local-reviewer', role_id: 'analysis',
        tenant_id: tenant, correlation_id: correlation, requested_autonomy: 'A1', environment: 'local_offline',
        network: false, input_refs: ['EV-LOCAL-1'], idempotency_key: 'integration-test-proposal'
      })
    });
    assert.equal(jobResponse.status, 202);
    const proposal = await jobResponse.json();
    assert.equal(proposal.job.worker_started, false);
    assert.equal(proposal.job.execution_authorized, false);

    const denied = await fetch(base + '/v1/control/evaluate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request({ action: 'deploy' }))
    });
    assert.equal(denied.status, 403);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('SQL reference model is tenant-scoped and fail-closed by default', () => {
  assert.equal(sqlModel.split('\n').filter((line) => line.startsWith('CREATE TABLE qqq_v50.')).length, 11);
  assert.equal((sqlModel.match(/ENABLE ROW LEVEL SECURITY/g) || []).length, 11);
  assert.equal((sqlModel.match(/FORCE ROW LEVEL SECURITY/g) || []).length, 11);
  assert.equal(/CREATE POLICY/i.test(sqlModel), false);
  assert.equal(/GRANT .* TO (PUBLIC|anon|authenticated)/i.test(sqlModel), false);
  assert.equal(sqlModel.includes("canonical_domain IN ('Q','Z','QZ','QQQ','SIN')"), true);
  assert.equal(sqlModel.includes('integration_ref text'), true);
});

test('V50 KPI schema defines required non-production proposal fields', () => {
  const required = kpiSchema.$defs.kpi.required;
  for (const field of ['kpi_id','version','theory_version','formula_id','baseline','target','source_ids','owner','independent_reviewer','status','production_enabled']) {
    assert.ok(required.includes(field), field);
  }
  for (const item of kpis.definitions) {
    assert.ok(new RegExp(kpiSchema.$defs.kpi.properties.kpi_id.pattern).test(item.kpi_id));
    assert.ok(new RegExp(kpiSchema.$defs.kpi.properties.version.pattern).test(item.version));
    assert.equal(item.formula_status, 'SPECIFICATION_ONLY');
  }
});
