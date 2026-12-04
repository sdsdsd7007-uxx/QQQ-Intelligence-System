-- DGAP (Digital Governance & Assurance Platform) assurance, digital-twin and KPI layer.
-- Additive PostgreSQL migration. Apply after migrations 001-003 in a disposable staging database first.
BEGIN;

-- 1) Assurance claims: falsifiable, scoped statements with an accountable owner.
CREATE TABLE IF NOT EXISTS aios_assurance_claims (
 claim_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 claim_key TEXT NOT NULL UNIQUE,
 claim_name TEXT NOT NULL,
 claim_category TEXT NOT NULL,
 objective_id UUID REFERENCES aios_control_objectives(objective_id) ON DELETE RESTRICT,
 statement TEXT NOT NULL,
 owner TEXT NOT NULL,
 environment TEXT NOT NULL DEFAULT 'UNSPECIFIED',
 criticality TEXT NOT NULL CHECK(criticality IN ('LOW','MEDIUM','HIGH','CRITICAL')),
 status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','ACTIVE','VERIFIED','FAILED','EXPIRED','RETIRED')),
 valid_from TIMESTAMPTZ NOT NULL DEFAULT now(),
 valid_until TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK(valid_until IS NULL OR valid_until>valid_from)
);
CREATE INDEX IF NOT EXISTS ix_dgap_claim_status_category ON aios_assurance_claims(status,claim_category,criticality);
CREATE INDEX IF NOT EXISTS ix_dgap_claim_objective ON aios_assurance_claims(objective_id) WHERE objective_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_dgap_claim_created_brin ON aios_assurance_claims USING BRIN(created_at);

-- 2) Explicit graph edges: no ambiguous polymorphic foreign keys.
CREATE TABLE IF NOT EXISTS aios_assurance_claim_controls (
 claim_id UUID NOT NULL REFERENCES aios_assurance_claims(claim_id) ON DELETE RESTRICT,
 control_id UUID NOT NULL REFERENCES aios_security_controls(control_id) ON DELETE RESTRICT,
 relationship TEXT NOT NULL DEFAULT 'SUPPORTS' CHECK(relationship IN ('SUPPORTS','REQUIRES','MONITORS')),
 PRIMARY KEY(claim_id,control_id,relationship)
);
CREATE INDEX IF NOT EXISTS ix_dgap_claim_controls_control ON aios_assurance_claim_controls(control_id,claim_id);
CREATE TABLE IF NOT EXISTS aios_assurance_claim_threats (
 claim_id UUID NOT NULL REFERENCES aios_assurance_claims(claim_id) ON DELETE RESTRICT,
 threat_id UUID NOT NULL REFERENCES aios_threats(threat_id) ON DELETE RESTRICT,
 relationship TEXT NOT NULL DEFAULT 'MITIGATES' CHECK(relationship IN ('MITIGATES','MEASURES','ACCEPTS')),
 PRIMARY KEY(claim_id,threat_id,relationship)
);
CREATE INDEX IF NOT EXISTS ix_dgap_claim_threats_threat ON aios_assurance_claim_threats(threat_id,claim_id);

