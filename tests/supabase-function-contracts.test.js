'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const functionsRoot = path.join(root, 'supabase', 'functions');

function readFunction(slug) {
  return fs.readFileSync(path.join(functionsRoot, slug, 'index.ts'), 'utf8');
}

test('staging source manifest records both observed functions and JWT verification', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(functionsRoot, 'source-manifest.json'), 'utf8'));
  assert.equal(manifest.project_ref, 'zwtgjmlfojeapihwkkvt');
  assert.equal(manifest.environment, 'staging');
  assert.deepEqual(
    manifest.functions.map((item) => item.slug).sort(),
    ['qqq-autopilot-proposals', 'qqq-read-api']
  );
  for (const fn of manifest.functions) {
    assert.equal(fn.status, 'ACTIVE');
    assert.equal(fn.verify_jwt, true);
    assert.match(fn.deployed_bundle_sha256, /^[a-f0-9]{64}$/);
  }
});

test('read API requires verified non-anonymous bearer identity and delegates scope to RPC', () => {
  const source = readFunction('qqq-read-api');
  assert.match(source, /authorization/i);
  assert.match(source, /db\.auth\.getUser\(token\)/);
  assert.match(source, /authData\.user\.is_anonymous/);
  assert.match(source, /db\.rpc\("qqq_read_resource"/);
  assert.match(source, /\["Q", "Z", "QZ", "QQQ"\]/);
  assert.match(source, /\["entities", "projects", "kpi_observations"\]/);
  assert.match(source, /request_too_large/);
  assert.match(source, /Deno\.env\.get\("SUPABASE_SERVICE_ROLE_KEY"\)/);
  assert.doesNotMatch(source, /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\./);
});

test('proposal intake keeps action creation separate from approval and execution', () => {
  const source = readFunction('qqq-autopilot-proposals');
  assert.match(source, /db\.auth\.getUser\(token\)/);
  assert.match(source, /authData\.user\.is_anonymous/);
  assert.match(source, /proposal intake cannot accept pre-approved actions/);
  assert.match(source, /high\/critical risk or A4 proposals must remain pending human approval/);
  assert.match(source, /execution_enabled:\s*false/);
  assert.match(source, /No action was executed/);
  assert.match(source, /db\.rpc\("qqq_submit_action_proposal"/);
  assert.match(source, /db\.rpc\("qqq_list_action_proposals"/);
  assert.match(source, /Deno\.env\.get\("SUPABASE_SERVICE_ROLE_KEY"\)/);
  assert.doesNotMatch(source, /execution_enabled:\s*true/);
});

test('edge function import maps exist and source code contains no hard-coded service-role token assignment', () => {
  for (const slug of ['qqq-read-api', 'qqq-autopilot-proposals']) {
    const importMapPath = path.join(functionsRoot, slug, 'deno.json');
    assert.doesNotThrow(() => JSON.parse(fs.readFileSync(importMapPath, 'utf8')));
    const source = readFunction(slug);
    assert.doesNotMatch(source, /SUPABASE_SERVICE_ROLE_KEY\s*=\s*["'][^"']+["']/);
  }
});


test('source manifest dependency declarations match the exact deployed source snapshots', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(functionsRoot, 'source-manifest.json'), 'utf8'));
  for (const fn of manifest.functions) {
    const source = readFunction(fn.slug);
    assert.ok(
      source.includes(`from "${fn.dependency_import}"`),
      `manifest dependency for ${fn.slug} must match its captured source import`
    );
  }
});
