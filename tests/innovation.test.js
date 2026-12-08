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