-- 3) Evidence catalogue. Hash is metadata until independently recomputed against immutable bytes.
CREATE TABLE IF NOT EXISTS aios_assurance_evidence (
 evidence_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 evidence_key TEXT NOT NULL UNIQUE,
 source_type TEXT NOT NULL,
 source_reference TEXT NOT NULL,
 checksum_sha256 TEXT NOT NULL CHECK(checksum_sha256 ~ '^[0-9a-f]{64}$'),
 confidence_score NUMERIC(5,2) NOT NULL CHECK(confidence_score BETWEEN 0 AND 100),
 captured_at TIMESTAMPTZ NOT NULL,
 received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 valid_until TIMESTAMPTZ,
 integrity_status TEXT NOT NULL DEFAULT 'UNVERIFIED' CHECK(integrity_status IN ('UNVERIFIED','VERIFIED','FAILED','EXPIRED')),
 verifier TEXT,
 verified_at TIMESTAMPTZ,
 environment TEXT NOT NULL DEFAULT 'UNSPECIFIED',
 metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
 CHECK(valid_until IS NULL OR valid_until>captured_at),
 CHECK((integrity_status='VERIFIED' AND verifier IS NOT NULL AND verified_at IS NOT NULL) OR integrity_status<>'VERIFIED')
);
CREATE INDEX IF NOT EXISTS ix_dgap_evidence_integrity_time ON aios_assurance_evidence(integrity_status,captured_at DESC);
CREATE INDEX IF NOT EXISTS ix_dgap_evidence_metadata_gin ON aios_assurance_evidence USING GIN(metadata);
CREATE INDEX IF NOT EXISTS ix_dgap_evidence_captured_brin ON aios_assurance_evidence USING BRIN(captured_at);
CREATE TABLE IF NOT EXISTS aios_assurance_claim_evidence (
 claim_id UUID NOT NULL REFERENCES aios_assurance_claims(claim_id) ON DELETE RESTRICT,
 evidence_id UUID NOT NULL REFERENCES aios_assurance_evidence(evidence_id) ON DELETE RESTRICT,
 relevance TEXT NOT NULL DEFAULT 'PRIMARY' CHECK(relevance IN ('PRIMARY','CORROBORATING','CONTEXT')),
 PRIMARY KEY(claim_id,evidence_id)
);
CREATE INDEX IF NOT EXISTS ix_dgap_claim_evidence_evidence ON aios_assurance_claim_evidence(evidence_id,claim_id);

-- 4) Repeatable tests and immutable execution results.
CREATE TABLE IF NOT EXISTS aios_assurance_tests (
 test_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 test_key TEXT NOT NULL UNIQUE,
 test_name TEXT NOT NULL,
 test_type TEXT NOT NULL,
 automated BOOLEAN NOT NULL DEFAULT FALSE,
 execution_frequency TEXT NOT NULL DEFAULT 'ON_DEMAND',
 expected_result TEXT NOT NULL,
 owner TEXT NOT NULL,
 enabled BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS aios_assurance_claim_tests (
 claim_id UUID NOT NULL REFERENCES aios_assurance_claims(claim_id) ON DELETE RESTRICT,
 test_id UUID NOT NULL REFERENCES aios_assurance_tests(test_id) ON DELETE RESTRICT,
 required BOOLEAN NOT NULL DEFAULT TRUE,
 PRIMARY KEY(claim_id,test_id)
);
CREATE INDEX IF NOT EXISTS ix_dgap_claim_tests_test ON aios_assurance_claim_tests(test_id,claim_id);
CREATE TABLE IF NOT EXISTS aios_assurance_results (
 result_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 test_id UUID NOT NULL REFERENCES aios_assurance_tests(test_id) ON DELETE RESTRICT,
 claim_id UUID NOT NULL REFERENCES aios_assurance_claims(claim_id) ON DELETE RESTRICT,
 status TEXT NOT NULL CHECK(status IN ('VERIFIED','FAILED','INCONCLUSIVE','NOT_RUN')),
 confidence_score NUMERIC(5,2) NOT NULL CHECK(confidence_score BETWEEN 0 AND 100),
 execution_time TIMESTAMPTZ NOT NULL,
 valid_until TIMESTAMPTZ,
 findings JSONB NOT NULL DEFAULT '{}'::jsonb,
 evidence_count INTEGER NOT NULL DEFAULT 0 CHECK(evidence_count>=0),
 validator TEXT NOT NULL,
 independent_reviewer TEXT,
 CHECK(valid_until IS NULL OR valid_until>execution_time),
 CHECK(independent_reviewer IS NULL OR independent_reviewer<>validator)
);
CREATE INDEX IF NOT EXISTS ix_dgap_results_claim_latest ON aios_assurance_results(claim_id,execution_time DESC,result_id DESC);
CREATE INDEX IF NOT EXISTS ix_dgap_results_test_latest ON aios_assurance_results(test_id,execution_time DESC);
CREATE INDEX IF NOT EXISTS ix_dgap_results_findings_gin ON aios_assurance_results USING GIN(findings);
CREATE INDEX IF NOT EXISTS ix_dgap_results_execution_brin ON aios_assurance_results USING BRIN(execution_time);

-- 5) Independent trust assessments and dimensions.
CREATE TABLE IF NOT EXISTS aios_trust_assessments (
 assessment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 scope_key TEXT NOT NULL,
 environment TEXT NOT NULL DEFAULT 'UNSPECIFIED',
 trust_score NUMERIC(5,2) CHECK(trust_score BETWEEN 0 AND 100),
 confidence_score NUMERIC(5,2) NOT NULL CHECK(confidence_score BETWEEN 0 AND 100),
 evidence_count INTEGER NOT NULL CHECK(evidence_count>=0),
 integrity_score NUMERIC(5,2) CHECK(integrity_score BETWEEN 0 AND 100),
 availability_score NUMERIC(5,2) CHECK(availability_score BETWEEN 0 AND 100),
 reliability_score NUMERIC(5,2) CHECK(reliability_score BETWEEN 0 AND 100),
 security_score NUMERIC(5,2) CHECK(security_score BETWEEN 0 AND 100),
 compliance_score NUMERIC(5,2) CHECK(compliance_score BETWEEN 0 AND 100),
 auditability_score NUMERIC(5,2) CHECK(auditability_score BETWEEN 0 AND 100),
 calculated_at TIMESTAMPTZ NOT NULL,
 valid_until TIMESTAMPTZ NOT NULL,
 assessor TEXT NOT NULL,
 evidence_ref TEXT NOT NULL,
 evidence_sha256 TEXT NOT NULL CHECK(evidence_sha256 ~ '^[0-9a-f]{64}$'),
 CHECK(valid_until>calculated_at)
);
CREATE INDEX IF NOT EXISTS ix_dgap_trust_scope_latest ON aios_trust_assessments(scope_key,environment,calculated_at DESC);
CREATE INDEX IF NOT EXISTS ix_dgap_trust_calculated_brin ON aios_trust_assessments USING BRIN(calculated_at);

