-- QQQ Omega Algorithm Mesh: event ledger, REC evidence and trust/risk metrics.
CREATE TABLE algorithm_dispatch_events (
  dispatch_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  event_key text NOT NULL CHECK (length(trim(event_key)) BETWEEN 1 AND 160),
  event_type text NOT NULL CHECK (event_type IN ('observation','dependency_change','contradiction','value_review','forecast_request','strategic_horizon','governance_review','learning_review')),
  engine_ids text[] NOT NULL CHECK (cardinality(engine_ids) BETWEEN 1 AND 15),
  selected_algorithms text[] NOT NULL DEFAULT '{}',
  lifecycle jsonb NOT NULL,
  algorithm_catalogue_version text NOT NULL,
  evidence_refs uuid[] NOT NULL DEFAULT '{}',
  execution_started boolean NOT NULL DEFAULT false CHECK (execution_started = false),
  execution_authorized boolean NOT NULL DEFAULT false CHECK (execution_authorized = false),
  final_state text NOT NULL DEFAULT 'SLEEP' CHECK (final_state = 'SLEEP'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, event_key)
);
CREATE INDEX algorithm_dispatch_tenant_time_idx ON algorithm_dispatch_events(tenant_id, created_at DESC);

CREATE TABLE rec_recommendations (
  recommendation_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  event_id uuid REFERENCES algorithm_dispatch_events(dispatch_id) ON DELETE RESTRICT,
  recommendation_score numeric NOT NULL CHECK (recommendation_score BETWEEN 0 AND 100),
  outcome text NOT NULL CHECK (outcome IN ('HOLD','ASK','ESCALATE','WAIT','RECOMMEND')),
  gate text NOT NULL,
  dimensions jsonb NOT NULL,
  evidence_refs uuid[] NOT NULL DEFAULT '{}',
  execution_authorized boolean NOT NULL DEFAULT false CHECK (execution_authorized = false),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rec_recommendations_tenant_time_idx ON rec_recommendations(tenant_id, created_at DESC);

CREATE TABLE trust_risk_metric_observations (
  metric_observation_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  metric_id text NOT NULL CHECK (length(trim(metric_id)) BETWEEN 1 AND 100),
  metric_type text NOT NULL CHECK (metric_type IN ('trust','risk')),
  value numeric CHECK (value BETWEEN 0 AND 100),
  status text NOT NULL CHECK (status IN ('MEASURED','UNKNOWN','NOT_APPLICABLE')),
  unit text NOT NULL,
  source_ref text,
  measured_at timestamptz,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'MEASURED' AND value IS NOT NULL AND measured_at IS NOT NULL) OR
         (status IN ('UNKNOWN','NOT_APPLICABLE') AND value IS NULL))
);
CREATE INDEX trust_risk_tenant_metric_time_idx ON trust_risk_metric_observations(tenant_id, metric_id, recorded_at DESC);

ALTER TABLE algorithm_dispatch_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE rec_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE trust_risk_metric_observations ENABLE ROW LEVEL SECURITY;
CREATE POLICY algorithm_dispatch_tenant_isolation ON algorithm_dispatch_events
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY rec_recommendations_tenant_isolation ON rec_recommendations
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY trust_risk_metrics_tenant_isolation ON trust_risk_metric_observations
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
