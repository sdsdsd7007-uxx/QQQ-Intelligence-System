-- AIOS governed executive, control coverage, wisdom and north-star KPI queries.
-- Dashboard variables: threat_severity, control_domain, objective_key.
-- K1 Threat posture
SELECT COUNT(*) active_threats,COUNT(*) FILTER(WHERE coverage_state='COVERED') covered_threats,
 COUNT(*) FILTER(WHERE coverage_state='PARTIAL') partial_threats,COUNT(*) FILTER(WHERE coverage_state='UNCOVERED') uncovered_threats,
 ROUND(AVG(coverage_pct),2) mean_coverage_pct,ROUND(AVG(residual_risk),2) mean_residual_risk,
 COUNT(*) FILTER(WHERE criticality='CRITICAL' AND coverage_pct<100) critical_below_full
FROM v_aios_threat_coverage;

-- K2 Threat coverage and residual risk
SELECT threat_key,threat_name,category,criticality,severity,required_controls,validated_controls,coverage_pct,residual_risk,coverage_state
FROM v_aios_threat_coverage
WHERE ('${threat_severity}'='All' OR criticality='${threat_severity}') ORDER BY residual_risk DESC;

-- K3 Controls requiring attention
SELECT control_key,control_name,control_domain,criticality,enabled,result latest_result,executed_at,valid_until,evidence_ref,reviewer,
 CASE WHEN NOT enabled THEN 'DISABLED' WHEN result IS NULL THEN 'NEVER_TESTED' WHEN valid_until<=now() THEN 'STALE'
 WHEN result<>'PASS' THEN 'FAILED' WHEN evidence_ref IS NULL OR evidence_sha256 IS NULL THEN 'EVIDENCE_MISSING' ELSE 'VALIDATED' END control_state
FROM v_aios_control_validation
WHERE NOT validated AND ('${control_domain}'='All' OR control_domain='${control_domain}')
ORDER BY CASE criticality WHEN 'CRITICAL' THEN 1 WHEN 'HIGH' THEN 2 ELSE 3 END,control_name;

-- K4 Security fitness and critical gate
SELECT security_fitness AS value,failed_critical_controls,fitness_state FROM v_aios_fitness_index;

-- K5 Effective controls: tested performance, not mere existence
SELECT COUNT(*) total_controls,COUNT(*) FILTER(WHERE effectiveness_verified) effective_controls,
 ROUND(100.0*COUNT(*) FILTER(WHERE effectiveness_verified)/NULLIF(COUNT(*),0),2) effective_controls_pct,
 ROUND(AVG(success_rate) FILTER(WHERE effectiveness_verified),2) mean_success_rate,
 ROUND(AVG(false_positive_rate) FILTER(WHERE effectiveness_verified),2) mean_false_positive_rate,
 ROUND(AVG(false_negative_rate) FILTER(WHERE effectiveness_verified),2) mean_false_negative_rate
FROM v_aios_effective_controls;

-- K6 Objective-to-outcome alignment
SELECT * FROM v_aios_objective_status
WHERE ('${objective_key}'='All' OR objective_key='${objective_key}') ORDER BY objective_state,objective_name;

-- K7 Trust boundaries
SELECT * FROM v_aios_trust_boundary_coverage;

-- K8 Event integrity: no telemetry means UNKNOWN, never 100%.
SELECT * FROM v_aios_event_integrity;

-- K9 Recovery readiness: no tests means UNKNOWN.
SELECT * FROM v_aios_recovery_readiness;

-- K10 Wisdom-ranked actions. Ranking is advisory, not authorization.
SELECT * FROM v_aios_wise_actions ORDER BY wisdom_score DESC,expires_at DESC;

-- K11 Systemic dependency exposure
SELECT * FROM v_aios_systemic_risk;

-- K12 Improvement pipeline
SELECT * FROM v_aios_improvement_performance;

-- K13 North-star AIOS Fitness Index; null until every dimension is current and verified.
SELECT * FROM v_aios_fitness_index;

-- K14 Executive fitness dimensions
WITH latest AS (
 SELECT DISTINCT ON (dimension) dimension,score,measured_at,valid_until
 FROM aios_fitness_measurements WHERE status='VERIFIED' AND valid_until>now()
 ORDER BY dimension,measured_at DESC,measurement_id DESC
)
SELECT 'SECURITY' dimension,security_fitness score,fitness_state evidence_state FROM v_aios_fitness_index
UNION ALL SELECT dimension,score,'VERIFIED' FROM latest ORDER BY dimension;

-- K15 Domain-balanced control fitness
SELECT c.control_domain,COUNT(*) controls,COUNT(*) FILTER(WHERE cv.validated) validated,
 ROUND(100.0*COUNT(*) FILTER(WHERE cv.validated)/NULLIF(COUNT(*),0),2) score
FROM aios_security_controls c JOIN v_aios_control_validation cv USING(control_id)
GROUP BY c.control_domain ORDER BY score;

-- K16 Control-check time series for Grafana
SELECT $__timeGroupAlias(executed_at,'1d'),
 COUNT(*) FILTER(WHERE result='PASS') passed,COUNT(*) FILTER(WHERE result='FAIL') failed,
 COUNT(*) FILTER(WHERE result IN('ERROR','SKIPPED')) errors_or_skipped
FROM aios_control_checks WHERE $__timeFilter(executed_at) GROUP BY 1 ORDER BY 1;