-- 6) Digital twin: explicit nodes, typed edges, versioned state snapshots and impact scope.
CREATE TABLE IF NOT EXISTS aios_system_nodes (
 node_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 node_key TEXT NOT NULL UNIQUE,
 node_type TEXT NOT NULL CHECK(node_type IN ('SERVICE','WORKER','DATABASE','QUEUE','POLICY','CONTROL','DATASET','EXTERNAL_SYSTEM','BUSINESS_CAPABILITY','OBJECTIVE')),
 display_name TEXT NOT NULL,
 owner TEXT NOT NULL,
 environment TEXT NOT NULL DEFAULT 'UNSPECIFIED',
 criticality TEXT NOT NULL CHECK(criticality IN ('LOW','MEDIUM','HIGH','CRITICAL')),
 lifecycle_state TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(lifecycle_state IN ('PLANNED','ACTIVE','DEGRADED','DISABLED','RETIRED')),
 version TEXT NOT NULL,
 metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_dgap_nodes_type_state ON aios_system_nodes(node_type,lifecycle_state,criticality);
CREATE INDEX IF NOT EXISTS ix_dgap_nodes_metadata_gin ON aios_system_nodes USING GIN(metadata);
CREATE TABLE IF NOT EXISTS aios_system_dependencies (
 dependency_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 source_node_id UUID NOT NULL REFERENCES aios_system_nodes(node_id) ON DELETE RESTRICT,
 target_node_id UUID NOT NULL REFERENCES aios_system_nodes(node_id) ON DELETE RESTRICT,
 dependency_type TEXT NOT NULL CHECK(dependency_type IN ('CALLS','STORES_IN','AUTHENTICATES_WITH','GOVERNED_BY','PRODUCES','CONSUMES','BACKS_UP','DEPENDS_ON')),
 critical BOOLEAN NOT NULL DEFAULT FALSE,
 single_point_of_failure BOOLEAN NOT NULL DEFAULT FALSE,
 impact_weight NUMERIC(6,3) NOT NULL DEFAULT 1 CHECK(impact_weight>0 AND impact_weight<=100),
 owner TEXT NOT NULL,
 valid_from TIMESTAMPTZ NOT NULL DEFAULT now(),
 valid_until TIMESTAMPTZ,
 evidence_id UUID REFERENCES aios_assurance_evidence(evidence_id) ON DELETE RESTRICT,
 UNIQUE(source_node_id,target_node_id,dependency_type),
 CHECK(source_node_id<>target_node_id),
 CHECK(valid_until IS NULL OR valid_until>valid_from)
);
CREATE INDEX IF NOT EXISTS ix_dgap_dependencies_target ON aios_system_dependencies(target_node_id,critical);
CREATE INDEX IF NOT EXISTS ix_dgap_dependencies_source ON aios_system_dependencies(source_node_id,critical);
CREATE TABLE IF NOT EXISTS aios_system_node_snapshots (
 snapshot_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 node_id UUID NOT NULL REFERENCES aios_system_nodes(node_id) ON DELETE RESTRICT,
 observed_at TIMESTAMPTZ NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('HEALTHY','DEGRADED','UNAVAILABLE','UNKNOWN')),
 version TEXT NOT NULL,
 metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
 evidence_id UUID REFERENCES aios_assurance_evidence(evidence_id) ON DELETE RESTRICT,
 UNIQUE(node_id,observed_at)
);
CREATE INDEX IF NOT EXISTS ix_dgap_node_snapshots_latest ON aios_system_node_snapshots(node_id,observed_at DESC);
CREATE INDEX IF NOT EXISTS ix_dgap_node_snapshots_metrics_gin ON aios_system_node_snapshots USING GIN(metrics);
CREATE INDEX IF NOT EXISTS ix_dgap_node_snapshots_time_brin ON aios_system_node_snapshots USING BRIN(observed_at);

