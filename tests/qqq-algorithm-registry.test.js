const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '../catalogues/qqq-algorithm-registry.json'), 'utf8'));
const schema = JSON.parse(fs.readFileSync(path.join(__dirname, '../schemas/algorithm-registry.schema.json'), 'utf8'));

test('expanded algorithm registry has unique IDs, accurate counts and broad category coverage', () => {
  assert.equal(registry.registry_id, 'QQQ-ALGORITHM-INTELLIGENCE');
  assert.equal(registry.version, '0.2.0');
  assert.equal(registry.status, 'DESIGN_ONLY');
  assert.equal(registry.algorithm_count, registry.algorithms.length);
  assert.ok(registry.algorithm_count >= 500);
  const ids = registry.algorithms.map((item) => item.algorithm_id);
  assert.equal(new Set(ids).size, ids.length);
  const categories = [...new Set(registry.algorithms.map((item) => item.category))].sort();
  assert.deepEqual(registry.taxonomy_categories, categories);
  assert.ok(categories.length >= 40);
  for (const required of [
    'search', 'sorting', 'graph', 'optimization', 'metaheuristic',
    'supervised', 'unsupervised', 'deeplearning', 'generative', 'diffusion',
    'reinforcement', 'forecasting', 'causal', 'anomaly', 'retrieval',
    'cryptography', 'privacy', 'distributed', 'database', 'bioinformatics',
    'geospatial', 'finance', 'health', 'fairness', 'explainability',
    'verification', 'simulation', 'llm', 'multimodal'
  ]) {
    assert.ok(categories.includes(required), `missing category: ${required}`);
  }
});

test('all records retain proposal-only lifecycle and complete governance metadata', () => {
  const sourceIds = new Set(registry.source_catalogue.map((source) => source.source_id));
  for (const item of registry.algorithms) {
    assert.ok(item.algorithm_id && item.name && item.purpose);
    assert.ok(item.inputs.length && item.outputs.length && item.constraints.length);
    assert.equal(item.lifecycle_state, 'DESIGN_ONLY');
    assert.equal(item.production_enabled, false);
    assert.equal(item.owner, 'UNASSIGNED');
    assert.equal(item.independent_reviewer, 'REQUIRED');
    assert.equal(item.test_status, 'NOT_RUN');
    assert.equal(item.evidence_status, 'NOT_VERIFIED');
    assert.equal(item.complexity, 'TO_BE_BENCHMARKED');
    assert.ok(item.method_type);
    assert.ok(item.maturity_class);
    assert.ok(item.reference_ids.length);
    assert.ok(item.evaluation_requirements.length);
    assert.ok(item.known_limitations.length);
    for (const sourceId of item.reference_ids) {
      assert.ok(sourceIds.has(sourceId), `unknown source ${sourceId} on ${item.algorithm_id}`);
    }
  }
});

test('source catalogue is unique, linked and sufficiently described', () => {
  const sourceIds = registry.source_catalogue.map((source) => source.source_id);
  assert.equal(new Set(sourceIds).size, sourceIds.length);
  for (const source of registry.source_catalogue) {
    assert.ok(source.name && source.source_type && source.url && source.scope);
    assert.match(source.url, /^https:\/\//);
  }
});

test('schema declares the added taxonomy, evidence and evaluation contracts', () => {
  assert.equal(schema.properties.registry_id.const, 'QQQ-ALGORITHM-INTELLIGENCE');
  assert.ok(schema.required.includes('source_catalogue'));
  assert.ok(schema.required.includes('taxonomy_categories'));
  const itemSchema = schema.properties.algorithms.items;
  for (const key of [
    'method_type', 'maturity_class', 'reference_ids',
    'evaluation_requirements', 'known_limitations'
  ]) {
    assert.ok(itemSchema.required.includes(key));
    assert.ok(itemSchema.properties[key]);
  }
  const versionPattern = new RegExp(schema.properties.version.pattern);
  const idPattern = new RegExp(itemSchema.properties.algorithm_id.pattern);
  assert.equal(versionPattern.test(registry.version), true);
  assert.equal(versionPattern.test('1.x.0'), false);
  for (const item of registry.algorithms) {
    assert.equal(idPattern.test(item.algorithm_id), true, item.algorithm_id);
  }
  assert.equal(idPattern.test('Invalid ID'), false);
});

test('high-risk and research-sensitive families carry stronger evaluation requirements', () => {
  const byId = new Map(registry.algorithms.map((item) => [item.algorithm_id, item]));
  const crypto = byId.get('cryptography.argon2-password-hashing');
  const privacy = byId.get('privacy.laplace-mechanism-differential-privacy');
  const meta = byId.get('metaheuristic.harris-hawks-optimization');
  const rl = byId.get('reinforcement.proximal-policy-optimization');
  assert.ok(crypto.evaluation_requirements.includes('independent_cryptographic_review'));
  assert.ok(privacy.evaluation_requirements.includes('formal_privacy_budget_accounting'));
  assert.ok(meta.evaluation_requirements.includes('statistical_comparison_to_classical_baselines'));
  assert.ok(rl.evaluation_requirements.includes('safe_exploration_and_offline_evaluation'));
  assert.equal(meta.maturity_class, 'RESEARCH_REVIEW_REQUIRED');
});

test('registry expressly limits completeness claims', () => {
  assert.match(registry.coverage_statement, /non-exhaustive/i);
  assert.match(registry.coverage_statement, /open-ended/i);
});
