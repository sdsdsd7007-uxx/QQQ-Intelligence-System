function destinationSchemaSafeOperation(s) {
  return s.properties.network.properties.external_destinations.items.properties.operation_semantics.const;
}

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const policy = JSON.parse(fs.readFileSync(path.join(root, 'policies/external-egress-baseline.json'), 'utf8'));
const schema = JSON.parse(fs.readFileSync(path.join(root, 'schemas/external-connection-policy.schema.json'), 'utf8'));
const design = fs.readFileSync(path.join(root, 'docs/isolated-external-connectivity.md'), 'utf8');

test('external connectivity policy is explicitly proposed, not represented as deployed', () => {
  assert.equal(policy.status, 'PROPOSED_NOT_ENFORCED');
  assert.equal(policy.decision.production_authorization, false);
  assert.equal(policy.operations.production_deployment, 'HOLD');
  assert.equal(schema.properties.status.const, 'PROPOSED_NOT_ENFORCED');
});

test('all network paths fail closed and direct external egress is prohibited', () => {
  assert.equal(policy.decision.default, 'DENY');
  assert.equal(policy.decision.unknown_destination, 'DENY');
  assert.equal(policy.decision.policy_engine_unavailable, 'DENY');
  assert.equal(policy.network.inbound_default, 'DENY');
  assert.equal(policy.network.egress_default, 'DENY');
  assert.equal(policy.network.direct_external_egress, false);
  assert.equal(policy.network.connector_listeners, false);
  assert.deepEqual(policy.network.external_destinations, []);
  assert.equal(policy.network.external_dns_from_connector_cells, false);
});

test('all connector traffic must traverse the central policy-enforced gateway', () => {
  assert.deepEqual(policy.network.required_egress_path, [
    'isolated_connector_vm',
    'policy_enforcement_point',
    'central_egress_gateway',
    'approved_external_endpoint'
  ]);
  assert.equal(policy.virtualization.required, true);
  assert.equal(policy.virtualization.isolation_unit, 'dedicated_vm_or_microvm_per_connector');
  assert.equal(policy.virtualization.container_only_isolation_accepted, false);
  assert.equal(policy.virtualization.east_west_connector_traffic, 'DENY');
});

test('external communications are read-only and state-changing methods are disabled', () => {
  assert.equal(policy.external_operations.default_mode, 'READ_ONLY');
  assert.deepEqual(policy.external_operations.allowed_http_methods, ['GET', 'HEAD']);
  assert.equal(policy.external_operations.state_changing_operations, false);
  assert.equal(policy.external_operations.allow_post_put_patch_delete_connect_trace, false);
  assert.equal(policy.external_operations.non_mutating_post_exceptions, 'NONE');
});

test('identity, data protection, audit and emergency controls are mandatory', () => {
  assert.equal(policy.identity_and_secrets.workload_identity_required, true);
  assert.equal(policy.identity_and_secrets.mutual_tls_between_internal_services, true);
  assert.equal(policy.identity_and_secrets.short_lived_scoped_credentials, true);
  assert.equal(policy.identity_and_secrets.credentials_in_source_control, false);
  assert.equal(policy.data_protection.external_payloads_are_untrusted, true);
  assert.equal(policy.data_protection.redaction_and_dlp_before_egress, true);
  assert.equal(policy.audit_and_monitoring.log_every_connection_decision, true);
  assert.equal(policy.audit_and_monitoring.append_only_remote_audit_sink, true);
  assert.equal(policy.operations.global_egress_kill_switch, true);
  assert.equal(policy.operations.per_connector_disable_switch, true);
});

test('policy documentation distinguishes design from deployed isolation', () => {
  assert.match(design, /PROPOSED \/ NOT ENFORCED/);
  assert.match(design, /not evidence that a virtual network/i);
  assert.match(design, /No destination is approved by this baseline alone/i);
  assert.match(design, /independent security review/i);
  assert.match(design, /production remains HOLD/i);
});

