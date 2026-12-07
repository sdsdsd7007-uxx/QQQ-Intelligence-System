-- AIOS governed decision and wisdom layer. Additive PostgreSQL migration.
BEGIN;
CREATE TABLE IF NOT EXISTS aios_control_objectives (
 objective_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), objective_key TEXT UNIQUE NOT NULL,
 objective_name TEXT NOT NULL, owner TEXT NOT NULL,
 target_coverage NUMERIC(5,2) NOT NULL DEFAULT 100 CHECK(target_coverage BETWEEN 0 AND 100),
 target_residual_risk NUMERIC(8,2) NOT NULL DEFAULT 5 CHECK(target_residual_risk>=0),
 target_fitness NUMERIC(5,2) NOT NULL DEFAULT 95 CHECK(target_fitness BETWEEN 0 AND 100),
 business_impact TEXT NOT NULL DEFAULT 'UNASSESSED',
 status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','PAUSED','RETIRED')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS aios_objective_controls (
 objective_id UUID NOT NULL REFERENCES aios_control_objectives(objective_id) ON DELETE RESTRICT,
 control_id UUID NOT NULL REFERENCES aios_security_controls(control_id) ON DELETE RESTRICT,
 PRIMARY KEY(objective_id,control_id)
);
CREATE TABLE IF NOT EXISTS aios_control_effectiveness (
 effectiveness_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 control_id UUID NOT NULL REFERENCES aios_security_controls(control_id) ON DELETE RESTRICT,
 tested_at TIMESTAMPTZ NOT NULL, valid_until TIMESTAMPTZ NOT NULL,
 success_rate NUMERIC(5,2) NOT NULL CHECK(success_rate BETWEEN 0 AND 100),
 false_positive_rate NUMERIC(5,2) CHECK(false_positive_rate BETWEEN 0 AND 100),
 false_negative_rate NUMERIC(5,2) CHECK(false_negative_rate BETWEEN 0 AND 100),
 sample_size INTEGER NOT NULL CHECK(sample_size>=0), evidence_ref TEXT,
 evidence_sha256 TEXT CHECK(evidence_sha256 IS NULL OR evidence_sha256 ~ '^[0-9a-f]{64}$'),
 reviewer TEXT NOT NULL, CHECK(valid_until>tested_at)
);
CREATE INDEX IF NOT EXISTS ix_aios_effectiveness_latest ON aios_control_effectiveness(control_id,tested_at DESC);
CREATE TABLE IF NOT EXISTS aios_trust_boundaries (
 boundary_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), boundary_key TEXT UNIQUE NOT NULL,
 source_zone TEXT NOT NULL, target_zone TEXT NOT NULL, authenticated BOOLEAN, authorized BOOLEAN,
 encrypted BOOLEAN, logged BOOLEAN, owner TEXT NOT NULL, checked_at TIMESTAMPTZ, valid_until TIMESTAMPTZ,
 evidence_ref TEXT, evidence_sha256 TEXT CHECK(evidence_sha256 IS NULL OR evidence_sha256 ~ '^[0-9a-f]{64}$'),
 CHECK(valid_until IS NULL OR checked_at IS NULL OR valid_until>checked_at)
);
CREATE TABLE IF NOT EXISTS aios_event_integrity_checks (
 event_check_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), source_name TEXT NOT NULL,
 window_start TIMESTAMPTZ NOT NULL, window_end TIMESTAMPTZ NOT NULL,
 events_created BIGINT NOT NULL CHECK(events_created>=0), events_signed BIGINT NOT NULL CHECK(events_signed>=0),
 events_verified BIGINT NOT NULL CHECK(events_verified>=0), events_failed BIGINT NOT NULL CHECK(events_failed>=0),
 hash_chain_breaks BIGINT NOT NULL CHECK(hash_chain_breaks>=0), evidence_ref TEXT NOT NULL,
 evidence_sha256 TEXT NOT NULL CHECK(evidence_sha256 ~ '^[0-9a-f]{64}$'), verified_by TEXT NOT NULL,
 CHECK(window_end>window_start), CHECK(events_signed<=events_created), CHECK(events_verified<=events_signed)
);
CREATE TABLE IF NOT EXISTS aios_recovery_tests (
 recovery_test_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), service_name TEXT NOT NULL,
 tested_at TIMESTAMPTZ NOT NULL, test_type TEXT NOT NULL CHECK(test_type IN ('BACKUP_VERIFICATION','RESTORE_TEST','FAILOVER_TEST')),
 result TEXT NOT NULL CHECK(result IN ('PASS','FAIL','ERROR')),
 achieved_rto_seconds NUMERIC(12,2), achieved_rpo_seconds NUMERIC(12,2),
 target_rto_seconds NUMERIC(12,2), target_rpo_seconds NUMERIC(12,2),
 evidence_ref TEXT NOT NULL, evidence_sha256 TEXT NOT NULL CHECK(evidence_sha256 ~ '^[0-9a-f]{64}$'), reviewer TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS aios_fitness_measurements (
 measurement_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 dimension TEXT NOT NULL CHECK(dimension IN ('RELIABILITY','RESILIENCE','GOVERNANCE','OBSERVABILITY','RECOVERY','COMPLIANCE','COST_EFFICIENCY','VALUE_CREATION')),
 score NUMERIC(5,2) NOT NULL CHECK(score BETWEEN 0 AND 100),
 measured_at TIMESTAMPTZ NOT NULL, valid_until TIMESTAMPTZ NOT NULL, source_name TEXT NOT NULL,
 evidence_ref TEXT NOT NULL, evidence_sha256 TEXT NOT NULL CHECK(evidence_sha256 ~ '^[0-9a-f]{64}$'),
 reviewer TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('VERIFIED','PROVISIONAL','REJECTED')),
 CHECK(valid_until>measured_at)
);
CREATE INDEX IF NOT EXISTS ix_aios_fitness_measurements_latest ON aios_fitness_measurements(dimension,measured_at DESC);
CREATE TABLE IF NOT EXISTS aios_wisdom_assessments (
 assessment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), threat_id UUID NOT NULL REFERENCES aios_threats(threat_id) ON DELETE RESTRICT,
 proposed_action TEXT NOT NULL, benefit_score NUMERIC(5,2) NOT NULL CHECK(benefit_score BETWEEN 0 AND 100),
 confidence_score NUMERIC(5,2) NOT NULL CHECK(confidence_score BETWEEN 0 AND 100),
 reversibility_score NUMERIC(5,2) NOT NULL CHECK(reversibility_score BETWEEN 0 AND 100),
 risk_score NUMERIC(5,2) NOT NULL CHECK(risk_score BETWEEN 0 AND 100),
 cost_score NUMERIC(5,2) NOT NULL CHECK(cost_score BETWEEN 0 AND 100),
 assessed_at TIMESTAMPTZ NOT NULL DEFAULT now(), expires_at TIMESTAMPTZ NOT NULL,
 evidence_ref TEXT NOT NULL, evidence_sha256 TEXT NOT NULL CHECK(evidence_sha256 ~ '^[0-9a-f]{64}$'),
 reviewer TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('PROPOSED','REVIEWED','APPROVED','REJECTED','EXPIRED')),
 CHECK(expires_at>assessed_at)
);
CREATE TABLE IF NOT EXISTS aios_decisions (
 decision_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 assessment_id UUID NOT NULL REFERENCES aios_wisdom_assessments(assessment_id) ON DELETE RESTRICT,
 decision TEXT NOT NULL CHECK(decision IN ('APPROVE','REJECT','DEFER')),
 decision_owner TEXT NOT NULL, independent_reviewer TEXT NOT NULL, rationale TEXT NOT NULL,
 decided_at TIMESTAMPTZ NOT NULL DEFAULT now(), CHECK(decision_owner<>independent_reviewer)
);
CREATE TABLE IF NOT EXISTS aios_dependencies (
 dependency_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), source_component TEXT NOT NULL,
 target_component TEXT NOT NULL, critical BOOLEAN NOT NULL DEFAULT FALSE,
 single_point_of_failure BOOLEAN NOT NULL DEFAULT FALSE, owner TEXT NOT NULL, evidence_ref TEXT,
 UNIQUE(source_component,target_component), CHECK(source_component<>target_component)
);
CREATE TABLE IF NOT EXISTS aios_improvement_items (
 improvement_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), improvement_key TEXT UNIQUE NOT NULL,
 title TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('GAP','PROPOSED','APPROVED','IMPLEMENTED','VALIDATED','REJECTED')),
 owner TEXT NOT NULL, approver TEXT, opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 implemented_at TIMESTAMPTZ, validated_at TIMESTAMPTZ, outcome_success BOOLEAN,
 evidence_ref TEXT, evidence_sha256 TEXT CHECK(evidence_sha256 IS NULL OR evidence_sha256 ~ '^[0-9a-f]{64}$'),
 CHECK(validated_at IS NULL OR implemented_at IS NOT NULL)
);
CREATE OR REPLACE VIEW v_aios_effective_controls AS
SELECT c.control_id,c.control_key,c.control_name,c.control_domain,e.tested_at,e.valid_until,e.success_rate,
 e.false_positive_rate,e.false_negative_rate,e.sample_size,
 (c.enabled AND e.success_rate IS NOT NULL AND e.valid_until>now() AND e.evidence_ref IS NOT NULL
  AND e.evidence_sha256 IS NOT NULL AND e.reviewer IS NOT NULL AND e.sample_size>0) AS effectiveness_verified
