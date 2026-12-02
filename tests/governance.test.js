const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

test('evidence schema is valid JSON and declares explicit evidence states', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(root, 'schemas/evidence-record.schema.json'), 'utf8'));
  assert.equal(schema.type, 'object');
  assert.ok(schema.required.includes('evidence_status'));
  assert.ok(schema.required.includes('action_state'));
  assert.deepEqual(schema.properties.evidence_status.enum,
    ['VERIFIED', 'REPORTED', 'ESTIMATED', 'STALE', 'UNKNOWN', 'NOT_CONNECTED']);
  assert.deepEqual(schema.properties.action_state.enum,
    ['PROPOSED', 'NOT_RUN', 'PASS', 'FAIL', 'HOLD', 'BLOCKED', 'ADOPTED']);
});

test('governance policy keeps production approval explicit', () => {
  const policy = fs.readFileSync(path.join(root, 'docs/governance.md'), 'utf8');
  assert.match(policy, /distinct reviewer/i);
  assert.match(policy, /production authorization/i);
  assert.match(policy, /HOLD/);
});

test('architecture preserves Q, Z, QZ, QQQ and SIN responsibility boundaries', () => {
  const architecture = fs.readFileSync(path.join(root, 'docs/architecture.md'), 'utf8');
  for (const term of ['**Q**', '**Z**', '**QZ**', '**QQQ**', '**SIN (س)**']) {
    assert.ok(architecture.includes(term), `Missing architecture boundary: ${term}`);
  }
  assert.match(architecture, /before\/after measurements/i);
});
