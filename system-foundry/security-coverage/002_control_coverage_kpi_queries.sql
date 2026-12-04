-- AIOS Control Coverage Dashboard KPI queries. Synthetic seed data is not assurance evidence.
-- Q1 Executive summary
SELECT COUNT(*) active_threats,
 COUNT(*) FILTER(WHERE coverage_state='COVERED') covered_threats,
 COUNT(*) FILTER(WHERE coverage_state='PARTIAL') partially_covered_threats,
 COUNT(*) FILTER(WHERE coverage_state='UNCOVERED') uncovered_threats,
 ROUND(AVG(coverage_pct),2) mean_coverage_pct,
 ROUND(AVG(residual_risk),2) mean_residual_risk,
 COUNT(*) FILTER(WHERE criticality='CRITICAL' AND coverage_pct<100) critical_below_full_coverage
FROM v_aios_threat_coverage;

-- Q2 Threat-to-control matrix and residual risk
SELECT threat_key,threat_name,category,criticality,severity,required_controls,validated_controls,
 coverage_pct,residual_risk,coverage_state
FROM v_aios_threat_coverage
ORDER BY CASE criticality WHEN 'CRITICAL' THEN 1 WHEN 'HIGH' THEN 2 WHEN 'MEDIUM' THEN 3 ELSE 4 END,residual_risk DESC;

-- Q3 Failed, disabled, stale, never-tested or evidence-incomplete controls
SELECT control_key,control_name,control_domain,criticality,enabled,result latest_result,
 executed_at,valid_until,evidence_ref,reviewer,
 CASE WHEN NOT enabled THEN 'DISABLED' WHEN result IS NULL THEN 'NEVER_TESTED'
 WHEN valid_until<=now() THEN 'STALE' WHEN result<>'PASS' THEN 'FAILED'
 WHEN evidence_ref IS NULL OR evidence_sha256 IS NULL THEN 'EVIDENCE_MISSING' ELSE 'VALIDATED' END control_state
FROM v_aios_control_validation WHERE NOT validated
ORDER BY CASE criticality WHEN 'CRITICAL' THEN 1 WHEN 'HIGH' THEN 2 ELSE 3 END,control_name;

-- Q4 Control validation success KPI; target >99%
SELECT total_controls,enabled_controls,validated_controls,failed_or_unverified_controls,
 validated_control_pct,99.0::numeric target_pct,(validated_control_pct>=99.0) target_met
FROM v_aios_control_coverage_summary;

-- Q5 Domain scores (each domain shown separately)
SELECT c.control_domain,COUNT(*) controls,COUNT(*) FILTER(WHERE cv.validated) validated,
 ROUND(100.0*COUNT(*) FILTER(WHERE cv.validated)/NULLIF(COUNT(*),0),2) score,
 CASE WHEN 100.0*COUNT(*) FILTER(WHERE cv.validated)/NULLIF(COUNT(*),0)>=95 THEN 'EXCELLENT'
 WHEN 100.0*COUNT(*) FILTER(WHERE cv.validated)/NULLIF(COUNT(*),0)>=85 THEN 'GOOD'
 WHEN 100.0*COUNT(*) FILTER(WHERE cv.validated)/NULLIF(COUNT(*),0)>=70 THEN 'NEEDS_IMPROVEMENT' ELSE 'CRITICAL' END fitness_level
FROM aios_security_controls c JOIN v_aios_control_validation cv USING(control_id)
GROUP BY c.control_domain ORDER BY score ASC;

-- Q6 Domain-balanced security fitness; critical failures remain a separate hard gate.
WITH d AS (
 SELECT c.control_domain,100.0*COUNT(*) FILTER(WHERE cv.validated)/NULLIF(COUNT(*),0) score
 FROM aios_security_controls c JOIN v_aios_control_validation cv USING(control_id) GROUP BY c.control_domain
), g AS (
 SELECT COUNT(*) FILTER(WHERE c.criticality='CRITICAL' AND NOT cv.validated) failed_critical_controls
 FROM aios_security_controls c JOIN v_aios_control_validation cv USING(control_id)
)
SELECT ROUND(AVG(d.score),2) security_fitness_index,g.failed_critical_controls,
 CASE WHEN g.failed_critical_controls>0 THEN 'CRITICAL_HOLD' WHEN AVG(d.score)>=95 THEN 'EXCELLENT'
 WHEN AVG(d.score)>=85 THEN 'GOOD' WHEN AVG(d.score)>=70 THEN 'NEEDS_IMPROVEMENT' ELSE 'CRITICAL' END executive_state
FROM d CROSS JOIN g GROUP BY g.failed_critical_controls;

-- Q7 Framework mapping inventory only: NOT a compliance or certification score.
SELECT framework,COUNT(DISTINCT control_id) mapped_controls,
 COUNT(DISTINCT reference_code) mapped_references,'MAPPING_ONLY_NOT_COMPLIANCE' assurance_boundary
FROM aios_framework_mappings GROUP BY framework ORDER BY framework;

-- Q8 Event integrity remains UNKNOWN until real signed-event/hash-chain telemetry is connected.
SELECT NULL::numeric signed_events_pct,NULL::bigint failed_signatures,
 NULL::numeric hash_chain_integrity_pct,'UNKNOWN_NOT_CONNECTED'::text event_integrity_state;

-- Q9 Recovery readiness remains UNKNOWN until real backup/restore test telemetry is connected.
SELECT NULL::numeric backup_verification_pct,NULL::numeric restore_success_pct,
 NULL::numeric recovery_readiness_pct,'UNKNOWN_NOT_CONNECTED'::text recovery_state;

-- Q10 Check outcomes over time (Grafana PostgreSQL time-series query).
SELECT $__timeGroupAlias(executed_at,'1d'),
 COUNT(*) FILTER(WHERE result='PASS') passed,
 COUNT(*) FILTER(WHERE result='FAIL') failed,
 COUNT(*) FILTER(WHERE result IN('ERROR','SKIPPED')) errors_or_skipped
FROM aios_control_checks WHERE $__timeFilter(executed_at)
GROUP BY 1 ORDER BY 1;