FROM aios_security_controls c LEFT JOIN LATERAL
 (SELECT x.* FROM aios_control_effectiveness x WHERE x.control_id=c.control_id
  ORDER BY x.tested_at DESC,x.effectiveness_id DESC LIMIT 1) e ON TRUE;
CREATE OR REPLACE VIEW v_aios_objective_status AS
SELECT o.objective_id,o.objective_key,o.objective_name,o.owner,o.business_impact,o.target_coverage,o.target_residual_risk,o.target_fitness,
 COUNT(oc.control_id) mapped_controls,COUNT(oc.control_id) FILTER(WHERE cv.validated) validated_controls,
 COALESCE(ROUND(100.0*COUNT(oc.control_id) FILTER(WHERE cv.validated)/NULLIF(COUNT(oc.control_id),0),2),0) actual_coverage_pct,
 CASE WHEN COUNT(oc.control_id)=0 THEN 'UNMAPPED'
 WHEN 100.0*COUNT(oc.control_id) FILTER(WHERE cv.validated)/COUNT(oc.control_id)>=o.target_coverage THEN 'TARGET_MET' ELSE 'GAP' END objective_state
FROM aios_control_objectives o LEFT JOIN aios_objective_controls oc USING(objective_id)
LEFT JOIN v_aios_control_validation cv USING(control_id) WHERE o.status='ACTIVE' GROUP BY o.objective_id;
CREATE OR REPLACE VIEW v_aios_trust_boundary_coverage AS
SELECT COUNT(*) total_boundaries,
 COUNT(*) FILTER(WHERE authenticated IS TRUE AND authorized IS TRUE AND encrypted IS TRUE AND logged IS TRUE
 AND checked_at IS NOT NULL AND valid_until>now() AND evidence_ref IS NOT NULL AND evidence_sha256 IS NOT NULL) protected_boundaries,
 COUNT(*) FILTER(WHERE authenticated IS DISTINCT FROM TRUE OR authorized IS DISTINCT FROM TRUE OR encrypted IS DISTINCT FROM TRUE
 OR logged IS DISTINCT FROM TRUE OR checked_at IS NULL OR valid_until IS NULL OR valid_until<=now()
 OR evidence_ref IS NULL OR evidence_sha256 IS NULL) unprotected_or_unknown,
 ROUND(100.0*COUNT(*) FILTER(WHERE authenticated IS TRUE AND authorized IS TRUE AND encrypted IS TRUE AND logged IS TRUE
 AND checked_at IS NOT NULL AND valid_until>now() AND evidence_ref IS NOT NULL AND evidence_sha256 IS NOT NULL)/NULLIF(COUNT(*),0),2) coverage_pct
