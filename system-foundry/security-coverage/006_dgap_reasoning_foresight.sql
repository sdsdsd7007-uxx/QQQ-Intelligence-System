-- DGAP vNext: explainable reasoning, forecasts, root-cause links and learning.
-- Additive migration; apply after 004_dgap_assurance_platform.sql in disposable PostgreSQL staging.
BEGIN;

CREATE TABLE IF NOT EXISTS aios_observations (
 observation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 source_type TEXT NOT NULL,
 source_id UUID,
 objective_id UUID REFERENCES aios_control_objectives(objective_id) ON DELETE RESTRICT,
 environment TEXT NOT NULL DEFAULT 'UNSPECIFIED',
 category TEXT NOT NULL,
 observation_type TEXT NOT NULL,
 observation_text TEXT NOT NULL,
 severity TEXT NOT NULL DEFAULT 'INFO' CHECK(severity IN ('INFO','LOW','MEDIUM','HIGH','CRITICAL')),
 confidence_score NUMERIC(5,2) CHECK(confidence_score BETWEEN 0 AND 100),
 observed_at TIMESTAMPTZ NOT NULL,
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
 provenance_ref TEXT,
 evidence_sha256 TEXT CHECK(evidence_sha256 IS NULL OR evidence_sha256 ~ '^[0-9a-f]{64}$')
);
CREATE INDEX IF NOT EXISTS ix_dgap_observations_type_time ON aios_observations(observation_type,observed_at DESC);
CREATE INDEX IF NOT EXISTS ix_dgap_observations_env_category ON aios_observations(environment,category,severity);
CREATE INDEX IF NOT EXISTS ix_dgap_observations_metadata_gin ON aios_observations USING GIN(metadata);
CREATE INDEX IF NOT EXISTS ix_dgap_observations_time_brin ON aios_observations USING BRIN(observed_at);

CREATE TABLE IF NOT EXISTS aios_reasoning_chains (
 reasoning_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 observation_id UUID NOT NULL REFERENCES aios_observations(observation_id) ON DELETE RESTRICT,
 reasoning_type TEXT NOT NULL CHECK(reasoning_type IN ('TREND','ROOT_CAUSE_HYPOTHESIS','RISK_INFERENCE','ANOMALY','DEPENDENCY_IMPACT','POLICY_GAP','OTHER')),
 premise TEXT NOT NULL,
 conclusion TEXT NOT NULL,
 confidence_score NUMERIC(5,2) NOT NULL CHECK(confidence_score BETWEEN 0 AND 100),
 method_name TEXT NOT NULL,
 method_version TEXT NOT NULL,
 limitations TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'PROPOSED' CHECK(status IN ('PROPOSED','REVIEWED','REJECTED','SUPERSEDED')),
 reviewer TEXT,
 reviewed_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK((status='REVIEWED' AND reviewer IS NOT NULL AND reviewed_at IS NOT NULL) OR status<>'REVIEWED')
);
CREATE INDEX IF NOT EXISTS ix_dgap_reasoning_observation_time ON aios_reasoning_chains(observation_id,created_at DESC);
CREATE INDEX IF NOT EXISTS ix_dgap_reasoning_type_status ON aios_reasoning_chains(reasoning_type,status,created_at DESC);

CREATE TABLE IF NOT EXISTS aios_reasoning_evidence (
 reasoning_id UUID NOT NULL REFERENCES aios_reasoning_chains(reasoning_id) ON DELETE RESTRICT,
 evidence_id UUID NOT NULL REFERENCES aios_assurance_evidence(evidence_id) ON DELETE RESTRICT,
 contribution_weight NUMERIC(6,3) NOT NULL DEFAULT 1 CHECK(contribution_weight>0 AND contribution_weight<=100),
 PRIMARY KEY(reasoning_id,evidence_id)
);
CREATE INDEX IF NOT EXISTS ix_dgap_reasoning_evidence_evidence ON aios_reasoning_evidence(evidence_id,reasoning_id);

