-- QQQ Omega Core: PostgreSQL 15+. Apply through a controlled migration runner.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE tenants (
  tenant_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_key text NOT NULL UNIQUE CHECK (length(trim(tenant_key)) BETWEEN 2 AND 120),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE objectives (
  objective_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 240),
  owner text NOT NULL CHECK (length(trim(owner)) BETWEEN 1 AND 160),
  status text NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('PROPOSED','ACTIVE','PAUSED','CLOSED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  UNIQUE (tenant_id, objective_id)
);
CREATE INDEX objectives_tenant_status_idx ON objectives(tenant_id, status);

CREATE TABLE kpis (
  kpi_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  objective_id uuid NOT NULL,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 160),
  formula text NOT NULL CHECK (length(trim(formula)) > 0),
  target numeric NOT NULL,
  baseline numeric,
  unit text NOT NULL CHECK (length(trim(unit)) BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, objective_id) REFERENCES objectives(tenant_id, objective_id) ON DELETE RESTRICT
);
CREATE INDEX kpis_tenant_objective_idx ON kpis(tenant_id, objective_id);

CREATE TABLE evidence (
  evidence_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  objective_id uuid,
  source text NOT NULL CHECK (length(trim(source)) BETWEEN 1 AND 500),
  evidence_type text NOT NULL CHECK (evidence_type IN ('FACT','OBSERVATION','INFERENCE','HYPOTHESIS','SCENARIO','FORECAST')),
  confidence numeric NOT NULL CHECK (confidence BETWEEN 0 AND 100),
  observed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  content_hash char(64) CHECK (content_hash IS NULL OR content_hash ~ '^[0-9a-fA-F]{64}$'),
  provenance jsonb NOT NULL DEFAULT '{}'::jsonb,
  FOREIGN KEY (tenant_id, objective_id) REFERENCES objectives(tenant_id, objective_id) ON DELETE RESTRICT
);
CREATE INDEX evidence_tenant_observed_idx ON evidence(tenant_id, observed_at DESC);

CREATE TABLE decisions (
  decision_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  objective_id uuid NOT NULL,
  rationale text NOT NULL CHECK (length(trim(rationale)) BETWEEN 1 AND 4000),
  risk_score numeric CHECK (risk_score BETWEEN 0 AND 100),
  value_score numeric CHECK (value_score BETWEEN 0 AND 100),
  wisdom_score numeric CHECK (wisdom_score BETWEEN 0 AND 100),
  status text NOT NULL DEFAULT 'HOLD' CHECK (status IN ('HOLD','PROPOSED','REJECTED','REVIEWED')),
  execution_authorized boolean NOT NULL DEFAULT false CHECK (execution_authorized = false),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, objective_id) REFERENCES objectives(tenant_id, objective_id) ON DELETE RESTRICT
);

CREATE TABLE contradictions (
  contradiction_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  contradiction_type text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('NONE','LOW','MEDIUM','HIGH','CRITICAL','UNKNOWN')),
  resolution_status text NOT NULL DEFAULT 'OPEN' CHECK (resolution_status IN ('OPEN','UNDER_REVIEW','RESOLVED','ACCEPTED_RISK')),
  evidence_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE scenarios (
  scenario_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  scenario_type text NOT NULL,
  impact numeric CHECK (impact BETWEEN 0 AND 100),
  likelihood numeric CHECK (likelihood BETWEEN 0 AND 100),
  resilience numeric CHECK (resilience BETWEEN 0 AND 100),
  assumptions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE governance_reviews (
  review_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  decision_id uuid NOT NULL REFERENCES decisions(decision_id) ON DELETE RESTRICT,
  reviewer_principal text NOT NULL,
  risk_level text NOT NULL CHECK (risk_level IN ('LOW','MEDIUM','HIGH','CRITICAL','UNKNOWN')),
  approval_level text NOT NULL CHECK (approval_level IN ('REVIEW_ONLY','HUMAN_APPROVAL_REQUIRED','REJECT')),
  outcome text NOT NULL CHECK (outcome IN ('HOLD','ESCALATE','REJECT','REVIEW_PASS')),
  approved boolean NOT NULL DEFAULT false,
  execution_authorized boolean NOT NULL DEFAULT false CHECK (execution_authorized = false),
  reviewed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE wisdom_rules (
  rule_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_name text NOT NULL UNIQUE,
  min_evidence_score numeric NOT NULL CHECK (min_evidence_score BETWEEN 0 AND 100),
  max_risk_score numeric NOT NULL CHECK (max_risk_score BETWEEN 0 AND 100),
  enabled boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_events (
  audit_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  principal text NOT NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  outcome text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_tenant_time_idx ON audit_events(tenant_id, occurred_at DESC);

-- Tenant isolation is a second line of defense; applications must set this per transaction.
ALTER TABLE objectives ENABLE ROW LEVEL SECURITY;
ALTER TABLE kpis ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE contradictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE governance_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE wisdom_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY objectives_tenant_isolation ON objectives USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY kpis_tenant_isolation ON kpis USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY evidence_tenant_isolation ON evidence USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY decisions_tenant_isolation ON decisions USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY contradictions_tenant_isolation ON contradictions USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY scenarios_tenant_isolation ON scenarios USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY governance_reviews_tenant_isolation ON governance_reviews USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY wisdom_rules_tenant_isolation ON wisdom_rules USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY audit_events_tenant_isolation ON audit_events USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
