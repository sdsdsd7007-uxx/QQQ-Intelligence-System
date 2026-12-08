'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const engine = require('../src/innovation-portfolio-engine');

const root = path.resolve(__dirname, '..');
const backlog = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-innovation-backlog.json'), 'utf8'));
const modules = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/qqq-module-catalogue.json'), 'utf8'));
const subprojects = JSON.parse(fs.readFileSync(path.join(root, 'catalogues/q-qz-qqq-subproject-portfolio.json'), 'utf8'));

test('current innovation backlog satisfies executable structural and governance invariants', () => {
  assert.deepEqual(engine.validateBacklog(backlog), { valid: true, errors: [] });
});

test('backlog validator fails closed on duplicate IDs and altered governance', () => {
  const broken = structuredClone(backlog);
  broken.opportunities.push({ ...broken.opportunities[0] });
  broken.governance.self_approval = true;
  const result = engine.validateBacklog(broken);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(message => message.includes('Duplicate opportunity ID')));
  assert.ok(result.errors.some(message => message.includes('self_approval')));
});

test('backlog validator rejects non-100 scoring weights', () => {
  const broken = structuredClone(backlog);
  broken.scoring_weights.strategic_alignment = 21;
  assert.ok(engine.validateBacklog(broken).errors.some(message => message.includes('must total 100')));
});

test('weighted score is deterministic and bounded from zero to one hundred', () => {
  const ratings = Object.fromEntries(engine.REQUIRED_WEIGHTS.map(key => [key, 5]));
  assert.equal(engine.scoreOpportunity(ratings, backlog.scoring_weights), 100);
  const zero = Object.fromEntries(engine.REQUIRED_WEIGHTS.map(key => [key, 0]));
  assert.equal(engine.scoreOpportunity(zero, backlog.scoring_weights), 0);
});

test('scoring rejects missing or out-of-range ratings and invalid weight totals', () => {
  const ratings = Object.fromEntries(engine.REQUIRED_WEIGHTS.map(key => [key, 3]));
  assert.throws(() => engine.scoreOpportunity({ ...ratings, security_privacy_safety: 6 }, backlog.scoring_weights), RangeError);
  assert.throws(() => engine.scoreOpportunity(ratings, { ...backlog.scoring_weights, strategic_alignment: 19 }), RangeError);
});

test('hard gates override high numerical scores and unknown evidence holds', () => {
  assert.equal(engine.triageOpportunity(99, { legal: 'PASS', privacy: 'UNKNOWN' }, ['legal', 'privacy']).decision, 'HOLD');
  assert.equal(engine.triageOpportunity(99, { legal: 'PASS', privacy: 'FAIL' }, ['legal', 'privacy']).decision, 'HOLD');
  assert.equal(engine.triageOpportunity(85, { legal: 'PASS', privacy: 'PASS' }, ['legal', 'privacy']).decision, 'PROTOTYPE_CANDIDATE');
});

test('score bands return research, monitor and defer states', () => {
  const allPass = { legal: 'PASS', privacy: 'PASS' };
  const required = ['legal', 'privacy'];
  assert.equal(engine.triageOpportunity(70, allPass, required).decision, 'TIME_BOXED_RESEARCH');
  assert.equal(engine.triageOpportunity(50, allPass, required).decision, 'MONITOR');
  assert.equal(engine.triageOpportunity(20, allPass, required).decision, 'DEFER');
});

test('all subproject module alignments resolve against the canonical module catalogue', () => {
  const result = engine.auditModuleAlignment(subprojects.records, modules.modules);
  assert.equal(result.valid, true);
  assert.equal(result.checked, 57);
  assert.deepEqual(result.missing, []);
});

test('module alignment audit reports unknown module references', () => {
  const result = engine.auditModuleAlignment([{ subproject_id: 'X-01', existing_module_alignment: ['unknown.module'] }], modules.modules);
  assert.equal(result.valid, false);
  assert.deepEqual(result.missing, [{ subproject_id: 'X-01', module_id: 'unknown.module' }]);
});

test('backlog validator enforces exact schema keys and calendar-valid dates', () => {
  const extra = structuredClone(backlog);
  extra.unreviewed = true;
  assert.ok(engine.validateBacklog(extra).errors.some(message => message.includes('unsupported root properties')));
  const invalidDate = structuredClone(backlog);
  invalidDate.as_of = '2026-02-30';
  assert.ok(engine.validateBacklog(invalidDate).errors.some(message => message.includes('ISO date')));
});
test('hard-gate triage holds when required gates are missing or unexpected gates are supplied', () => {
  assert.equal(engine.triageOpportunity(100, { legal: 'PASS' }, ['legal', 'privacy']).decision, 'HOLD');
  assert.equal(engine.triageOpportunity(100, { legal: 'PASS', privacy: 'PASS', bonus: 'PASS' }, ['legal', 'privacy']).decision, 'HOLD');
  assert.equal(engine.triageOpportunity(100, { legal: 'PASS', privacy: 'PASS' }).decision, 'HOLD');
});

test('scoring rejects additional unregistered rating and weight dimensions', () => {
  const ratings = Object.fromEntries(engine.REQUIRED_WEIGHTS.map(key => [key, 3]));
  assert.throws(() => engine.scoreOpportunity({ ...ratings, hidden_bonus: 5 }, backlog.scoring_weights), TypeError);
  assert.throws(() => engine.scoreOpportunity(ratings, { ...backlog.scoring_weights, hidden_bonus: 1 }), TypeError);
});
