-- DGAP vNext reasoning, root-cause, foresight and value KPI queries.
-- PostgreSQL 14+. Schema variable must be a trusted administrator-controlled allowlist.
-- All model outputs are advisory. No query authorizes a production action.

-- 1) Explainable reasoning confidence, weighted by linked verified evidence.
WITH evidence AS (
 SELECT re.reasoning_id,
  SUM(re.contribution_weight) FILTER(WHERE e.integrity_status='VERIFIED'
   AND (e.valid_until IS NULL OR e.valid_until>now())) verified_weight,
  SUM(re.contribution_weight) total_weight
 FROM ${schema_name:raw}.aios_reasoning_evidence re
 JOIN ${schema_name:raw}.aios_assurance_evidence e USING(evidence_id)
 GROUP BY re.reasoning_id
)
SELECT r.reasoning_type,r.status,
 ROUND(AVG(r.confidence_score * COALESCE(e.verified_weight/NULLIF(e.total_weight,0),0)),2) evidence_adjusted_confidence,
 COUNT(*) reasoning_count
FROM ${schema_name:raw}.aios_reasoning_chains r
LEFT JOIN evidence e USING(reasoning_id)
WHERE r.created_at >= now()-interval '30 days'
GROUP BY r.reasoning_type,r.status ORDER BY reasoning_count DESC;

-- 2) Top recommendations: advisory queue, only reviewed reasoning can be promoted.
SELECT rec.recommendation_id,rec.title,rec.priority,rec.status,rec.expected_benefit,
 rec.expected_risk,rec.expected_cost,r.confidence_score,r.conclusion,r.limitations
FROM ${schema_name:raw}.aios_recommendations rec
JOIN ${schema_name:raw}.aios_reasoning_chains r USING(reasoning_id)
WHERE r.status='REVIEWED' AND rec.status IN ('PROPOSED','UNDER_REVIEW')
ORDER BY CASE rec.priority WHEN 'CRITICAL' THEN 1 WHEN 'HIGH' THEN 2 WHEN 'MEDIUM' THEN 3 ELSE 4 END,
 rec.expected_benefit DESC NULLS LAST LIMIT 20;

-- 3) Automated linear trend forecast generation.
-- Uses daily means, a minimum sample threshold and residual standard error.
-- Prediction bounds are approximate 95% intervals (1.96 * residual standard error);
-- they are not calibrated probabilistic intervals and should be labeled accordingly.
WITH eligible AS (
 SELECT m.*,date_trunc('day',m.observed_at) day
 FROM ${schema_name:raw}.aios_forecast_models m
 WHERE m.enabled AND m.model_type='LINEAR_TREND'
), daily AS (
 SELECT e.model_id,e.metric_name,e.environment,e.lookback_days,e.horizon_days,e.min_observations,
  date_trunc('day',o.observed_at) day,AVG(o.metric_value)::numeric y
 FROM eligible e JOIN ${schema_name:raw}.aios_metric_observations o
  ON o.metric_name=e.metric_name AND o.environment=e.environment
  AND o.observed_at>=now()-(e.lookback_days||' days')::interval
 GROUP BY e.model_id,e.metric_name,e.environment,e.lookback_days,e.horizon_days,e.min_observations,date_trunc('day',o.observed_at)
), stats AS (
 SELECT model_id,metric_name,environment,horizon_days,min_observations,COUNT(*) n,
  regr_slope(y,extract(epoch FROM day)/86400.0) slope,
  regr_intercept(y,extract(epoch FROM day)/86400.0) intercept,
  regr_sxx(y,extract(epoch FROM day)/86400.0) sxx,
  regr_syy(y,extract(epoch FROM day)/86400.0) syy,
  AVG(day) FILTER(WHERE TRUE) latest_day,MAX(day) latest_observation
 FROM daily GROUP BY model_id,metric_name,environment,horizon_days,min_observations
), residual AS (
 SELECT s.*,sqrt(GREATEST(0,(s.syy - COALESCE((SELECT SUM((d.y-(s.intercept+s.slope*extract(epoch FROM d.day)/86400.0))^2)
 FROM daily d WHERE d.model_id=s.model_id),0))/GREATEST(1,s.n-2)))::numeric residual_sd
 FROM stats s WHERE s.n>=s.min_observations AND s.slope IS NOT NULL
), generated AS (
 SELECT r.model_id,r.metric_name,r.environment,r.latest_observation::timestamptz origin,
  (r.latest_observation::date + g.day_offset)::date target_date,
  (r.intercept+r.slope*(extract(epoch FROM (r.latest_observation::date+g.day_offset)::timestamp)/86400.0))::numeric prediction,
  (1.96*r.residual_sd)::numeric margin,r.n,r.residual_sd
 FROM residual r CROSS JOIN LATERAL generate_series(1,r.horizon_days) g(day_offset)
)
INSERT INTO ${schema_name:raw}.aios_forecasts
 (model_id,metric_name,environment,forecast_origin,forecast_date,projected_value,lower_bound,upper_bound,
  confidence_level,training_observations,model_diagnostics)
SELECT model_id,metric_name,environment,origin,target_date,prediction,prediction-margin,prediction+margin,
 95,n,jsonb_build_object('method','ordinary_least_squares_daily_mean','residual_sd',residual_sd,
 'interval_note','Approximate residual interval; not calibrated probabilistic coverage')