test('scope preserves the existing SIN relationship without asserting live integration', () => {
  assert.ok(policy.scope.systems.includes('SIN'));
  assert.match(design, /existing SIN↔QQQ relationship is preserved/i);
  assert.match(design, /does not create a duplicate SIN integration/i);
});

test('destination onboarding requires a scoped, time-limited and separately reviewed record', () => {
  const destinationSchema = schema.properties.network.properties.external_destinations;
  const itemSchema = destinationSchema.items;
  const destination = itemSchema.properties;
  assert.equal(destinationSchema.maxItems, 100);
  for (const field of [
    'destination_id', 'origin', 'path_prefixes', 'owner', 'requested_by',
    'approved_by', 'approval_reference', 'approved_at', 'expires_at',
    'systems', 'allowed_methods', 'allowed_data_classes',
    'credential_profile_id', 'purpose', 'api_contract_reference', 'semantics_review_reference', 'operation_semantics', 'idempotent', 'allowed_query_parameters', 'max_response_bytes', 'max_concurrency', 'rate_limit_per_minute', 'redirect_policy'
  ]) {
    assert.ok(itemSchema.required.includes(field), `Missing destination approval field: ${field}`);
  }
  assert.deepEqual(destination.allowed_methods.const, ['GET', 'HEAD']);
  assert.deepEqual(destination.allowed_data_classes.const, ['PUBLIC']);
  assert.match(destination.origin.pattern, /\^https:\/\//);
  assert.deepEqual(policy.network.external_destinations, []);
});

test('parallel runtime review rejects unsafe concurrency and cryptographic shortcuts', () => {
  const review = fs.readFileSync(path.join(root, 'docs/parallel-runtime-security-review.md'), 'utf8');
  assert.match(review, /thread-pool starvation\/deadlock/i);
  assert.match(review, /not a Double Ratchet protocol/i);
  assert.match(review, /not a Merkle tree/i);
  assert.match(review, /read-only Unix socket/i);
  assert.match(review, /PRODUCTION HOLD/i);
});

test('HTTP method allowlisting is not treated as proof of side-effect-free semantics', () => {
  assert.equal(destinationSchemaSafeOperation(schema), 'VERIFIED_READ_ONLY_AND_SIDE_EFFECT_FREE');
});

test('self-learning remains evidence-led, isolated and unable to self-authorize', () => {
  const learning = fs.readFileSync(path.join(root, 'docs/bounded-self-intelligence-and-learning.md'), 'utf8');
  assert.match(learning, /Default ceiling is A3/);
  assert.match(learning, /A system cannot promote itself/);
  assert.match(learning, /no direct network route/);
  assert.match(learning, /may not automatically:[\s\S]*merge its own changes, approve its own pull requests or deploy itself/);
  assert.match(learning, /INSUFFICIENT_EVIDENCE \/ HOLD/);
  assert.match(learning, /PRODUCTION HOLD/);
});

test('meta-learning requires calibrated evidence, independent review and bounded promotion', () => {
  const learning = fs.readFileSync(path.join(root, 'docs/bounded-self-intelligence-and-learning.md'), 'utf8');
  assert.match(learning, /learning how to learn/);
  assert.match(learning, /OUT_OF_DISTRIBUTION/);
  assert.match(learning, /expected value of information/);
  assert.match(learning, /Do not count multiple calls to the same model/);
  assert.match(learning, /freeze promotion/);
  assert.match(learning, /No self-approval\. No self-deployment\. No permission expansion/);
});

test('autonomous intelligence security model enforces deny-by-default and bounded learning', () => {
  const model = fs.readFileSync(path.join(root, 'docs/autonomous-self-intelligence-security-operating-model.md'), 'utf8');
  assert.match(model, /Default autonomy ceiling: A3/);
  assert.match(model, /Outbound policy: DENY ALL/);
  assert.match(model, /No fail-open behavior/);
  assert.match(model, /cannot:[\s\S]*create or widen allowlists/);
  assert.match(model, /cross-tenant exposure and audit gaps \(target: zero\)/);
  assert.match(model, /PRODUCTION HOLD/);
});

test('modular capability catalogue remains design-only and non-networked', () => {
  const catalogue = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-module-catalogue.json'), 'utf8'));
  const schema = JSON.parse(fs.readFileSync(path.join(root, 'schemas/module-manifest.schema.json'), 'utf8'));
  const architecture = fs.readFileSync(path.join(root, 'docs/modular-intelligence-architecture.md'), 'utf8');
  assert.equal(catalogue.status, 'DESIGN_ONLY');
  assert.deepEqual(catalogue.canonical_systems, ['Q', 'Z', 'QZ', 'QQQ', 'SIN']);
  assert.ok(catalogue.modules.length >= 20);
  assert.equal(new Set(catalogue.modules.map(m => m.module_id)).size, catalogue.modules.length);
  assert.ok(catalogue.modules.every(m => m.lifecycle_state === 'DESIGN_ONLY' && m.production_enabled === false && m.network_requirement === 'NONE' && m.autonomy_ceiling === 'A3'));
  assert.equal(schema.properties.status.const, 'DESIGN_ONLY');
  assert.match(architecture, /Policy and authorization are enforced outside the model/);
  assert.match(architecture, /No module accesses another module's private database tables/);
  assert.match(architecture, /PRODUCTION HOLD/);
});

test('mathematical sustainability and proactive pilot catalogue is bounded and design-only', () => {
  const pilots = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-proactive-pilot-catalogue.json'), 'utf8'));
  const proposalSchema = JSON.parse(fs.readFileSync(path.join(root, 'schemas/proactive-pilot-proposal.schema.json'), 'utf8'));
  const framework = fs.readFileSync(path.join(root, 'docs/mathematical-sustainability-proactive-pilot-framework.md'), 'utf8');
  assert.equal(pilots.status, 'DESIGN_ONLY');
  assert.equal(pilots.autonomy_ceiling, 'A3');
  assert.equal(pilots.network_default, 'DENY_ALL');
  assert.equal(pilots.production_enabled, false);
  assert.ok(pilots.pilot_templates.length >= 8);
  assert.ok(pilots.pilot_templates.every(p => p.status === 'TEMPLATE_ONLY' && p.external_communications === false && p.production_enabled === false));
  assert.equal(pilots.child_subproject_policy.activation_requires_human_approval, true);
  assert.equal(pilots.child_subproject_policy.unbounded_recursive_generation, false);
  assert.equal(pilots.child_subproject_policy.max_generation_depth, 3);
  assert.equal(proposalSchema.properties.status.const, 'DRAFT_PROPOSED');
  assert.ok(proposalSchema.required.includes('sustainability_safeguards'));
  assert.ok(proposalSchema.required.includes('units'));
  assert.match(framework, /Never add or compare incompatible dimensions/);
  assert.match(framework, /missing data is not zero impact/);
  assert.match(framework, /PRODUCTION HOLD/);
});

test('strategic conceptual tactical intelligence planes preserve traceability and hard gates', () => {
  const framework = fs.readFileSync(path.join(root, 'docs/mathematical-sustainability-proactive-pilot-framework.md'), 'utf8');
  for (const term of ['Strategic Intelligence Unit (SIU)', 'Conceptual Intelligence Unit (CIU)', 'Tactical Intelligence Unit (TIU)', 'Evidence-adjusted strategic alignment', 'Traceability coverage', 'Delivery readiness', 'Wisdom decision record', 'HOLD_FOR_EVIDENCE', 'Strategic Outcome → Conceptual Capability → Tactical Work Package']) {
    assert.ok(framework.includes(term), 'missing framework control: ' + term);
  }
  assert.match(framework, /cannot waive legal, safety, rights, budget or ecological hard gates/);
  assert.match(framework, /A tactical task without an accepted conceptual contract is not executable/);
  assert.match(framework, /Wisdom is not a scalar/);
});


test('KPI dictionary and formula registry are typed, versioned and not self-approved', () => {
  const kpiSchema = JSON.parse(fs.readFileSync(path.join(root, 'schemas/kpi-definition.schema.json'), 'utf8'));
  const formulaSchema = JSON.parse(fs.readFileSync(path.join(root, 'schemas/formula-definition.schema.json'), 'utf8'));
  const kpis = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-kpi-dictionary.json'), 'utf8'));
  const formulas = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-formula-registry.json'), 'utf8'));
  assert.equal(kpis.status, 'DESIGN_ONLY');
  assert.equal(kpis.production_enabled, false);
  assert.equal(formulas.status, 'DESIGN_ONLY');
  assert.equal(formulas.production_enabled, false);
  assert.equal(kpiSchema.properties.status.enum.includes('APPROVED'), true);
  assert.equal(formulaSchema.properties.status.enum.includes('APPROVED'), true);
  assert.ok(kpis.definitions.length >= 2);
  assert.ok(formulas.formulas.length >= 3);
  assert.equal(new Set(kpis.definitions.map(x => x.kpi_id)).size, kpis.definitions.length);
  assert.equal(new Set(formulas.formulas.map(x => x.formula_id)).size, formulas.formulas.length);
  assert.ok(kpis.definitions.every(x => x.status === 'PROPOSED' && x.approval.decision === 'NOT_APPROVED'));
  assert.ok(formulas.formulas.every(x => x.status === 'PROPOSED' && x.approval.decision === 'NOT_APPROVED'));
  assert.ok(kpis.definitions.every(x => x.owner === 'UNASSIGNED' && x.reviewer === 'INDEPENDENT_REVIEW_REQUIRED'));
  assert.ok(formulas.formulas.every(x => x.owner === 'UNASSIGNED' && x.reviewer === 'INDEPENDENT_REVIEW_REQUIRED'));
  assert.ok(formulas.formulas.every(x => x.variables.every(v => v.unit && v.dimension)));
  assert.ok(formulas.formulas.every(x => x.test_vectors.length >= 2));
  assert.ok(formulas.formulas.every(x => x.null_unknown_policy === 'PROPAGATE_UNKNOWN'));
  assert.ok(kpis.definitions.every(x => x.missing_data_policy === 'UNKNOWN_NOT_ZERO'));
  assert.ok(kpis.definitions.every(x => x.geography === 'UG'));
  assert.ok(kpiSchema.required.includes('numerator') && kpiSchema.required.includes('denominator'));
  assert.ok(formulaSchema.required.includes('domain_constraints') && formulaSchema.required.includes('test_vectors'));
});

test('formula and KPI governance prohibits silent semantic changes and score-based gate bypass', () => {
  const kpis = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-kpi-dictionary.json'), 'utf8'));
  const formulas = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-formula-registry.json'), 'utf8'));
  assert.ok(kpis.governance_rules.some(x => /cannot be silently edited/i.test(x)));
  assert.ok(kpis.governance_rules.some(x => /unknown, null, suppressed/i.test(x)));
  assert.ok(formulas.rules.some(x => /incompatible dimensions reject/i.test(x)));
  assert.ok(formulas.rules.some(x => /No divide-by-zero/i.test(x)));
  assert.ok(formulas.rules.some(x => /independent reviewer/i.test(x)));
});

test('governed cognitive orchestration is systematic, bounded and evidence-led', () => {
  const cognitive = fs.readFileSync(path.join(root, 'docs/governed-cognitive-orchestration.md'), 'utf8');
  for (const term of ['SENSE', 'GROUND', 'ASSESS', 'MODEL', 'PLAN', 'CHALLENGE', 'DECIDE', 'AUTHORIZE', 'EXECUTE', 'OBSERVE', 'LEARN', 'REVALIDATE']) {
    assert.ok(cognitive.includes(term), 'missing cognitive stage: ' + term);
  }
  assert.match(cognitive, /Default autonomy ceiling: A3/);
  assert.match(cognitive, /Unknown is not zero/);
  assert.match(cognitive, /A retry creates a linked attempt/);
  assert.match(cognitive, /cannot approve its own output/);
  assert.match(cognitive, /Never self-authorized/i);
  assert.match(cognitive, /PRODUCTION HOLD/);
});