CREATE TABLE IF NOT EXISTS aios_recommendations (
 recommendation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 reasoning_id UUID NOT NULL REFERENCES aios_reasoning_chains(reasoning_id) ON DELETE RESTRICT,
 title TEXT NOT NULL,
 recommendation_text TEXT NOT NULL,
 expected_benefit NUMERIC(18,4),
 expected_risk NUMERIC(18,4),
 expected_cost NUMERIC(18,4),
 priority TEXT NOT NULL CHECK(priority IN ('LOW','MEDIUM','HIGH','CRITICAL')),
 status TEXT NOT NULL DEFAULT 'PROPOSED' CHECK(status IN ('PROPOSED','UNDER_REVIEW','APPROVED','REJECTED','IMPLEMENTED','VERIFIED','CANCELLED')),
 owner TEXT,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 decided_by TEXT,
 decided_at TIMESTAMPTZ,
 outcome_ref UUID REFERENCES aios_decision_outcomes(outcome_id) ON DELETE RESTRICT,
 CHECK(expected_benefit IS NULL OR expected_benefit>=0),
 CHECK(expected_cost IS NULL OR expected_cost>=0)
);
CREATE INDEX IF NOT EXISTS ix_dgap_recommendations_status_priority ON aios_recommendations(status,priority,created_at DESC);

CREATE TABLE IF NOT EXISTS aios_forecast_models (
 model_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 model_key TEXT NOT NULL,
 metric_name TEXT NOT NULL,
 environment TEXT NOT NULL DEFAULT 'UNSPECIFIED',
 model_type TEXT NOT NULL CHECK(model_type IN ('LINEAR_TREND','MOVING_AVERAGE','MANUAL','OTHER')),
 lookback_days INTEGER NOT NULL CHECK(lookback_days BETWEEN 7 AND 730),
 horizon_days INTEGER NOT NULL CHECK(horizon_days BETWEEN 1 AND 365),
 min_observations INTEGER NOT NULL DEFAULT 5 CHECK(min_observations>=3),
 enabled BOOLEAN NOT NULL DEFAULT TRUE,
 owner TEXT NOT NULL,
 version TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(model_key,environment,version)
);
CREATE INDEX IF NOT EXISTS ix_dgap_forecast_models_metric ON aios_forecast_models(metric_name,environment,enabled);

CREATE TABLE IF NOT EXISTS aios_metric_observations (
 metric_observation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 metric_name TEXT NOT NULL,
 environment TEXT NOT NULL DEFAULT 'UNSPECIFIED',
 observed_at TIMESTAMPTZ NOT NULL,
 metric_value NUMERIC(18,6) NOT NULL,
 source_ref TEXT NOT NULL,
 evidence_id UUID REFERENCES aios_assurance_evidence(evidence_id) ON DELETE RESTRICT,
 UNIQUE(metric_name,environment,observed_at,source_ref)
);
CREATE INDEX IF NOT EXISTS ix_dgap_metric_obs_series ON aios_metric_observations(metric_name,environment,observed_at DESC);
CREATE INDEX IF NOT EXISTS ix_dgap_metric_obs_time_brin ON aios_metric_observations USING BRIN(observed_at);

CREATE TABLE IF NOT EXISTS aios_forecasts (
 forecast_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 model_id UUID NOT NULL REFERENCES aios_forecast_models(model_id) ON DELETE RESTRICT,
 metric_name TEXT NOT NULL,
 environment TEXT NOT NULL DEFAULT 'UNSPECIFIED',
 forecast_origin TIMESTAMPTZ NOT NULL,
 forecast_date DATE NOT NULL,
 projected_value NUMERIC(18,6) NOT NULL,
 lower_bound NUMERIC(18,6),
 upper_bound NUMERIC(18,6),
 confidence_level NUMERIC(5,2) NOT NULL CHECK(confidence_level>0 AND confidence_level<100),
 training_observations INTEGER NOT NULL CHECK(training_observations>=3),
 generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 model_diagnostics JSONB NOT NULL DEFAULT '{}'::jsonb,
 CHECK(lower_bound IS NULL OR upper_bound IS NULL OR lower_bound<=upper_bound),
 UNIQUE(model_id,forecast_origin,forecast_date)
);
CREATE INDEX IF NOT EXISTS ix_dgap_forecasts_metric_date ON aios_forecasts(metric_name,environment,forecast_date);
CREATE INDEX IF NOT EXISTS ix_dgap_forecasts_origin_brin ON aios_forecasts USING BRIN(forecast_origin);

