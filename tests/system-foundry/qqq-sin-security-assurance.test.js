const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const assurancePath = path.join(
  __dirname,
  '..',
  '..',
  'system-foundry',
  'security-coverage',
  'QQQ-SIN-SECURITY-ASSURANCE.md'
);
const assurance = fs.readFileSync(assurancePath, 'utf8');

test('QQQ-SIN assurance package defines the complete control and acceptance catalogues', () => {
  for (const id of Array.from({ length: 18 }, (_, i) => `SEC-${String(i + 1).padStart(2, '0')}`)) {
    assert.ok(assurance.includes(id), `missing control ${id}`);
  }
  for (const id of Array.from({ length: 18 }, (_, i) => `AT-${String(i + 1).padStart(2, '0')}`)) {
    assert.ok(assurance.includes(id), `missing acceptance test ${id}`);
  }
  for (const id of Array.from({ length: 14 }, (_, i) => `TH-${String(i + 1).padStart(2, '0')}`)) {
    assert.ok(assurance.includes(id), `missing threat case ${id}`);
  }
});

test('assurance semantics fail closed and do not represent design as deployment evidence', () => {
  assert.match(assurance, /PRODUCTION HOLD/);
  assert.match(assurance, /NO-GO \/ PRODUCTION HOLD/);
  assert.match(assurance, /UNKNOWN.*not PASS|UNKNOWN.*not.*PASS/i);
  assert.match(assurance, /NOT RUN \/ UNKNOWN/);
  assert.match(assurance, /does not certify that cloud resources/i);
  assert.match(assurance, /recommendation is advisory/i);
});

test('existing SIN-QQQ relationship is preserved without authorizing direct SIN writes', () => {
  assert.match(assurance, /existing SIN↔QQQ relationship/i);
  assert.match(assurance, /SIN remains authoritative/i);
  assert.match(assurance, /QQQ cannot write directly to SIN storage/i);
  assert.match(assurance, /separate explicit authorization/i);
});

test('release gates require independent review, rollback and exact-head evidence', () => {
  assert.match(assurance, /Independent Security Reviewer/);
  assert.match(assurance, /rollback/i);
  assert.match(assurance, /exact-head/i);
  assert.match(assurance, /No unresolved critical\/high findings/i);
  assert.match(assurance, /production_authorization|RELEASE AUTHORIZED|Final release approval/i);
});