-- 7) Outcomes, decisions and policy-to-objective relationships.
CREATE TABLE IF NOT EXISTS aios_governance_policies (
 policy_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 policy_key TEXT NOT NULL UNIQUE,
 policy_name TEXT NOT NULL,
 policy_version TEXT NOT NULL,
 owner TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('DRAFT','ACTIVE','UNDER_REVIEW','RETIRED')),
 effective_from TIMESTAMPTZ NOT NULL,
 effective_until TIMESTAMPTZ,
 policy_reference TEXT NOT NULL,
 CHECK(effective_until IS NULL OR effective_until>effective_from)
);
CREATE TABLE IF NOT EXISTS aios_policy_objectives (
 policy_id UUID NOT NULL REFERENCES aios_governance_policies(policy_id) ON DELETE RESTRICT,
 objective_id UUID NOT NULL REFERENCES aios_control_objectives(objective_id) ON DELETE RESTRICT,
 PRIMARY KEY(policy_id,objective_id)
);
CREATE INDEX IF NOT EXISTS ix_dgap_policy_objectives_objective ON aios_policy_objectives(objective_id,policy_id);
CREATE TABLE IF NOT EXISTS aios_decision_outcomes (
 outcome_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 decision_id UUID NOT NULL REFERENCES aios_decisions(decision_id) ON DELETE RESTRICT,
 objective_id UUID REFERENCES aios_control_objectives(objective_id) ON DELETE RESTRICT,
 outcome_name TEXT NOT NULL,
 expected_value NUMERIC(18,4) NOT NULL,
 actual_value NUMERIC(18,4),
 unit TEXT NOT NULL,
 direction TEXT NOT NULL CHECK(direction IN ('HIGHER_IS_BETTER','LOWER_IS_BETTER','TARGET_RANGE')),
 target_lower NUMERIC(18,4),
 target_upper NUMERIC(18,4),
 observed_at TIMESTAMPTZ,
 evidence_id UUID REFERENCES aios_assurance_evidence(evidence_id) ON DELETE RESTRICT,
 CHECK(target_lower IS NULL OR target_upper IS NULL OR target_lower<=target_upper)
);
CREATE INDEX IF NOT EXISTS ix_dgap_outcomes_decision ON aios_decision_outcomes(decision_id,observed_at DESC);
CREATE INDEX IF NOT EXISTS ix_dgap_outcomes_objective ON aios_decision_outcomes(objective_id,observed_at DESC);

