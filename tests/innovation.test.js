const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const backlog = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-innovation-backlog.json'), 'utf8'));
const research = fs.readFileSync(path.join(root, 'docs/continuous-exploration-and-innovation-plan.md'), 'utf8');

test('innovation backlog has unique, actionable opportunity records', () => {
  assert.equal(backlog.registry_id, 'QQQ-INNOVATION-BACKLOG');
  assert.ok(backlog.opportunities.length >= 10);
  const ids = backlog.opportunities.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const item of backlog.opportunities) {
    assert.ok(item.name);
    assert.ok(item.category);
    assert.ok(item.priority);
    assert.ok(item.owner_domain);
    assert.ok(item.status);
    assert.ok(Array.isArray(item.acceptance) && item.acceptance.length > 0);
  }
});

test('innovation backlog preserves governance and production holds', () => {
  assert.equal(backlog.governance.default_mode, 'READ_ANALYZE_RECOMMEND');
  assert.equal(backlog.governance.external_spend_usd, 0);
  assert.equal(backlog.governance.background_jobs_enabled, false);
  assert.equal(backlog.governance.production_release, 'HOLD');
  assert.equal(backlog.governance.self_approval, false);
  assert.equal(backlog.governance.rollback_required, true);
});

test('research plan separates MCP tool access from A2A agent collaboration', () => {
  assert.match(research, /MCP is appropriate for standardizing tool\/resource exposure/i);
  assert.match(research, /A2A is appropriate for agent discovery, task delegation/i);
});

test('metrology recommendations do not claim unsupported femtosecond database precision', () => {
  assert.match(research, /PostgreSQL timestamp precision is at most six fractional digits/i);
  assert.match(research, /Do not promise femtosecond timestamp precision/i);
  assert.match(research, /Distinct email addresses alone are not a security boundary/i);
});

test('research plan distinguishes recommendations from active integrations and deployment', () => {
  assert.match(research, /does not authorize continuous background execution/i);
  assert.match(research, /does not prove live Gemini, Google Cloud, MCP, A2A/i);
  assert.match(research, /No service has been deployed/i);
});
const schema = JSON.parse(fs.readFileSync(path.join(root, 'schemas/innovation-backlog.schema.json'), 'utf8'));

test('innovation scoring weights total exactly 100 and stay within bounds', () => {
  const values = Object.values(backlog.scoring_weights);
  assert.equal(values.reduce((sum, value) => sum + value, 0), 100);
  assert.ok(values.every(value => Number.isInteger(value) && value >= 0 && value <= 100));
});

test('innovation schema closes unknown fields and preserves non-production hard stops', () => {
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.equal(schema.properties.registry_id.const, 'QQQ-INNOVATION-BACKLOG');
  assert.equal(schema.properties.governance.properties.external_spend_usd.const, 0);
  assert.equal(schema.properties.governance.properties.background_jobs_enabled.const, false);
  assert.equal(schema.properties.governance.properties.production_release.const, 'HOLD');
  assert.equal(schema.properties.governance.properties.self_approval.const, false);
  assert.equal(schema.additionalProperties, false);
  assert.equal(schema.properties.opportunities.items.additionalProperties, false);
});

test('opportunity priorities and owner domains use the controlled vocabulary', () => {
  const priorities = new Set(['P0', 'P1', 'P2', 'P3']);
  const domains = new Set(['Q', 'Z', 'QZ', 'QQQ', 'SIN', 'SAADA']);
  for (const item of backlog.opportunities) {
    assert.ok(priorities.has(item.priority), item.id + ' priority');
    assert.ok(domains.has(item.owner_domain), item.id + ' owner domain');
  }
});
const reuseMap = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-capability-reuse-map.json'), 'utf8'));
const moduleCatalogue = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-module-catalogue.json'), 'utf8'));

test('capability reuse map covers every opportunity exactly once', () => {
  const opportunityIds = backlog.opportunities.map(item => item.id).sort();
  const mappedIds = reuseMap.entries.map(item => item.opportunity_id).sort();
  assert.deepEqual(mappedIds, opportunityIds);
  assert.equal(new Set(mappedIds).size, mappedIds.length);
});

test('capability reuse map references only known modules', () => {
  const moduleIds = new Set(moduleCatalogue.modules.map(item => item.module_id));
  for (const entry of reuseMap.entries) {
    for (const moduleId of entry.reuse_modules) {
      assert.ok(moduleIds.has(moduleId), entry.opportunity_id + ' references unknown module ' + moduleId);
    }
  }
  assert.ok(reuseMap.entries.some(item => item.disposition === 'PROGRAM_NOT_ENGINE'));
  assert.ok(reuseMap.entries.some(item => item.disposition === 'PARTNERSHIP_PROGRAMME'));
});