FROM aios_trust_boundaries;
CREATE OR REPLACE VIEW v_aios_event_integrity AS
SELECT SUM(events_created) events_created,SUM(events_signed) events_signed,SUM(events_verified) events_verified,
 SUM(events_failed) events_failed,SUM(hash_chain_breaks) hash_chain_breaks,
 ROUND(100.0*SUM(events_signed)/NULLIF(SUM(events_created),0),2) signed_pct,
 ROUND(100.0*SUM(events_verified)/NULLIF(SUM(events_signed),0),2) verified_pct,
 CASE WHEN COUNT(*)=0 OR COALESCE(SUM(events_created),0)=0 THEN 'UNKNOWN_NO_EVENT_DATA'
 WHEN SUM(events_failed)>0 OR SUM(hash_chain_breaks)>0 OR SUM(events_created)<>SUM(events_signed)
 OR SUM(events_signed)<>SUM(events_verified) THEN 'FAIL' ELSE 'PASS' END integrity_state
FROM aios_event_integrity_checks;
CREATE OR REPLACE VIEW v_aios_recovery_readiness AS
SELECT COUNT(*) FILTER(WHERE test_type='BACKUP_VERIFICATION') backup_tests,
 COUNT(*) FILTER(WHERE test_type='RESTORE_TEST') restore_tests,
 COUNT(*) FILTER(WHERE result='PASS') passed_tests,COUNT(*) FILTER(WHERE result<>'PASS') failed_tests,
 CASE WHEN COUNT(*)=0 THEN NULL ELSE ROUND(100.0*COUNT(*) FILTER(WHERE result='PASS')/COUNT(*),2) END readiness_pct,
 CASE WHEN COUNT(*)=0 THEN 'UNKNOWN_NOT_CONNECTED' WHEN COUNT(*) FILTER(WHERE result<>'PASS')>0 THEN 'FAIL' ELSE 'PASS' END readiness_state