-- 8) Assurance status is computed from current, integrity-verified evidence and latest required test results.
CREATE OR REPLACE VIEW v_dgap_claim_assurance AS
WITH evidence AS (
 SELECT ce.claim_id,COUNT(*) evidence_count,
  COUNT(*) FILTER(WHERE e.integrity_status='VERIFIED' AND (e.valid_until IS NULL OR e.valid_until>now())) verified_evidence_count,
  AVG(e.confidence_score) FILTER(WHERE e.integrity_status='VERIFIED' AND (e.valid_until IS NULL OR e.valid_until>now())) evidence_confidence
 FROM aios_assurance_claim_evidence ce JOIN aios_assurance_evidence e USING(evidence_id)
 GROUP BY ce.claim_id
), required_tests AS (
 SELECT ct.claim_id,COUNT(*) FILTER(WHERE ct.required) required_test_count,
  COUNT(*) FILTER(WHERE ct.required AND latest.status='VERIFIED' AND (latest.valid_until IS NULL OR latest.valid_until>now())
   AND latest.independent_reviewer IS NOT NULL) verified_test_count,
  AVG(latest.confidence_score) FILTER(WHERE ct.required AND latest.status='VERIFIED'
   AND (latest.valid_until IS NULL OR latest.valid_until>now()) AND latest.independent_reviewer IS NOT NULL) test_confidence
 FROM aios_assurance_claim_tests ct
 LEFT JOIN LATERAL (SELECT r.* FROM aios_assurance_results r WHERE r.claim_id=ct.claim_id AND r.test_id=ct.test_id
  ORDER BY r.execution_time DESC,r.result_id DESC LIMIT 1) latest ON TRUE
 GROUP BY ct.claim_id
)
SELECT c.claim_id,c.claim_key,c.claim_name,c.claim_category,c.environment,c.criticality,c.owner,c.status claim_status,
 COALESCE(e.evidence_count,0) evidence_count,COALESCE(e.verified_evidence_count,0) verified_evidence_count,
 COALESCE(rt.required_test_count,0) required_test_count,COALESCE(rt.verified_test_count,0) verified_test_count,
 ROUND(COALESCE(e.evidence_confidence,0),2) evidence_confidence,
 ROUND(COALESCE(rt.test_confidence,0),2) test_confidence,
 CASE WHEN COALESCE(e.evidence_count,0)=0 OR COALESCE(e.verified_evidence_count,0)=0
  OR COALESCE(rt.required_test_count,0)=0 OR rt.verified_test_count<>rt.required_test_count
  OR c.status IN ('DRAFT','FAILED','EXPIRED','RETIRED') OR (c.valid_until IS NOT NULL AND c.valid_until<=now())
 THEN 'NOT_ASSURED' ELSE 'ASSURED' END assurance_state,
 CASE WHEN COALESCE(e.verified_evidence_count,0)=0 OR COALESCE(rt.verified_test_count,0)=0 THEN 0
  ELSE ROUND((COALESCE(e.evidence_confidence,0)+COALESCE(rt.test_confidence,0))/2,2) END confidence_score
FROM aios_assurance_claims c
LEFT JOIN evidence e USING(claim_id)
LEFT JOIN required_tests rt USING(claim_id);

