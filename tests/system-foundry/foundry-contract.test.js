const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const htmlPath = path.join(__dirname, '..', '..', 'system-foundry', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const script = html.split('<script>')[1]?.split('</script>')[0] || '';

test('document exposes the five main work areas and required intake fields', () => {
  for (const id of ['projects', 'evidence', 'proposals', 'capabilities', 'audit']) {
    assert.ok(html.includes('id="' + id + '"'), 'missing section: ' + id);
  }
  for (const id of ['title', 'goal', 'owner', 'success', 'classification', 'autonomy']) {
    assert.ok(html.includes('id="' + id + '"'), 'missing intake field: ' + id);
  }
  for (const id of ['title', 'goal', 'owner', 'success']) {
    assert.match(html, new RegExp('id="' + id + '"[^>]*required'));
  }
  assert.ok(html.includes('aria-label="Main sections"'));
  assert.ok(html.includes('aria-live="polite"'));
});

test('inline application JavaScript parses under the current Node runtime', () => {
  assert.ok(script.length > 1000, 'expected the application script to be extracted');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'foundry-check-'));
  const file = path.join(dir, 'app.js');
  try {
    fs.writeFileSync(file, script);
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || result.stdout);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('prototype remains local-only and renders user data as text', () => {
  assert.ok(script.includes('localStorage'));
  assert.ok(script.includes('textContent'));
  for (const forbidden of ['innerHTML', 'document.write', 'eval(', 'new Function(', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'navigator.serviceWorker']) {
    assert.ok(!script.includes(forbidden), 'unexpected dynamic or network capability: ' + forbidden);
  }
  assert.doesNotMatch(script, /\bfetch\s*\(/);
});

test('prototype restricts projects to synthetic data and non-external autonomy', () => {
  assert.ok(script.includes('function safeClass(v){return ["PUBLIC_SYNTHETIC"].includes(v);}'));
  assert.ok(script.includes('v("autonomy")==="EXTERNAL_ACTION"'));
  assert.ok(html.includes('Confidential (blocked)'));
  assert.ok(html.includes('External action (blocked)'));
});

test('import validates size, record limits, references and evidence status', () => {
  assert.ok(script.includes('f.size>1000000'));
  assert.ok(script.includes('v.projects.length>500'));
  assert.ok(script.includes('v.evidence.length>2000'));
  assert.ok(script.includes('projectIds.has(x.projectId)'));
  assert.ok(script.includes('"VERIFIED_BY_REVIEWER"') === false);
  assert.ok(script.includes('p.state!=="IDEA"'));
});

test('release approval and release execution are not available in the prototype', () => {
  assert.ok(html.includes('production status: HOLD'));
  assert.ok(html.includes('Release states are blocked in this prototype'));
  assert.ok(!html.includes('RELEASE_APPROVED</option>'));
  assert.ok(!html.includes('RELEASED</option>'));
});