FROM generated
ON CONFLICT(model_id,forecast_origin,forecast_date) DO UPDATE SET
 projected_value=EXCLUDED.projected_value,lower_bound=EXCLUDED.lower_bound,upper_bound=EXCLUDED.upper_bound,
 confidence_level=EXCLUDED.confidence_level,training_observations=EXCLUDED.training_observations,
 model_diagnostics=EXCLUDED.model_diagnostics,generated_at=now();

-- 4) Forecast accuracy: symmetric, capped 0-100 accuracy score; zero actual values are handled.
SELECT metric_name,environment,
 ROUND(AVG(GREATEST(0,100-COALESCE(absolute_percentage_error,
  CASE WHEN actual_value=0 THEN CASE WHEN absolute_error=0 THEN 0 ELSE 100 END
  ELSE 100*absolute_error/ABS(actual_value) END))),2) foresight_accuracy_index,
 COUNT(*) evaluated_forecasts
FROM ${schema_name:raw}.aios_forecast_accuracy a
JOIN ${schema_name:raw}.aios_forecasts f USING(forecast_id)
GROUP BY metric_name,environment;

-- 5) Forecast horizon panels.
SELECT forecast_date AS time,projected_value,lower_bound,upper_bound,metric_name
FROM ${schema_name:raw}.aios_forecasts
WHERE metric_name IN ('AIOS_FITNESS_INDEX','SYSTEMIC_RISK_INDEX','RECOVERY_READINESS','THREAT_COVERAGE')
 AND environment IN (${environment:sqlstring})
 AND forecast_date BETWEEN CURRENT_DATE AND CURRENT_DATE+90
ORDER BY forecast_date;

-- 6) Dependency blast radius: recursive downstream reachability, cycle-safe.
WITH RECURSIVE reach(root_id,node_id,depth,path) AS (
 SELECT d.source_node_id,d.target_node_id,1,ARRAY[d.source_node_id,d.target_node_id]
 FROM ${schema_name:raw}.aios_system_dependencies d WHERE d.valid_until IS NULL OR d.valid_until>now()
 UNION ALL
 SELECT r.root_id,d.target_node_id,r.depth+1,r.path||d.target_node_id
 FROM reach r JOIN ${schema_name:raw}.aios_system_dependencies d ON d.source_node_id=r.node_id
 WHERE r.depth<12 AND NOT d.target_node_id=ANY(r.path) AND (d.valid_until IS NULL OR d.valid_until>now())
)
SELECT n.node_id,n.display_name,n.node_type,n.criticality,
 COUNT(DISTINCT reach.node_id) FILTER(WHERE reach.node_id<>n.node_id) downstream_nodes,
 COUNT(DISTINCT d.dependency_id) FILTER(WHERE d.single_point_of_failure) single_point_dependencies,
 COALESCE(SUM(d.impact_weight) FILTER(WHERE d.critical),0) direct_critical_dependency_weight
FROM ${schema_name:raw}.aios_system_nodes n
LEFT JOIN reach ON reach.root_id=n.node_id
LEFT JOIN ${schema_name:raw}.aios_system_dependencies d ON d.source_node_id=n.node_id
GROUP BY n.node_id,n.display_name,n.node_type,n.criticality
ORDER BY downstream_nodes DESC;

-- 7) Root-cause candidates; correlation is explicitly not causation.
SELECT r.reasoning_id,r.reasoning_type,r.conclusion,r.confidence_score,r.status,
 o.observation_text,l.relationship,l.validated,n.display_name node_name,d.dependency_type
FROM ${schema_name:raw}.aios_root_cause_links l
JOIN ${schema_name:raw}.aios_reasoning_chains r USING(reasoning_id)
JOIN ${schema_name:raw}.aios_observations o USING(observation_id)
LEFT JOIN ${schema_name:raw}.aios_system_nodes n USING(node_id)
LEFT JOIN ${schema_name:raw}.aios_system_dependencies d USING(dependency_id)
WHERE o.environment IN (${environment:sqlstring})
ORDER BY l.validated DESC,l.confidence_score DESC,r.created_at DESC;

-- 8) Systemic risk indicator; explicitly a prioritization heuristic, not actuarial loss.
SELECT ROUND(AVG(LEAST(100,(COALESCE(d.impact_weight,1)*10)
 * CASE WHEN d.single_point_of_failure THEN 1.5 ELSE 1 END
 * CASE d.criticality WHEN 'CRITICAL' THEN 1.0 WHEN 'HIGH' THEN .8 WHEN 'MEDIUM' THEN .5 ELSE .2 END)),2)
 systemic_risk_index,
 COUNT(*) FILTER(WHERE d.critical AND d.single_point_of_failure) critical_single_points
FROM ${schema_name:raw}.aios_system_dependencies d
WHERE d.valid_until IS NULL OR d.valid_until>now();

-- 9) Lessons and value.
SELECT status,COUNT(*) lesson_count FROM ${schema_name:raw}.aios_lessons_learned GROUP BY status;
SELECT category,currency_code,environment,SUM(amount) value_amount,COUNT(*) evidence_items
FROM ${schema_name:raw}.aios_value_metrics
WHERE measured_at>=now()-interval '90 days'
GROUP BY category,currency_code,environment ORDER BY category;

-- 10) Forecast generation freshness and model inventory.
SELECT model_key,metric_name,environment,model_type,enabled,lookback_days,horizon_days,version
FROM ${schema_name:raw}.aios_forecast_models ORDER BY metric_name,environment;
