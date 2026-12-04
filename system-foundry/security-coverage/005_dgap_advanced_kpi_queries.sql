-- DGAP advanced KPI query library. Grafana variables are multi-select and schema-qualified.
-- Variables: schema_name (strict allowlist), category, severity, environment.
-- All percentages are 0-100. NULL means insufficient or stale evidence; never coerce UNKNOWN to 100.

-- 1 Assurance Index: verified claim share x mean verified confidence x verified evidence-integrity share.
-- This is a conservative composite; all three components are shown for explainability.
WITH claims AS (SELECT * FROM ${schema_name:raw}.v_dgap_claim_assurance
 WHERE ('${category:csv}'='All' OR claim_category IN (${category:sqlstring}))
 AND ('${severity:csv}'='All' OR criticality IN (${severity:sqlstring}))
 AND ('${environment:csv}'='All' OR environment IN (${environment:sqlstring}))),
evidence AS (
 SELECT COUNT(*) total_links,COUNT(*) FILTER(WHERE e.integrity_status='VERIFIED'
 AND (e.valid_until IS NULL OR e.valid_until>now())) verified_links
 FROM ${schema_name:raw}.aios_assurance_claim_evidence ce
 JOIN ${schema_name:raw}.aios_assurance_evidence e USING(evidence_id)
 JOIN claims c USING(claim_id)
)
SELECT COUNT(*) total_claims,COUNT(*) FILTER(WHERE assurance_state='ASSURED') verified_claims,
 ROUND(100.0*COUNT(*) FILTER(WHERE assurance_state='ASSURED')/NULLIF(COUNT(*),0),2) verified_claim_pct,
 ROUND(AVG(confidence_score) FILTER(WHERE assurance_state='ASSURED'),2) mean_verified_confidence,
 ROUND(100.0*evidence.verified_links/NULLIF(evidence.total_links,0),2) evidence_integrity_pct,
 ROUND((100.0*COUNT(*) FILTER(WHERE assurance_state='ASSURED')/NULLIF(COUNT(*),0))
 *COALESCE(AVG(confidence_score) FILTER(WHERE assurance_state='ASSURED'),0)/100.0
 *COALESCE(evidence.verified_links::numeric/NULLIF(evidence.total_links,0),0),2) assurance_index
FROM claims CROSS JOIN evidence GROUP BY evidence.total_links,evidence.verified_links;

-- 2 Claim register / assurance gaps
SELECT claim_key,claim_name,claim_category,criticality,environment,owner,assurance_state,
 evidence_count,verified_evidence_count,required_test_count,verified_test_count,confidence_score
FROM ${schema_name:raw}.v_dgap_claim_assurance
WHERE ('${category:csv}'='All' OR claim_category IN (${category:sqlstring}))
 AND ('${severity:csv}'='All' OR criticality IN (${severity:sqlstring}))
 AND ('${environment:csv}'='All' OR environment IN (${environment:sqlstring}))
ORDER BY CASE criticality WHEN 'CRITICAL' THEN 1 WHEN 'HIGH' THEN 2 ELSE 3 END,assurance_state,claim_name;

-- 3 Trust Index: equal-weight average of security, reliability, integrity, compliance, auditability.
-- Require all five current scores. Availability is shown separately as a sixth trust context metric.
SELECT scope_key,environment,calculated_at,
 CASE WHEN security_score IS NULL OR reliability_score IS NULL OR integrity_score IS NULL
   OR compliance_score IS NULL OR auditability_score IS NULL THEN NULL
 ELSE ROUND((security_score+reliability_score+integrity_score+compliance_score+auditability_score)/5.0,2) END trust_index,
 availability_score,confidence_score,evidence_count,valid_until
FROM ${schema_name:raw}.mv_dgap_trust_kpis
WHERE ('${environment:csv}'='All' OR environment IN (${environment:sqlstring}))
ORDER BY calculated_at DESC;

-- 4 Decision Quality: outcome attainment, directional and capped to 0-100.
SELECT * FROM ${schema_name:raw}.mv_dgap_decision_quality;

-- 5 Recovery readiness; distinguish no tests from failure.
SELECT *,CASE WHEN total_tests=0 THEN 'UNKNOWN_NO_TESTS'
 WHEN failed_tests>0 THEN 'FAIL' ELSE 'MEASURED' END recovery_state
FROM ${schema_name:raw}.mv_dgap_recovery_kpis;

-- 6 Governance coverage: objectives with mapped, target-meeting control coverage.
SELECT * FROM ${schema_name:raw}.mv_dgap_governance_kpis;

-- 7 Digital-twin systemic risk.
SELECT * FROM ${schema_name:raw}.mv_dgap_digital_twin_kpis;

-- 8 Effective control index: success minus false negatives and false positives, floor at zero.
-- Only current, evidence-backed tests count.
SELECT COUNT(*) tested_controls,
 ROUND(AVG(GREATEST(0,success_rate-COALESCE(false_negative_rate,0)-COALESCE(false_positive_rate,0))),2)
  FILTER(WHERE effectiveness_verified) control_effectiveness_index,
 ROUND(100.0*COUNT(*) FILTER(WHERE effectiveness_verified)/NULLIF(COUNT(*),0),2) verified_effective_controls_pct
FROM ${schema_name:raw}.v_aios_effective_controls;

-- 9 Policy coverage across objectives.
SELECT COUNT(DISTINCT po.objective_id) covered_objectives,
 (SELECT COUNT(*) FROM ${schema_name:raw}.aios_control_objectives WHERE status='ACTIVE') active_objectives,
 ROUND(100.0*COUNT(DISTINCT po.objective_id)/NULLIF(
  (SELECT COUNT(*) FROM ${schema_name:raw}.aios_control_objectives WHERE status='ACTIVE'),0),2) policy_objective_coverage_pct
