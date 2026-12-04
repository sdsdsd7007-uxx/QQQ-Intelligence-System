const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dashboardDir = path.join(__dirname, '..', '..', 'system-foundry', 'security-coverage', 'grafana');
const dashboardFiles = [
  'aios-control-coverage-dashboard.json',
  'dgap-executive-assurance-dashboard.json',
  'dgap-intelligence-foresight-dashboard.json',
];

test('all Grafana dashboard exports are valid JSON with unique panels and valid grid geometry', () => {
  for (const filename of dashboardFiles) {
    const dashboard = JSON.parse(fs.readFileSync(path.join(dashboardDir, filename), 'utf8'));
    assert.ok(Array.isArray(dashboard.panels) && dashboard.panels.length > 0, filename);
    const ids = dashboard.panels.map(panel => panel.id);
    assert.equal(new Set(ids).size, ids.length, `${filename}: duplicate panel ids`);
    for (const panel of dashboard.panels) {
      assert.ok(Number.isInteger(panel.gridPos?.x) && panel.gridPos.x >= 0, `${filename}: panel ${panel.id} invalid x`);
      assert.ok(Number.isInteger(panel.gridPos?.y) && panel.gridPos.y >= 0, `${filename}: panel ${panel.id} invalid y`);
      assert.ok(Number.isInteger(panel.gridPos?.w) && panel.gridPos.w > 0 && panel.gridPos.x + panel.gridPos.w <= 24, `${filename}: panel ${panel.id} invalid width`);
      assert.ok(Number.isInteger(panel.gridPos?.h) && panel.gridPos.h > 0, `${filename}: panel ${panel.id} invalid height`);
      const unit = panel.fieldConfig?.defaults?.unit;
      assert.ok(unit === undefined || (typeof unit === 'string' && unit.length <= 16), `${filename}: panel ${panel.id} unit must be a Grafana unit code, not explanatory prose`);
    }
  }
});

test('DGAP dashboards do not interpolate an untrusted schema identifier', () => {
  for (const filename of dashboardFiles.slice(1)) {
    const dashboard = JSON.parse(fs.readFileSync(path.join(dashboardDir, filename), 'utf8'));
    const serialized = JSON.stringify(dashboard);
    assert.ok(!serialized.includes('${schema_name:raw}'), `${filename}: raw schema interpolation remains`);
    assert.ok(!dashboard.templating?.list?.some(variable => variable.name === 'schema_name'), `${filename}: schema selector must not be user-controlled`);
    assert.ok(serialized.includes('public.'), `${filename}: approved schema is not explicit`);
  }
});
