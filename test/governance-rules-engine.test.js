'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, evaluate } = require('../src/governance-rules-engine');

test('catalogue is complete and uniquely identified', () => {
  assert.equal(RULES.length, 24);
  assert.equal(new Set(RULES.map(r => r.id)).size, RULES.length);
});

test('empty context fails closed and never authorizes production', () => {
  const result = evaluate({});
  assert.equal(result.decision, 'HOLD');
  assert.equal(result.hold, 24);
  assert.equal(result.production_authorized, false);
});

test('fully evidenced context becomes eligible only for human review', () => {
  const now = Date.now();
  const sha = 'a'.repeat(40);
  const result = evaluate({
    now,
    evidence: {record_id:'E-1',subject:'change',evidence_status:'VERIFIED',owner:'owner',source:{system:'ci',reference:'run/1'},observed_at:new Date(now-1000).toISOString(),version:'1.0',history:[],permissions:[]},
    freshness_max_age_ms: 60000,
    author:'author', reviewer:'reviewer', review:{status:'ACCEPTED',identity_verified:true},
    expected_sha:sha, observed_sha:sha,
    tests:{status:'PASS',exact_head:sha,scope:'FULL'},
    integration:{status:'PASS',evidence_ref:'int/1'},
    staging:{status:'PASS',evidence_ref:'stage/1'},
    rollback:{status:'PASS',evidence_ref:'rollback/1'},
    authorization:{trusted_identity:true,scope_approved:true},
    release:{approved:true,approver:'release-owner',approver_identity_verified:true},
    architecture:{layer:'TACTICAL',path:['portfolio','project'],duplicate_master_platform:false},
    change:{design_only:false,execution_claimed:false},
    metrics:{unknown_as_zero:false,unknown_as_pass:false},
    automation:{self_approved:false,production_action_attempted:false},
    production_action:false
  });
  assert.equal(result.hold, 0);
  assert.equal(result.decision, 'ELIGIBLE_FOR_HUMAN_RELEASE_REVIEW');
  assert.equal(result.production_authorized, false);
});

test('stale evidence and author-reviewer aliasing cause HOLD', () => {
  const now = Date.now();
  const sha = 'b'.repeat(40);
  const result = evaluate({
    now, evidence:{record_id:'E',subject:'x',evidence_status:'VERIFIED',owner:'o',source:{system:'s',reference:'r'},observed_at:new Date(now-3600000).toISOString(),version:'1',history:[],permissions:[]},
    freshness_max_age_ms:1000, author:'Same', reviewer:' same ', review:{status:'ACCEPTED',identity_verified:true},
    expected_sha:sha, observed_sha:sha
  });
  assert.equal(result.findings.find(x=>x.rule_id==='GOV-004').status,'HOLD');
  assert.equal(result.findings.find(x=>x.rule_id==='GOV-008').status,'HOLD');
});

test('automation cannot self-approve or perform unauthorized production action', () => {
  const result = evaluate({automation:{self_approved:true,production_action_attempted:true},production_action:true});
  assert.equal(result.findings.find(x=>x.rule_id==='GOV-023').status,'HOLD');
  assert.equal(result.findings.find(x=>x.rule_id==='GOV-024').status,'HOLD');
});

test('release approver must be distinct from both author and reviewer', () => {
  const now = Date.now();
  const sha = 'c'.repeat(40);
  const result = evaluate({
    now,
    evidence:{record_id:'E',subject:'x',evidence_status:'VERIFIED',owner:'owner',source:{system:'s',reference:'r'},observed_at:new Date(now-1000).toISOString(),version:'1',history:[],permissions:[]},
    freshness_max_age_ms:60000,
    author:'author',reviewer:'reviewer',review:{status:'ACCEPTED',identity_verified:true},
    expected_sha:sha,observed_sha:sha,
    tests:{status:'PASS',exact_head:sha,scope:'FULL'},
    integration:{status:'PASS',evidence_ref:'i'},staging:{status:'PASS',evidence_ref:'s'},rollback:{status:'PASS',evidence_ref:'r'},
    authorization:{trusted_identity:true,scope_approved:true},
    release:{approved:true,approver:' REVIEWER ',approver_identity_verified:true},
    architecture:{layer:'TACTICAL',path:['portfolio','project'],duplicate_master_platform:false},
    change:{design_only:false,execution_claimed:false},
    metrics:{unknown_as_zero:false,unknown_as_pass:false},
    automation:{self_approved:false,production_action_attempted:false},
    production_action:false
  });
  assert.equal(result.findings.find(x=>x.rule_id==='GOV-016').status,'HOLD');
});