CREATE TABLE IF NOT EXISTS aios_forecast_accuracy (
 accuracy_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 forecast_id UUID NOT NULL REFERENCES aios_forecasts(forecast_id) ON DELETE RESTRICT,
 actual_value NUMERIC(18,6) NOT NULL,
 absolute_error NUMERIC(18,6) NOT NULL,
 absolute_percentage_error NUMERIC(10,4),
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 evidence_id UUID REFERENCES aios_assurance_evidence(evidence_id) ON DELETE RESTRICT,
 UNIQUE(forecast_id),
 CHECK(absolute_error>=0),
 CHECK(absolute_percentage_error IS NULL OR absolute_percentage_error>=0)
);
CREATE INDEX IF NOT EXISTS ix_dgap_forecast_accuracy_time ON aios_forecast_accuracy(recorded_at DESC);

CREATE TABLE IF NOT EXISTS aios_root_cause_links (
 link_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 reasoning_id UUID NOT NULL REFERENCES aios_reasoning_chains(reasoning_id) ON DELETE RESTRICT,
 observation_id UUID NOT NULL REFERENCES aios_observations(observation_id) ON DELETE RESTRICT,
 dependency_id UUID REFERENCES aios_system_dependencies(dependency_id) ON DELETE RESTRICT,
 node_id UUID REFERENCES aios_system_nodes(node_id) ON DELETE RESTRICT,
 relationship TEXT NOT NULL CHECK(relationship IN ('CONTRIBUTES_TO','CORRELATED_WITH','PRECEDES','BLOCKS','AMPLIFIES')),
 confidence_score NUMERIC(5,2) NOT NULL CHECK(confidence_score BETWEEN 0 AND 100),
 validated BOOLEAN NOT NULL DEFAULT FALSE,
 validator TEXT,
 validated_at TIMESTAMPTZ,
 CHECK((validated AND validator IS NOT NULL AND validated_at IS NOT NULL) OR NOT validated),
 CHECK(dependency_id IS NOT NULL OR node_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS ix_dgap_rootcause_reasoning ON aios_root_cause_links(reasoning_id);
CREATE INDEX IF NOT EXISTS ix_dgap_rootcause_dependency ON aios_root_cause_links(dependency_id) WHERE dependency_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS aios_lessons_learned (
 lesson_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 lesson_key TEXT NOT NULL UNIQUE,
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 incident_ref TEXT,
 root_cause_reasoning_id UUID REFERENCES aios_reasoning_chains(reasoning_id) ON DELETE RESTRICT,
 related_control_id UUID REFERENCES aios_security_controls(control_id) ON DELETE RESTRICT,
 policy_id UUID REFERENCES aios_governance_policies(policy_id) ON DELETE RESTRICT,
 status TEXT NOT NULL DEFAULT 'PROPOSED' CHECK(status IN ('PROPOSED','REVIEWED','ACTIONED','VALIDATED','RETIRED')),
 owner TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 validated_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_dgap_lessons_status_time ON aios_lessons_learned(status,created_at DESC);

CREATE TABLE IF NOT EXISTS aios_value_metrics (
 value_metric_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 category TEXT NOT NULL CHECK(category IN ('CREATED','PROTECTED','LOST','RECOVERED')),
 amount NUMERIC(18,4) NOT NULL,
 currency_code CHAR(3) NOT NULL,
 environment TEXT NOT NULL DEFAULT 'UNSPECIFIED',
 measured_at TIMESTAMPTZ NOT NULL,
 source_ref TEXT NOT NULL,
 evidence_id UUID REFERENCES aios_assurance_evidence(evidence_id) ON DELETE RESTRICT,
 owner TEXT NOT NULL,
 CHECK(amount>=0)
);
CREATE INDEX IF NOT EXISTS ix_dgap_value_category_time ON aios_value_metrics(category,environment,measured_at DESC);


-- Reviewed source reliability and explicit reasoning/test links make the confidence
-- model auditable rather than treating a model-supplied confidence as ground truth.
CREATE TABLE IF NOT EXISTS aios_reasoning_source_reliability (
 source_type TEXT PRIMARY KEY,
 reliability_score NUMERIC(5,2) NOT NULL CHECK(reliability_score BETWEEN 0 AND 100),
 reviewer TEXT NOT NULL,
 evidence_id UUID NOT NULL REFERENCES aios_assurance_evidence(evidence_id) ON DELETE RESTRICT,
 valid_from TIMESTAMPTZ NOT NULL,
 valid_until TIMESTAMPTZ,
 CHECK(valid_until IS NULL OR valid_until>valid_from)
);
CREATE TABLE IF NOT EXISTS aios_reasoning_test_links (
 reasoning_id UUID NOT NULL REFERENCES aios_reasoning_chains(reasoning_id) ON DELETE RESTRICT,
 test_id UUID NOT NULL REFERENCES aios_assurance_tests(test_id) ON DELETE RESTRICT,
 PRIMARY KEY(reasoning_id,test_id)
);
CREATE INDEX IF NOT EXISTS ix_dgap_reasoning_test_links_test ON aios_reasoning_test_links(test_id,reasoning_id);

CREATE OR REPLACE VIEW v_aios_reasoning_confidence AS
WITH evidence_quality AS (
 SELECT re.reasoning_id,
  AVG(e.confidence_score) FILTER(WHERE e.integrity_status='VERIFIED'
   AND (e.valid_until IS NULL OR e.valid_until>now())) evidence_quality,
  AVG(GREATEST(0,100-(EXTRACT(EPOCH FROM (now()-e.captured_at))/86400.0/90.0*100)))
   FILTER(WHERE e.integrity_status='VERIFIED' AND (e.valid_until IS NULL OR e.valid_until>now())) evidence_recency
 FROM aios_reasoning_evidence re JOIN aios_assurance_evidence e USING(evidence_id)
 GROUP BY re.reasoning_id
), latest_test AS (
 SELECT DISTINCT ON (test_id) test_id,status,execution_time,valid_until
 FROM aios_assurance_results
 ORDER BY test_id,execution_time DESC,result_id DESC
), test_quality AS (
 SELECT l.reasoning_id,
  100.0*COUNT(*) FILTER(WHERE t.status='VERIFIED' AND (t.valid_until IS NULL OR t.valid_until>now()))
   /NULLIF(COUNT(*),0) test_pass_rate
 FROM aios_reasoning_test_links l JOIN latest_test t USING(test_id)
 GROUP BY l.reasoning_id
)
SELECT r.reasoning_id,r.confidence_score model_reported_confidence,
 e.evidence_quality,e.evidence_recency,t.test_pass_rate,CASE WHEN se.evidence_id IS NOT NULL THEN s.reliability_score END source_reliability,
 CASE WHEN e.evidence_quality IS NULL OR e.evidence_recency IS NULL OR t.test_pass_rate IS NULL
   OR s.reliability_score IS NULL THEN NULL
 ELSE ROUND((e.evidence_quality*e.evidence_recency*t.test_pass_rate*s.reliability_score)
   /1000000.0,2) END evidence_grounded_confidence
FROM aios_reasoning_chains r
JOIN aios_observations o USING(observation_id)
LEFT JOIN evidence_quality e USING(reasoning_id)
LEFT JOIN test_quality t USING(reasoning_id)
LEFT JOIN aios_reasoning_source_reliability s ON s.source_type=o.source_type
 AND s.valid_from<=now() AND (s.valid_until IS NULL OR s.valid_until>now())
LEFT JOIN aios_assurance_evidence se ON se.evidence_id=s.evidence_id
 AND se.integrity_status='VERIFIED' AND (se.valid_until IS NULL OR se.valid_until>now());

COMMIT;