-- 9) Materialized executive KPI views. Refresh after ingest/test batches; use CONCURRENTLY where supported.
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_dgap_assurance_kpis AS
WITH evidence_totals AS (
 SELECT COUNT(*) total_evidence_links,
  COUNT(*) FILTER(WHERE e.integrity_status='VERIFIED' AND (e.valid_until IS NULL OR e.valid_until>now())) verified_evidence_links
 FROM aios_assurance_claim_evidence ce JOIN aios_assurance_evidence e USING(evidence_id)
), claims AS (
 SELECT COUNT(*) total_claims,
  COUNT(*) FILTER(WHERE assurance_state='ASSURED') verified_claims,
  COUNT(*) FILTER(WHERE assurance_state<>'ASSURED') unassured_claims,
  ROUND(100.0*COUNT(*) FILTER(WHERE assurance_state='ASSURED')/NULLIF(COUNT(*),0),2) claim_verification_pct,
  ROUND(AVG(confidence_score) FILTER(WHERE assurance_state='ASSURED'),2) verified_claim_confidence,
  COUNT(*) FILTER(WHERE criticality='CRITICAL' AND assurance_state<>'ASSURED') critical_unassured_claims
 FROM v_dgap_claim_assurance
)
SELECT claims.*,
 ROUND(100.0*evidence_totals.verified_evidence_links/NULLIF(evidence_totals.total_evidence_links,0),2) evidence_integrity_pct,
 ROUND((claims.verified_claims::numeric/NULLIF(claims.total_claims,0))
  *COALESCE(claims.verified_claim_confidence,0)/100.0
  *(evidence_totals.verified_evidence_links::numeric/NULLIF(evidence_totals.total_evidence_links,0))*100,2) assurance_index
FROM claims CROSS JOIN evidence_totals;
CREATE UNIQUE INDEX IF NOT EXISTS ux_mv_dgap_assurance_kpis ON mv_dgap_assurance_kpis((1));

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_dgap_trust_kpis AS
SELECT scope_key,environment,trust_score,confidence_score,evidence_count,integrity_score,availability_score,
 reliability_score,security_score,compliance_score,auditability_score,calculated_at,valid_until
FROM (SELECT t.*,ROW_NUMBER() OVER(PARTITION BY scope_key,environment ORDER BY calculated_at DESC,assessment_id DESC) rn
 FROM aios_trust_assessments t WHERE valid_until>now()) ranked WHERE rn=1;
CREATE UNIQUE INDEX IF NOT EXISTS ux_mv_dgap_trust_kpis ON mv_dgap_trust_kpis(scope_key,environment);

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_dgap_decision_quality AS
SELECT COUNT(*) total_outcomes,
 COUNT(*) FILTER(WHERE actual_value IS NOT NULL) measured_outcomes,
 ROUND(AVG(CASE direction
  WHEN 'HIGHER_IS_BETTER' THEN LEAST(100,GREATEST(0,100.0*actual_value/NULLIF(expected_value,0)))
  WHEN 'LOWER_IS_BETTER' THEN CASE WHEN actual_value=0 THEN 100 ELSE LEAST(100,GREATEST(0,100.0*expected_value/NULLIF(actual_value,0))) END
  WHEN 'TARGET_RANGE' THEN CASE WHEN actual_value BETWEEN target_lower AND target_upper THEN 100 ELSE 0 END
 END) FILTER(WHERE actual_value IS NOT NULL),2) decision_quality_index
FROM aios_decision_outcomes;
CREATE UNIQUE INDEX IF NOT EXISTS ux_mv_dgap_decision_quality ON mv_dgap_decision_quality((1));

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_dgap_recovery_kpis AS
SELECT COUNT(*) total_tests,COUNT(*) FILTER(WHERE result='PASS') passed_tests,
 COUNT(*) FILTER(WHERE result<>'PASS') failed_tests,
 ROUND(100.0*COUNT(*) FILTER(WHERE result='PASS')/NULLIF(COUNT(*),0),2) recovery_readiness_index,
 COUNT(*) FILTER(WHERE test_type='RESTORE_TEST' AND result='PASS') successful_restore_tests