FROM aios_recovery_tests;
CREATE OR REPLACE VIEW v_aios_systemic_risk AS
SELECT CASE WHEN COUNT(*)=0 THEN NULL ELSE COUNT(*) FILTER(WHERE critical) END critical_dependency_count,
 CASE WHEN COUNT(*)=0 THEN NULL ELSE COUNT(*) FILTER(WHERE single_point_of_failure) END single_points_of_failure,
 COUNT(*) total_dependencies,
 CASE WHEN COUNT(*)=0 THEN 'UNKNOWN_NOT_CONNECTED' ELSE 'MEASURED' END data_state
FROM aios_dependencies;
CREATE OR REPLACE VIEW v_aios_improvement_performance AS
SELECT COUNT(*) FILTER(WHERE status='GAP') open_gaps,COUNT(*) FILTER(WHERE status='PROPOSED') proposals,
 COUNT(*) FILTER(WHERE status='APPROVED') approved_items,COUNT(*) FILTER(WHERE status='IMPLEMENTED') implemented_items,
 COUNT(*) FILTER(WHERE status='VALIDATED') validated_items,
 ROUND(100.0*COUNT(*) FILTER(WHERE status='VALIDATED' AND outcome_success IS TRUE)
 /NULLIF(COUNT(*) FILTER(WHERE status='VALIDATED'),0),2) success_rate_pct
