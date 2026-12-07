const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../web/qqq-control-center/index.html'), 'utf8');

test('control center is an offline static prototype with explicit safety boundary', () => {
  assert.match(html, /QQQ Control Center/);
  assert.match(html, /LOCAL \/ OFFLINE/);
  assert.match(html, /No live telemetry/);
  assert.match(html, /Production authorization: FALSE/);
  assert.match(html, /SIN \(س\)/);
});

test('control center has local filtering and no network API calls', () => {
  assert.match(html, /addEventListener\('input'/);
  assert.doesNotMatch(html, /\bfetch\s*\(/);
  assert.doesNotMatch(html, /XMLHttpRequest/);
  assert.doesNotMatch(html, /WebSocket/);
});
