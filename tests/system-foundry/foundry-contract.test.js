const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const htmlPath = path.join(__dirname, '..', 'system-foundry', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const script = [...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/gi)].map(m => m[1]).join('\n');

test('Foundry document has accessible primary sections and bounded intake fields', () => {
  for (const id of ['projects', 'evidence', 'proposals', 'capabilities', 'audit']) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  for (const id of ['title', 'goal', 'owner', 'success', 'classification', 'autonomy']) {
    assert.match(html, new RegExp('id="' + id + '"[^>]*required|<[^>]+id="' + id + '"[^>]*required'));
  }
  assert.match(html, /aria-label="Main sections"/);
  assert.match(html, /aria-live="polite"/);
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

test('prototype remains local-only and avoids dynamic HTML/code execution', () => {
  assert.match(script, /localStorage/);
  assert.match(script, /textContent/);
  assert.doesNotMatch(script, /\\.innerHTML\\s*=|document\\.write\\s*\\(|eval\\s*\\(|new Function\\s*\\(/);
  assert.doesNotMatch(script, /\\bfetch\\s*\\(|XMLHttpRequest|WebSocket|EventSource|navigator\\.serviceWorker/);
});

test('prototype rejects non-public data and external-action autonomy', () => {
  assert.match(script, /function safeClass\\(v\\)\\{return \\["PUBLIC_SYNTHETIC"\\]\\.includes\\(v\\);\\}/);
  assert.match(script, /v\\("autonomy"\\)==="EXTERNAL_ACTION"/);
  assert.match(html, /CONFIDENTIAL \(blocked\)/);
  assert.match(html, /External action \(blocked\)/);
});

test('import has a size ceiling, record limits and release-state rejection', () => {
  assert.match(script, /f\\.size>1000000/);
  assert.match(script, /v\\.projects\\.length>500/);
  assert.match(script, /v\\.evidence\\.length>2000/);
  assert.match(script, /RELEASE_BLOCKED\\.includes\\(p\\.state\\)/);
});

test('release approval and release execution remain explicitly blocked', () => {
  assert.match(script, /const RELEASE_BLOCKED=\\["RELEASE_APPROVED","RELEASED"\\]/);
  assert.match(html, /production status: HOLD/);
  assert.match(html, /Release states are blocked in this prototype/);
});
