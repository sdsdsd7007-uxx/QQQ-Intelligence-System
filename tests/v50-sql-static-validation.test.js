'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const sqlPath = path.join(__dirname, '..', 'architecture', 'v50', 'model', 'enterprise-v50.sql');
const sql = fs.readFileSync(sqlPath, 'utf8');
const tables = [...sql.matchAll(/CREATE TABLE qqq_v50\\.([a-z_]+)\\s*\\(/gi)].map(m => m[1]);
const enabled = [...sql.matchAll(/ALTER TABLE qqq_v50\\.([a-z_]+) ENABLE ROW LEVEL SECURITY;/gi)].map(m => m[1]);
const forced = [...sql.matchAll(/ALTER TABLE qqq_v50\\.([a-z_]+) FORCE ROW LEVEL SECURITY;/gi)].map(m => m[1]);

test('V50 model is transaction-wrapped and creates the expected 11 tables', () => {
  assert.match(sql, /^\\s*--[\\s\\S]*?BEGIN;/);
  assert.match(sql, /COMMIT;\\s*$/);
  assert.equal(tables.length, 11);
  assert.equal(new Set(tables).size, 11, 'table names must be unique');
});

test('every V50 table has RLS enabled and forced exactly once', () => {
  assert.deepEqual([...enabled].sort(), [...tables].sort());
  assert.deepEqual([...forced].sort(), [...tables].sort());
});

test('reference model does not grant access or create permissive policies', () => {
  assert.doesNotMatch(sql, /^\\s*GRANT\\b/gim);
  assert.doesNotMatch(sql, /^\\s*CREATE\\s+POLICY\\b/gim);
  assert.doesNotMatch(sql, /^\\s*ALTER\\s+DEFAULT\\s+PRIVILEGES\\b/gim);
});

test('agent proposal table remains non-executable and offline by constraint', () => {
  const block = sql.match(/CREATE TABLE qqq_v50\\.agent_job_proposal\\s*\\(([\\s\\S]*?)\\n\\);/i);
  assert.ok(block, 'agent_job_proposal table must exist');
  assert.match(block[1], /network_enabled boolean NOT NULL DEFAULT false CHECK \\(network_enabled = false\\)/i);
  assert.match(block[1], /execution_authorized boolean NOT NULL DEFAULT false CHECK \\(execution_authorized = false\\)/i);
  assert.match(block[1], /execution_mode text NOT NULL DEFAULT 'LOCAL_OFFLINE' CHECK \\(execution_mode IN \\('LOCAL_OFFLINE','ISOLATED_SIMULATION'\\)\\)/i);
  assert.doesNotMatch(block[1], /RUNNING|EXECUTED|WORKER_STARTED/i);
});

test('tenant-scoped tables declare tenant_id as NOT NULL', () => {
  for (const name of tables) {
    const escaped = name.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');
    const block = sql.match(new RegExp('CREATE TABLE qqq_v50\\\\.' + escaped + '\\\\s*\\\\(([\\\\s\\\\S]*?)\\\\n\\\\);', 'i'));
    assert.ok(block, name + ' definition must be discoverable');
    assert.match(block[1], /tenant_id uuid NOT NULL/i, name + ' must have tenant_id NOT NULL');
  }
});

test('indexes are tenant-leading and model avoids destructive operations', () => {
  const indexes = [...sql.matchAll(/CREATE INDEX ([a-z_]+) ON qqq_v50\\.([a-z_]+) \\(([^;]+)\\);/gi)];
  assert.equal(indexes.length, 12);
  for (const [, indexName, , columns] of indexes) {
    assert.match(columns.trim(), /^tenant_id\\b/i, indexName + ' must lead with tenant_id');
  }
  assert.doesNotMatch(sql, /^\\s*(DROP|TRUNCATE|DELETE FROM)\\b/gim);
});