FROM aios_improvement_items;
CREATE OR REPLACE VIEW v_aios_wise_actions AS
SELECT w.assessment_id,w.threat_id,t.threat_name,w.proposed_action,w.benefit_score,w.confidence_score,
 w.reversibility_score,w.risk_score,w.cost_score,
 LEAST(100,ROUND((w.benefit_score/100.0)*(w.confidence_score/100.0)*(w.reversibility_score/100.0)
 /GREATEST((w.risk_score/100.0)*(w.cost_score/100.0),0.01)*100,2)) wisdom_score,
 w.status,w.expires_at,
 CASE WHEN w.expires_at<=now() THEN 'EXPIRED' WHEN w.status<>'APPROVED' THEN 'REVIEW_REQUIRED'
 WHEN latest.decision IS DISTINCT FROM 'APPROVE' THEN 'NO_CURRENT_APPROVAL' ELSE 'HUMAN_APPROVED' END decision_state
FROM aios_wisdom_assessments w JOIN aios_threats t USING(threat_id)
LEFT JOIN LATERAL (SELECT d.decision FROM aios_decisions d WHERE d.assessment_id=w.assessment_id
 ORDER BY d.decided_at DESC,d.decision_id DESC LIMIT 1) latest ON TRUE;
CREATE OR REPLACE VIEW v_aios_fitness_index AS
WITH sec AS (
 SELECT AVG(score) score FROM (SELECT c.control_domain,
 100.0*COUNT(*) FILTER(WHERE cv.validated)/NULLIF(COUNT(*),0) score
 FROM aios_security_controls c JOIN v_aios_control_validation cv USING(control_id) GROUP BY c.control_domain) z
), gate AS (
 SELECT COUNT(*) FILTER(WHERE c.criticality='CRITICAL' AND NOT cv.validated) failed_critical_controls
 FROM aios_security_controls c JOIN v_aios_control_validation cv USING(control_id)
), dims AS (
 SELECT DISTINCT ON (dimension) dimension,score FROM aios_fitness_measurements
 WHERE status='VERIFIED' AND valid_until>now() ORDER BY dimension,measured_at DESC,measurement_id DESC
), weighted AS (
 SELECT 'SECURITY' dimension,sec.score,1.25::numeric weight FROM sec
 UNION ALL SELECT dimension,score,
 CASE dimension WHEN 'RELIABILITY' THEN 1.25 WHEN 'RESILIENCE' THEN 1.25
 WHEN 'GOVERNANCE' THEN 1.25 WHEN 'OBSERVABILITY' THEN 1.0 WHEN 'RECOVERY' THEN 1.25
 WHEN 'COMPLIANCE' THEN 1.0 WHEN 'COST_EFFICIENCY' THEN 0.75 WHEN 'VALUE_CREATION' THEN 1.0 END
 FROM dims
), summary AS (
 SELECT COUNT(*) FILTER(WHERE dimension<>'SECURITY') measured_dimensions,
 COUNT(*) FILTER(WHERE score IS NOT NULL) scored_dimensions,SUM(score*weight)/NULLIF(SUM(weight),0) weighted_score
 FROM weighted
)
SELECT ROUND(sec.score,2) security_fitness,gate.failed_critical_controls,summary.measured_dimensions,summary.scored_dimensions,
 CASE WHEN summary.measured_dimensions<8 OR summary.scored_dimensions<9 OR gate.failed_critical_controls>0
 THEN NULL ELSE ROUND(summary.weighted_score,2) END aios_fitness_index,
 CASE WHEN gate.failed_critical_controls>0 THEN 'CRITICAL_HOLD'
 WHEN summary.measured_dimensions<8 OR summary.scored_dimensions<9 THEN 'UNKNOWN_INCOMPLETE_EVIDENCE'
 WHEN summary.weighted_score>=95 THEN 'TARGET_MET' WHEN summary.weighted_score>=85 THEN 'WATCH'
 ELSE 'IMPROVEMENT_REQUIRED' END fitness_state
FROM sec CROSS JOIN gate CROSS JOIN summary;
COMMIT;
