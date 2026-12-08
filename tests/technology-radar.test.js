'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const radar = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-technology-standards-radar.json'), 'utf8'));
const backlog = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-innovation-backlog.json'), 'utf8'));

test('technology radar entries are unique, sourced and linked to known opportunities', () => {
  assert.equal(radar.radar_id, 'QQQ-TECHNOLOGY-STANDARDS-RADAR');
  assert.ok(radar.entries.length >= 10);
  const ids = radar.entries.map(x => x.id);
  assert.equal(new Set(ids).size, ids.length);
  const opportunityIds = new Set(backlog.opportunities.map(x => x.id));
  for (const entry of radar.entries) {
    assert.ok(entry.name && entry.category && entry.status && entry.qqq_disposition);
    assert.match(entry.source, /^https:\/\//);
    assert.ok(opportunityIds.has(entry.linked_opportunity), 'unknown linked opportunity: ' + entry.id);
  }
});

test('radar records the newer AAIF projects and observability standards', () => {
  const names = new Set(radar.entries.map(x => x.name));
  assert.ok(names.has('OpenEnv'));
  assert.ok(names.has('OpenSandbox'));
  assert.ok(names.has('OpenTelemetry GenAI semantic conventions'));
});

test('technology radar cannot authorize cloud spend or production deployment', () => {
  assert.equal(radar.governance.external_spend_usd, 0);
  assert.equal(radar.governance.background_jobs_enabled, false);
  assert.equal(radar.governance.production_release, 'HOLD');
  assert.equal(radar.governance.self_approval, false);
});