FROM aios_recovery_tests;
CREATE UNIQUE INDEX IF NOT EXISTS ux_mv_dgap_recovery_kpis ON mv_dgap_recovery_kpis((1));

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_dgap_governance_kpis AS
SELECT COUNT(*) total_objectives,COUNT(*) FILTER(WHERE objective_state='TARGET_MET') objectives_on_target,
 ROUND(100.0*COUNT(*) FILTER(WHERE objective_state='TARGET_MET')/NULLIF(COUNT(*),0),2) governance_coverage_pct,
 COUNT(*) FILTER(WHERE objective_state='UNMAPPED') unmapped_objectives
FROM v_aios_objective_status;
CREATE UNIQUE INDEX IF NOT EXISTS ux_mv_dgap_governance_kpis ON mv_dgap_governance_kpis((1));

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_dgap_digital_twin_kpis AS
SELECT COUNT(*) total_nodes,COUNT(*) FILTER(WHERE lifecycle_state='ACTIVE') active_nodes,
 COUNT(*) FILTER(WHERE lifecycle_state IN ('DEGRADED','DISABLED')) degraded_or_disabled_nodes,
 (SELECT COUNT(*) FROM aios_system_dependencies WHERE critical) critical_dependencies,
 (SELECT COUNT(*) FROM aios_system_dependencies WHERE single_point_of_failure) single_points_of_failure
FROM aios_system_nodes;
CREATE UNIQUE INDEX IF NOT EXISTS ux_mv_dgap_digital_twin_kpis ON mv_dgap_digital_twin_kpis((1));

-- 10) Explicit evidence freshness / open finding queue.
CREATE OR REPLACE VIEW v_dgap_evidence_gaps AS
SELECT c.claim_key,c.claim_name,c.criticality,c.owner,
 CASE WHEN c.status IN ('DRAFT','FAILED','EXPIRED') THEN 'CLAIM_NOT_ACTIVE'
 WHEN NOT EXISTS(SELECT 1 FROM aios_assurance_claim_evidence ce WHERE ce.claim_id=c.claim_id) THEN 'NO_EVIDENCE'
 WHEN EXISTS(SELECT 1 FROM aios_assurance_claim_evidence ce JOIN aios_assurance_evidence e USING(evidence_id)
  WHERE ce.claim_id=c.claim_id AND (e.integrity_status<>'VERIFIED' OR (e.valid_until IS NOT NULL AND e.valid_until<=now()))) THEN 'EVIDENCE_UNVERIFIED_OR_STALE'
 WHEN NOT EXISTS(SELECT 1 FROM aios_assurance_claim_tests ct WHERE ct.claim_id=c.claim_id AND ct.required) THEN 'NO_REQUIRED_TESTS'
 ELSE 'TEST_OR_REVIEW_GAP' END gap_reason
FROM aios_assurance_claims c
WHERE c.status<>'RETIRED' AND NOT EXISTS(SELECT 1 FROM v_dgap_claim_assurance a WHERE a.claim_id=c.claim_id AND a.assurance_state='ASSURED');

COMMIT;

-- Operational refresh (run after evidence/test/outcome ingestion; schedule via controlled job):
-- REFRESH MATERIALIZED VIEW CONCURRENTLY mv_dgap_assurance_kpis;
-- REFRESH MATERIALIZED VIEW CONCURRENTLY mv_dgap_trust_kpis;
-- REFRESH MATERIALIZED VIEW CONCURRENTLY mv_dgap_decision_quality;
-- REFRESH MATERIALIZED VIEW CONCURRENTLY mv_dgap_recovery_kpis;
-- REFRESH MATERIALIZED VIEW CONCURRENTLY mv_dgap_governance_kpis;
-- REFRESH MATERIALIZED VIEW CONCURRENTLY mv_dgap_digital_twin_kpis;
