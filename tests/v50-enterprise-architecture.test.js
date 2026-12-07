'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { evaluateControlRequest, evaluateSeparationOfDuties, evaluateReleaseGates, RELEASE_GATES } = require('../architecture/v50/control-plane/policy');
const { createJobProposal } = require('../architecture/v50/control-plane/engine');
const { createApiServer } = require('../architecture/v50/control-plane/server');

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
  for (const route of ['/dashboard','/health','/openapi.json','/v1/architecture','/v1/roles','/v1/scorecard','/v1/kpis','/v1/dashboards','/v1/control/evaluate','/v1/agent-jobs']) {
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

test('separation of duties rejects self-review and self-approval', () => {
  assert.equal(evaluateSeparationOfDuties({
    author: 'a', requester: 'r', reviewer: 'a', approver: 'p'
  }).decision, 'HOLD');
  assert.equal(evaluateSeparationOfDuties({
    author: 'a', requester: 'r', reviewer: 'i', approver: 'a'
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
  assert.equal(first.decision, 'PROPOSAL_CREATED');
  assert.equal(first.job.state, 'PROPOSED');
  assert.equal(first.job.execution_authorized, false);
  assert.equal(first.job.worker_started, false);
  assert.equal(first.job.network_enabled, false);
  assert.equal(second.decision, 'IDEMPOTENT_REPLAY');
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
