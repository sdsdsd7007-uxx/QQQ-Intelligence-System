'use strict';

const RULES = Object.freeze([
  { id:'GOV-001', name:'Evidence completeness', group:'evidence', check:c=>hasStrings(c.evidence,['record_id','subject','evidence_status','owner','observed_at','version'])&&isRecord(c.evidence.source) },
  { id:'GOV-002', name:'Evidence provenance', group:'evidence', check:c=>hasStrings(c.evidence?.source,['system','reference']) },
  { id:'GOV-003', name:'Evidence verified', group:'evidence', check:c=>c.evidence?.evidence_status==='VERIFIED' },
  { id:'GOV-004', name:'Evidence freshness', group:'evidence', check:c=>fresh(c.evidence?.observed_at,c.freshness_max_age_ms,c.now) },
  { id:'GOV-005', name:'Accountable owner', group:'governance', check:c=>nonempty(c.evidence?.owner) },
  { id:'GOV-006', name:'Version and audit history', group:'governance', check:c=>nonempty(c.evidence?.version)&&Array.isArray(c.evidence?.history)&&c.evidence.history.every(isRecord) },
  { id:'GOV-007', name:'Explicit permission scope', group:'security', check:c=>Array.isArray(c.evidence?.permissions)&&c.evidence.permissions.every(nonempty) },
  { id:'GOV-008', name:'Author and reviewer distinct', group:'separation_of_duties', check:c=>distinct(c.author,c.reviewer)&&c.review?.status==='ACCEPTED' },
  { id:'GOV-009', name:'Reviewer identity verified', group:'separation_of_duties', check:c=>c.review?.identity_verified===true },
  { id:'GOV-010', name:'Exact commit head verified', group:'integrity', check:c=>isSha(c.expected_sha)&&c.expected_sha===c.observed_sha },
  { id:'GOV-011', name:'Exact-head automated tests pass', group:'testing', check:c=>c.tests?.status==='PASS'&&c.tests?.exact_head===c.observed_sha },
  { id:'GOV-012', name:'Integration acceptance complete', group:'operations', check:c=>c.integration?.status==='PASS'&&nonempty(c.integration?.evidence_ref) },
  { id:'GOV-013', name:'Staging acceptance complete', group:'operations', check:c=>c.staging?.status==='PASS'&&nonempty(c.staging?.evidence_ref) },
  { id:'GOV-014', name:'Rollback tested', group:'resilience', check:c=>c.rollback?.status==='PASS'&&nonempty(c.rollback?.evidence_ref) },
  { id:'GOV-015', name:'Trusted scoped authorization', group:'security', check:c=>c.authorization?.trusted_identity===true&&c.authorization?.scope_approved===true },
  { id:'GOV-016', name:'Independent release approval', group:'release', check:c=>c.release?.approved===true&&c.release?.approver_identity_verified===true&&distinct(c.author,c.reviewer)&&distinct(c.author,c.release?.approver)&&distinct(c.reviewer,c.release?.approver) },
  { id:'GOV-017', name:'Architecture layer declared', group:'architecture', check:c=>['STRATEGIC','CONCEPTUAL','TACTICAL'].includes(c.architecture?.layer) },
  { id:'GOV-018', name:'Hierarchy path declared', group:'architecture', check:c=>Array.isArray(c.architecture?.path)&&c.architecture.path.length>=2&&c.architecture.path.every(nonempty) },
  { id:'GOV-019', name:'Canonical platform boundary respected', group:'architecture', check:c=>c.architecture?.duplicate_master_platform===false },
  { id:'GOV-020', name:'Design and execution explicitly separated', group:'change_control', check:c=>typeof c.change?.design_only==='boolean'&&typeof c.change?.execution_claimed==='boolean'&&!(c.change.design_only&&c.change.execution_claimed) },
  { id:'GOV-021', name:'Limited tests not misrepresented as integration', group:'change_control', check:c=>integrationEvidenceIndependent(c) },
  { id:'GOV-022', name:'Unknown metrics not coerced to zero or pass', group:'evidence', check:c=>c.metrics?.unknown_as_zero===false&&c.metrics?.unknown_as_pass===false },
  { id:'GOV-023', name:'Automation remains non-authoritative', group:'autonomy', check:c=>c.automation?.self_approved===false&&c.automation?.production_action_attempted===false },
  { id:'GOV-024', name:'No unauthorized production action', group:'release', check:c=>c.production_action===false }
]);

function isRecord(v){return !!v&&typeof v==='object'&&!Array.isArray(v);}
function nonempty(v){return typeof v==='string'&&v.trim().length>0;}
function hasStrings(o,ks){return isRecord(o)&&ks.every(k=>nonempty(o[k]));}
function normalize(v){return typeof v==='string'?v.trim().toLowerCase():'';}
function distinct(a,b){return !!normalize(a)&&!!normalize(b)&&normalize(a)!==normalize(b);}
function isSha(v){return typeof v==='string'&&/^[a-f0-9]{40}$/i.test(v);}
function fresh(ts,maxAge,now=Date.now()){
 if(!nonempty(ts)||!Number.isFinite(maxAge)||maxAge<=0||!Number.isFinite(now))return false;
 const t=Date.parse(ts);
 return Number.isFinite(t)&&t<=now&&now-t<=maxAge;
}
function integrationEvidenceIndependent(c){
 const scope=c.tests?.scope;
 if(!['FULL','LIMITED'].includes(scope))return false;
 if(c.integration?.status!=='PASS'||!nonempty(c.integration?.evidence_ref))return true;
 if(scope==='LIMITED'&&c.integration?.test_scope!=='FULL')return false;
 const testRef=c.tests?.evidence_ref;
 return nonempty(testRef)&&testRef.trim()!==c.integration.evidence_ref.trim();
}
function evaluate(input={}){
 const context=isRecord(input)?input:{};
 const suppliedNow=context.now;
 const parsedNow=typeof suppliedNow==='number'?suppliedNow:(typeof suppliedNow==='string'?Date.parse(suppliedNow):Date.now());
 const candidate=new Date(parsedNow);\n const now=Number.isFinite(parsedNow)&&Number.isFinite(candidate.getTime())?parsedNow:Date.now();
 const findings=RULES.map(rule=>{
  let passed=false;
  try{passed=rule.check(context)===true;}catch{passed=false;}
  return Object.freeze({rule_id:rule.id,rule:rule.name,group:rule.group,severity:'HARD',status:passed?'PASS':'HOLD',rationale:passed?'Required condition is explicitly evidenced.':'Required evidence or explicit safe-state declaration is missing, malformed, stale, contradictory, or unverified.'});
 });
 const hold=findings.filter(x=>x.status==='HOLD').length;
 return Object.freeze({engine:'QQQ_GOVERNANCE_RULES_ENGINE',engine_version:'1.0.2',evaluated_at:new Date(now).toISOString(),rules_total:RULES.length,passed:RULES.length-hold,hold,decision:hold?'HOLD':'ELIGIBLE_FOR_HUMAN_RELEASE_REVIEW',production_authorized:false,findings,limitations:['Caller-supplied evidence is not independently authenticated by this library.','A passing rule records only that its explicit predicate was satisfied.','A clean result is eligibility for a separate human review, never production authorization.']});
}
module.exports={RULES,evaluate};
