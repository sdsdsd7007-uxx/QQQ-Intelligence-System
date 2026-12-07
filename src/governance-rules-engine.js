'use strict';

/**
 * QQQ Governance Rules Engine
 * Deterministic, read-only evaluation. It emits findings and recommendations;
 * it never grants permissions, approves a human gate, merges, deploys, or executes work.
 */

const RULES = Object.freeze([
  { id: 'GOV-001', name: 'Evidence completeness', group: 'evidence', severity: 'HARD', check: c => has(c.evidence, ['record_id','subject','evidence_status','owner','source','observed_at','version']) },
  { id: 'GOV-002', name: 'Evidence provenance', group: 'evidence', severity: 'HARD', check: c => has(c.evidence?.source, ['system','reference']) },
  { id: 'GOV-003', name: 'Evidence status is verified', group: 'evidence', severity: 'HARD', check: c => c.evidence?.evidence_status === 'VERIFIED' },
  { id: 'GOV-004', name: 'Evidence is fresh', group: 'evidence', severity: 'HARD', check: c => fresh(c.evidence?.observed_at, c.freshness_max_age_ms, c.now) },
  { id: 'GOV-005', name: 'Named accountable owner', group: 'governance', severity: 'HARD', check: c => nonempty(c.evidence?.owner) },
  { id: 'GOV-006', name: 'Version and audit history', group: 'governance', severity: 'HARD', check: c => nonempty(c.evidence?.version) && Array.isArray(c.evidence?.history) },
  { id: 'GOV-007', name: 'Permission scope explicit', group: 'security', severity: 'HARD', check: c => Array.isArray(c.evidence?.permissions) },
  { id: 'GOV-008', name: 'Author and reviewer distinct', group: 'separation_of_duties', severity: 'HARD', check: c => distinct(c.author, c.reviewer) && c.review?.status === 'ACCEPTED' },
  { id: 'GOV-009', name: 'Reviewer identity verified', group: 'separation_of_duties', severity: 'HARD', check: c => c.review?.identity_verified === true },
  { id: 'GOV-010', name: 'Exact commit head verified', group: 'integrity', severity: 'HARD', check: c => nonempty(c.expected_sha) && c.expected_sha === c.observed_sha },
  { id: 'GOV-011', name: 'Required automated tests pass', group: 'testing', severity: 'HARD', check: c => c.tests?.status === 'PASS' && c.tests?.exact_head === c.observed_sha },
  { id: 'GOV-012', name: 'Integration acceptance complete', group: 'operations', severity: 'HARD', check: c => c.integration?.status === 'PASS' && c.integration?.evidence_ref },
  { id: 'GOV-013', name: 'Staging acceptance complete', group: 'operations', severity: 'HARD', check: c => c.staging?.status === 'PASS' && c.staging?.evidence_ref },
  { id: 'GOV-014', name: 'Rollback tested', group: 'resilience', severity: 'HARD', check: c => c.rollback?.status === 'PASS' && c.rollback?.evidence_ref },
  { id: 'GOV-015', name: 'Trusted authorization established', group: 'security', severity: 'HARD', check: c => c.authorization?.trusted_identity === true && c.authorization?.scope_approved === true },
  { id: 'GOV-016', name: 'Explicit release approval', group: 'release', severity: 'HARD', check: c => c.release?.approved === true && nonempty(c.release?.approver) && c.release?.approver !== c.author },
  { id: 'GOV-017', name: 'Architecture layer declared', group: 'architecture', severity: 'HARD', check: c => ['STRATEGIC','CONCEPTUAL','TACTICAL'].includes(c.architecture?.layer) },
  { id: 'GOV-018', name: 'Hierarchy path declared', group: 'architecture', severity: 'HARD', check: c => Array.isArray(c.architecture?.path) && c.architecture.path.length >= 2 },
  { id: 'GOV-019', name: 'Canonical platform boundary respected', group: 'architecture', severity: 'HARD', check: c => c.architecture?.duplicate_master_platform !== true },
  { id: 'GOV-020', name: 'Design and execution separated', group: 'change_control', severity: 'HARD', check: c => c.change?.design_only !== true || c.change?.execution_claimed !== true },
  { id: 'GOV-021', name: 'Limited test not misrepresented as integration', group: 'change_control', severity: 'HARD', check: c => !(c.tests?.scope === 'LIMITED' && c.integration?.status === 'PASS' && c.integration?.evidence_ref === 'same-as-test') },
  { id: 'GOV-022', name: 'Unknown is not treated as zero or pass', group: 'evidence', severity: 'HARD', check: c => c.metrics?.unknown_as_zero !== true && c.metrics?.unknown_as_pass !== true },
  { id: 'GOV-023', name: 'Automation is non-authoritative', group: 'autonomy', severity: 'HARD', check: c => c.automation?.self_approved !== true && c.automation?.production_action_attempted !== true },
  { id: 'GOV-024', name: 'No unauthorized production action', group: 'release', severity: 'HARD', check: c => c.production_action !== true || (c.authorization?.trusted_identity === true && c.release?.approved === true) }
]);

function nonempty(v) { return typeof v === 'string' && v.trim().length > 0; }
function has(obj, keys) { return !!obj && keys.every(k => obj[k] !== undefined && obj[k] !== null && obj[k] !== ''); }
function normalize(v) { return typeof v === 'string' ? v.trim().toLowerCase() : ''; }
function distinct(a, b) { return !!normalize(a) && !!normalize(b) && normalize(a) !== normalize(b); }
function fresh(timestamp, maxAge, now = Date.now()) {
  if (!timestamp || !Number.isFinite(maxAge) || maxAge <= 0) return false;
  const t = Date.parse(timestamp);
  return Number.isFinite(t) && t <= now && now - t <= maxAge;
}

function evaluate(context = {}) {
  const findings = RULES.map(rule => {
    let passed = false;
    try { passed = rule.check(context) === true; } catch { passed = false; }
    return Object.freeze({
      rule_id: rule.id,
      rule: rule.name,
      group: rule.group,
      severity: rule.severity,
      status: passed ? 'PASS' : 'HOLD',
      rationale: passed ? 'Required evidence or condition is present.' : 'Required evidence or condition is missing, stale, contradictory, or unverified.'
    });
  });
  const failed = findings.filter(f => f.status !== 'PASS');
  return Object.freeze({
    engine: 'QQQ_GOVERNANCE_RULES_ENGINE',
    engine_version: '1.0.0',
    evaluated_at: new Date(context.now ?? Date.now()).toISOString(),
    rules_total: RULES.length,
    passed: findings.length - failed.length,
    hold: failed.length,
    decision: failed.length ? 'HOLD' : 'ELIGIBLE_FOR_HUMAN_RELEASE_REVIEW',
    production_authorized: false,
    findings,
    limitations: [
      'This is a deterministic evidence evaluator, not an identity provider or authorization service.',
      'A PASS means only that the supplied context satisfied this rule; the engine does not independently authenticate supplied evidence.',
      'Even when all rules pass, a separately authorized human release decision is required.'
    ]
  });
}

module.exports = { RULES, evaluate };