FROM ${schema_name:raw}.aios_policy_objectives po
JOIN ${schema_name:raw}.aios_governance_policies p USING(policy_id)
WHERE p.status='ACTIVE' AND p.effective_from<=now() AND (p.effective_until IS NULL OR p.effective_until>now());

-- 10 Open assurance findings / evidence gaps.
SELECT gap_reason,criticality,COUNT(*) open_claims
FROM ${schema_name:raw}.v_dgap_evidence_gaps
WHERE ('${severity:csv}'='All' OR criticality IN (${severity:sqlstring}))
GROUP BY gap_reason,criticality ORDER BY criticality,gap_reason;

-- 11 Digital twin node health and stale observations.
WITH latest AS (
 SELECT DISTINCT ON(node_id) node_id,state,observed_at FROM ${schema_name:raw}.aios_system_node_snapshots
 ORDER BY node_id,observed_at DESC
)
SELECT n.node_type,COUNT(*) nodes,
 COUNT(*) FILTER(WHERE l.state='HEALTHY' AND l.observed_at>now()-interval '15 minutes') fresh_healthy,
 COUNT(*) FILTER(WHERE l.state IN('DEGRADED','UNAVAILABLE') OR l.observed_at<=now()-interval '15 minutes' OR l.state IS NULL) degraded_or_unknown
FROM ${schema_name:raw}.aios_system_nodes n LEFT JOIN latest l USING(node_id)
WHERE ('${environment:csv}'='All' OR n.environment IN (${environment:sqlstring}))
GROUP BY n.node_type ORDER BY n.node_type;

-- 12 Dependency blast-radius candidates.
SELECT src.node_key source_node,src.display_name source_name,d.dependency_type,d.critical,
 d.single_point_of_failure,d.impact_weight,tgt.node_key dependent_node,tgt.display_name dependent_name
FROM ${schema_name:raw}.aios_system_dependencies d
JOIN ${schema_name:raw}.aios_system_nodes src ON src.node_id=d.source_node_id
JOIN ${schema_name:raw}.aios_system_nodes tgt ON tgt.node_id=d.target_node_id
WHERE d.critical OR d.single_point_of_failure
ORDER BY d.single_point_of_failure DESC,d.impact_weight DESC;

-- 13 Decision outcomes and quality trend.
SELECT $__timeGroupAlias(observed_at,'1d'),COUNT(*) measured_outcomes,
 ROUND(AVG(CASE direction
  WHEN 'HIGHER_IS_BETTER' THEN LEAST(100,GREATEST(0,100.0*actual_value/NULLIF(expected_value,0)))
  WHEN 'LOWER_IS_BETTER' THEN CASE WHEN actual_value=0 THEN 100 ELSE LEAST(100,GREATEST(0,100.0*expected_value/NULLIF(actual_value,0))) END
  WHEN 'TARGET_RANGE' THEN CASE WHEN actual_value BETWEEN target_lower AND target_upper THEN 100 ELSE 0 END END),2) decision_quality
FROM ${schema_name:raw}.aios_decision_outcomes
WHERE $__timeFilter(observed_at) AND actual_value IS NOT NULL GROUP BY 1 ORDER BY 1;

-- 14 Assurance test trend.
SELECT $__timeGroupAlias(execution_time,'1d'),
 COUNT(*) FILTER(WHERE status='VERIFIED') verified,
 COUNT(*) FILTER(WHERE status='FAILED') failed,
 COUNT(*) FILTER(WHERE status='INCONCLUSIVE') inconclusive
FROM ${schema_name:raw}.aios_assurance_results
WHERE $__timeFilter(execution_time) GROUP BY 1 ORDER BY 1;

-- 15 Governance quality: objectives, active policies, independent reviews.
SELECT
 (SELECT COUNT(*) FROM ${schema_name:raw}.aios_control_objectives WHERE status='ACTIVE') active_objectives,
 (SELECT COUNT(*) FROM ${schema_name:raw}.aios_governance_policies WHERE status='ACTIVE'
   AND effective_from<=now() AND (effective_until IS NULL OR effective_until>now())) active_policies,
 (SELECT COUNT(*) FROM ${schema_name:raw}.aios_decisions WHERE decision_owner=independent_reviewer) invalid_same_person_approvals,
 (SELECT COUNT(*) FROM ${schema_name:raw}.aios_assurance_results WHERE independent_reviewer IS NULL) results_without_independent_review;

-- 16 Materialized-view refresh runbook. Run after ingest, using a controlled service role:
-- REFRESH MATERIALIZED VIEW CONCURRENTLY ${schema_name:raw}.mv_dgap_assurance_kpis;
-- REFRESH MATERIALIZED VIEW CONCURRENTLY ${schema_name:raw}.mv_dgap_trust_kpis;
-- REFRESH MATERIALIZED VIEW CONCURRENTLY ${schema_name:raw}.mv_dgap_decision_quality;
-- REFRESH MATERIALIZED VIEW CONCURRENTLY ${schema_name:raw}.mv_dgap_recovery_kpis;
-- REFRESH MATERIALIZED VIEW CONCURRENTLY ${schema_name:raw}.mv_dgap_governance_kpis;
-- REFRESH MATERIALIZED VIEW CONCURRENTLY ${schema_name:raw}.mv_dgap_digital_twin_kpis;
