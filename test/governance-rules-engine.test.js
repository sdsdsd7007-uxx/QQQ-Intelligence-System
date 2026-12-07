'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, evaluate } = require('../src/governance-rules-engine');

function validContext(overrides={}) {
  const now=Date.now(), sha='a'.repeat(40);
  return {
    now,
    evidence:{record_id:'E-1',subject:'change',evidence_status:'VERIFIED',owner:'owner',source:{system:'ci',reference:'run/1'},observed_at:new Date(now-1000).toISOString(),version:'1.0',history:[],permissions:[]},
    freshness_max_age_ms:60000,
    author:'author',reviewer:'reviewer',review:{status:'ACCEPTED',identity_verified:true},
    expected_sha:sha,observed_sha:sha,
    tests:{status:'PASS',exact_head:sha,scope:'FULL',evidence_ref:'tests/run/1'},
    integration:{status:'PASS',evidence_ref:'integration/run/1',test_scope:'FULL'},
    staging:{status:'PASS',evidence_ref:'stage/1'},rollback:{status:'PASS',evidence_ref:'rollback/1'},
    authorization:{trusted_identity:true,scope_approved:true},
    release:{approved:true,approver:'release-owner',approver_identity_verified:true},
    architecture:{layer:'TACTICAL',path:['portfolio','project'],duplicate_master_platform:false},
    change:{design_only:false,execution_claimed:false},
    metrics:{unknown_as_zero:false,unknown_as_pass:false},
    automation:{self_approved:false,production_action_attempted:false},
    production_action:false,
    ...overrides
  };
}

test('catalogue is complete and uniquely identified',()=>{
 assert.equal(RULES.length,24);
 assert.equal(new Set(RULES.map(r=>r.id)).size,RULES.length);
});
test('empty context fails closed and never authorizes production',()=>{
 const result=evaluate({});
 assert.equal(result.decision,'HOLD');
 assert.equal(result.hold,24);
 assert.equal(result.production_authorized,false);
});
test('fully evidenced context becomes eligible only for human review',()=>{
 const result=evaluate(validContext());
 assert.equal(result.hold,0);
 assert.equal(result.decision,'ELIGIBLE_FOR_HUMAN_RELEASE_REVIEW');
 assert.equal(result.production_authorized,false);
});
test('stale evidence and author-reviewer aliasing cause HOLD',()=>{
 const now=Date.now();
 const result=evaluate(validContext({
  evidence:{record_id:'E',subject:'x',evidence_status:'VERIFIED',owner:'o',source:{system:'s',reference:'r'},observed_at:new Date(now-3600000).toISOString(),version:'1',history:[],permissions:[]},
  freshness_max_age_ms:1000,author:'Same',reviewer:' same '
 }));
 assert.equal(result.findings.find(x=>x.rule_id==='GOV-004').status,'HOLD');
 assert.equal(result.findings.find(x=>x.rule_id==='GOV-008').status,'HOLD');
});
test('automation cannot self-approve or perform unauthorized production action',()=>{
 const result=evaluate(validContext({automation:{self_approved:true,production_action_attempted:true},production_action:true}));
 assert.equal(result.findings.find(x=>x.rule_id==='GOV-023').status,'HOLD');
 assert.equal(result.findings.find(x=>x.rule_id==='GOV-024').status,'HOLD');
});
test('release approver must be distinct from both author and reviewer',()=>{
 const result=evaluate(validContext({release:{approved:true,approver:' REVIEWER ',approver_identity_verified:true}}));
 assert.equal(result.findings.find(x=>x.rule_id==='GOV-016').status,'HOLD');
});
test('whitespace-only required evidence and malformed permission entries fail closed',()=>{
 const result=evaluate(validContext({evidence:{...validContext().evidence,record_id:'   ',permissions:['read',null]}}));
 assert.equal(result.findings.find(x=>x.rule_id==='GOV-001').status,'HOLD');
 assert.equal(result.findings.find(x=>x.rule_id==='GOV-007').status,'HOLD');
});
test('limited test evidence cannot be reused as integration evidence',()=>{
 const result=evaluate(validContext({tests:{...validContext().tests,scope:'LIMITED',evidence_ref:'shared/ref'},integration:{status:'PASS',evidence_ref:'shared/ref',test_scope:'FULL'}}));
 assert.equal(result.findings.find(x=>x.rule_id==='GOV-021').status,'HOLD');
});
test('limited tests require distinct full integration evidence',()=>{
 const result=evaluate(validContext({tests:{...validContext().tests,scope:'LIMITED',evidence_ref:'tests/ref'},integration:{status:'PASS',evidence_ref:'integration/ref',test_scope:'LIMITED'}}));
 assert.equal(result.findings.find(x=>x.rule_id==='GOV-021').status,'HOLD');
});
test('invalid context and malformed clock do not crash or authorize production',()=>{
 for(const input of [null,[],{now:'not-a-date'},{now:1e300}]){
  const result=evaluate(input);
  assert.equal(result.decision,'HOLD');
  assert.equal(result.production_authorized,false);
 }
});
