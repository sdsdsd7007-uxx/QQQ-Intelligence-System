-- QQQ V50 relational reference model
-- Target: PostgreSQL 17+ / Supabase PostgreSQL.
-- NOT applied to any connected database by this change.
-- The schema is intentionally unexposed. No GRANT statements or RLS policies are supplied:
-- RLS + no policies is fail-closed until Q identity/policy controls receive independent review.
-- Append-only intent is an application contract, not proof of tamper-proof storage.
-- Store protected evidence references, not secrets or direct personal data, in JSON payloads.

BEGIN;
CREATE SCHEMA IF NOT EXISTS qqq_v50;
COMMENT ON SCHEMA qqq_v50 IS 'QQQ V50 reference model; proposed and not deployed. Keep unexposed until security review.';

CREATE TABLE qqq_v50.enterprise_node (
  node_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  canonical_domain text NOT NULL CHECK (canonical_domain IN ('Q','Z','QZ','QQQ','SIN')),
  integration_ref text,
  node_type text NOT NULL CHECK (node_type IN ('THEME','CAPABILITY','PROGRAMME','PROJECT','WORKSTREAM','TASK','DELIVERABLE','VALUE_STREAM','POLICY','GOAL','KNOWLEDGE_ASSET','DECISION','RISK','SCENARIO','AGENT_ROLE')),
  stable_code text NOT NULL,
  name text NOT NULL,
  description text,
  lifecycle_state text NOT NULL DEFAULT 'PROPOSED' CHECK (lifecycle_state IN ('DRAFT','PROPOSED','ACTIVE','ON_HOLD','RETIRED')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  owner_ref text NOT NULL DEFAULT 'UNASSIGNED',
  evidence_status text NOT NULL DEFAULT 'UNKNOWN' CHECK (evidence_status IN ('VERIFIED','REPORTED','ESTIMATED','STALE','UNKNOWN','NOT_CONNECTED')),
  source_ref text,
  effective_from timestamptz NOT NULL DEFAULT now(),
  effective_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, canonical_domain, stable_code, version),
  UNIQUE (tenant_id, node_id),
  CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE TABLE qqq_v50.enterprise_edge (
  edge_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  from_node_id uuid NOT NULL,
  to_node_id uuid NOT NULL,
  edge_type text NOT NULL CHECK (edge_type IN ('PARENT_OF','DEPENDS_ON','CONTRIBUTES_TO','EVIDENCED_BY','GOVERNED_BY','MEASURED_BY','OWNED_BY','DERIVED_FROM','CONTRADICTS','SUPERSEDES','IMPLEMENTS')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  evidence_status text NOT NULL DEFAULT 'UNKNOWN' CHECK (evidence_status IN ('VERIFIED','REPORTED','ESTIMATED','STALE','UNKNOWN','NOT_CONNECTED')),
  source_ref text,
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, from_node_id) REFERENCES qqq_v50.enterprise_node (tenant_id, node_id),
  FOREIGN KEY (tenant_id, to_node_id) REFERENCES qqq_v50.enterprise_node (tenant_id, node_id),
  UNIQUE (tenant_id, edge_id),
  CHECK (from_node_id <> to_node_id),
  CHECK (valid_to IS NULL OR valid_to > valid_from)
);

CREATE TABLE qqq_v50.evidence_reference (
  evidence_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  subject_node_id uuid,
  source_system text NOT NULL,
  source_ref text NOT NULL,
  source_family text,
  content_sha256 char(64),
  evidence_status text NOT NULL CHECK (evidence_status IN ('VERIFIED','REPORTED','ESTIMATED','STALE','UNKNOWN','NOT_CONNECTED','CONFLICTED')),
  rights_status text NOT NULL DEFAULT 'UNKNOWN' CHECK (rights_status IN ('CLEARED','RESTRICTED','EXPIRED','UNKNOWN')),
  observed_at timestamptz NOT NULL,
  expires_at timestamptz,
  reviewer_ref text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, subject_node_id) REFERENCES qqq_v50.enterprise_node (tenant_id, node_id),
  UNIQUE (tenant_id, evidence_id),
  CHECK (content_sha256 IS NULL OR content_sha256 ~ '^[0-9A-Fa-f]{64}$'),
  CHECK (expires_at IS NULL OR expires_at > observed_at)
);

CREATE TABLE qqq_v50.event_record (
  event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  event_type text NOT NULL,
  schema_version text NOT NULL,
  subject_type text NOT NULL,
  subject_id text NOT NULL,
  occurred_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  actor_type text NOT NULL CHECK (actor_type IN ('HUMAN','AGENT','SERVICE','SYSTEM')),
  actor_ref text NOT NULL,
  correlation_id uuid NOT NULL,
  idempotency_key text,
  policy_version_ref text,
  data_classification text NOT NULL DEFAULT 'INTERNAL' CHECK (data_classification IN ('PUBLIC','INTERNAL','CONFIDENTIAL','RESTRICTED')),
  retention_until timestamptz,
  evidence_refs jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(evidence_refs) = 'array'),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  UNIQUE (tenant_id, event_id),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE TABLE qqq_v50.decision_record (
  decision_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  subject_node_id uuid,
  decision_type text NOT NULL,
  state text NOT NULL DEFAULT 'PROPOSED' CHECK (state IN ('PROPOSED','UNDER_REVIEW','HOLD','APPROVED_FOR_NEXT_STAGE','REJECTED','SUPERSEDED')),
  recommendation jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(recommendation) = 'object'),
  alternatives jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(alternatives) = 'array'),
  assumptions jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(assumptions) = 'array'),
  uncertainty jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(uncertainty) = 'object'),
  requester_ref text NOT NULL,
  author_ref text NOT NULL,
  owner_ref text NOT NULL DEFAULT 'UNASSIGNED',
  policy_version_ref text,
  evidence_status text NOT NULL DEFAULT 'UNKNOWN' CHECK (evidence_status IN ('VERIFIED','REPORTED','ESTIMATED','STALE','UNKNOWN','NOT_CONNECTED','CONFLICTED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  FOREIGN KEY (tenant_id, subject_node_id) REFERENCES qqq_v50.enterprise_node (tenant_id, node_id),
  UNIQUE (tenant_id, decision_id),
  CHECK (expires_at IS NULL OR expires_at > created_at)
);

CREATE TABLE qqq_v50.approval_record (
  approval_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  decision_id uuid NOT NULL,
  approval_role text NOT NULL CHECK (approval_role IN ('OWNER','INDEPENDENT_REVIEWER','RELEASE_APPROVER','SECURITY_REVIEWER')),
  approver_ref text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('APPROVED','REJECTED','HOLD')),
  scope jsonb NOT NULL CHECK (jsonb_typeof(scope) = 'object'),
  evidence_ref text NOT NULL,
  decided_at timestamptz NOT NULL,
  expires_at timestamptz,
  FOREIGN KEY (tenant_id, decision_id) REFERENCES qqq_v50.decision_record (tenant_id, decision_id),
  UNIQUE (tenant_id, approval_id),
  CHECK (expires_at IS NULL OR expires_at > decided_at)
);
COMMENT ON TABLE qqq_v50.approval_record IS 'Approval evidence only. Distinct-person checks belong in a separately reviewed authorization service.';

CREATE TABLE qqq_v50.policy_version (
  policy_id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  policy_key text NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  status text NOT NULL CHECK (status IN ('DRAFT','PROPOSED','APPROVED','RETIRED')),
  policy_body jsonb NOT NULL CHECK (jsonb_typeof(policy_body) = 'object'),
  content_sha256 char(64) NOT NULL CHECK (content_sha256 ~ '^[0-9A-Fa-f]{64}$'),
  owner_ref text NOT NULL DEFAULT 'UNASSIGNED',
  reviewer_ref text,
  approval_ref text,
  effective_from timestamptz,
  effective_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, policy_id),
  UNIQUE (tenant_id, policy_key, version),
  CHECK (effective_to IS NULL OR effective_from IS NULL OR effective_to > effective_from),
  CHECK (status <> 'APPROVED' OR (reviewer_ref IS NOT NULL AND approval_ref IS NOT NULL AND effective_from IS NOT NULL))
);

CREATE TABLE qqq_v50.agent_job_proposal (
  job_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  capability text NOT NULL CHECK (capability IN ('RESEARCH','ANALYSIS','PLANNING','EVIDENCE_AUDIT','RISK_REVIEW','SCENARIO_SIMULATION')),
  purpose text NOT NULL,
  requester_ref text NOT NULL,
  autonomy_ceiling text NOT NULL DEFAULT 'A3' CHECK (autonomy_ceiling IN ('A0','A1','A2','A3')),
  execution_mode text NOT NULL DEFAULT 'LOCAL_OFFLINE' CHECK (execution_mode IN ('LOCAL_OFFLINE','ISOLATED_SIMULATION')),
  network_enabled boolean NOT NULL DEFAULT false CHECK (network_enabled = false),
  execution_authorized boolean NOT NULL DEFAULT false CHECK (execution_authorized = false),
  state text NOT NULL DEFAULT 'PROPOSED' CHECK (state IN ('PROPOSED','HOLD','REVIEWED','CLOSED')),
  input_refs jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(input_refs) = 'array'),
  resource_budget jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(resource_budget) = 'object'),
  correlation_id uuid NOT NULL,
  idempotency_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  UNIQUE (tenant_id, job_id),
  UNIQUE (tenant_id, idempotency_key),
  CHECK (expires_at > created_at)
);
COMMENT ON TABLE qqq_v50.agent_job_proposal IS 'Proposal metadata only. No worker, scheduler, tool grant, network or execution adapter is included.';

CREATE TABLE qqq_v50.kpi_definition_version (
  kpi_id text NOT NULL,
  tenant_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  name text NOT NULL,
  formula text NOT NULL,
  unit text NOT NULL,
  scope_definition jsonb NOT NULL CHECK (jsonb_typeof(scope_definition) = 'object'),
  missing_value_policy text NOT NULL DEFAULT 'UNKNOWN_NOT_ZERO' CHECK (missing_value_policy IN ('UNKNOWN_NOT_ZERO','EXPLICIT_NULL','SUPPRESSED','NOT_APPLICABLE')),
  owner_ref text NOT NULL DEFAULT 'UNASSIGNED',
  reviewer_ref text,
  approval_ref text,
  status text NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('DRAFT','PROPOSED','APPROVED','RETIRED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, kpi_id, version)
);

CREATE TABLE qqq_v50.kpi_observation (
  observation_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  kpi_id text NOT NULL,
  kpi_version integer NOT NULL,
  observed_value numeric,
  value_state text NOT NULL CHECK (value_state IN ('OBSERVED','UNKNOWN','SUPPRESSED','NOT_APPLICABLE','ESTIMATED')),
  unit text NOT NULL,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  scope_ref text NOT NULL,
  source_refs jsonb NOT NULL CHECK (jsonb_typeof(source_refs) = 'array' AND jsonb_array_length(source_refs) > 0),
  uncertainty jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(uncertainty) = 'object'),
  quality_state text NOT NULL CHECK (quality_state IN ('PASS','HOLD','FAIL','NOT_ASSESSED')),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, kpi_id, kpi_version) REFERENCES qqq_v50.kpi_definition_version (tenant_id, kpi_id, version),
  UNIQUE (tenant_id, observation_id),
  CHECK (period_end > period_start),
  CHECK ((value_state = 'OBSERVED' AND observed_value IS NOT NULL) OR (value_state <> 'OBSERVED' AND observed_value IS NULL))
);

CREATE TABLE qqq_v50.scenario_run (
  scenario_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  subject_node_id uuid,
  model_ref text NOT NULL,
  model_version text NOT NULL,
  input_snapshot_ref text NOT NULL,
  assumptions jsonb NOT NULL CHECK (jsonb_typeof(assumptions) = 'array'),
  outputs jsonb NOT NULL CHECK (jsonb_typeof(outputs) = 'object'),
  uncertainty jsonb NOT NULL CHECK (jsonb_typeof(uncertainty) = 'object'),
  validation_ref text,
  run_mode text NOT NULL CHECK (run_mode IN ('LOCAL_SIMULATION','OFFLINE_ANALYSIS')),
  observed_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, subject_node_id) REFERENCES qqq_v50.enterprise_node (tenant_id, node_id),
  UNIQUE (tenant_id, scenario_id)
);

CREATE INDEX enterprise_node_tenant_type_idx ON qqq_v50.enterprise_node (tenant_id, node_type, lifecycle_state);
CREATE INDEX enterprise_edge_from_idx ON qqq_v50.enterprise_edge (tenant_id, from_node_id, edge_type);
CREATE INDEX enterprise_edge_to_idx ON qqq_v50.enterprise_edge (tenant_id, to_node_id, edge_type);
CREATE INDEX event_record_tenant_time_idx ON qqq_v50.event_record (tenant_id, occurred_at DESC);
CREATE INDEX evidence_reference_subject_idx ON qqq_v50.evidence_reference (tenant_id, subject_node_id, observed_at DESC);
CREATE INDEX decision_record_subject_idx ON qqq_v50.decision_record (tenant_id, subject_node_id);
CREATE INDEX approval_record_decision_idx ON qqq_v50.approval_record (tenant_id, decision_id);
CREATE INDEX scenario_run_subject_idx ON qqq_v50.scenario_run (tenant_id, subject_node_id);
CREATE INDEX kpi_observation_fk_idx ON qqq_v50.kpi_observation (tenant_id, kpi_id, kpi_version);
CREATE INDEX decision_record_state_idx ON qqq_v50.decision_record (tenant_id, state, created_at DESC);
CREATE INDEX agent_job_proposal_state_idx ON qqq_v50.agent_job_proposal (tenant_id, state, created_at DESC);
CREATE INDEX kpi_observation_lookup_idx ON qqq_v50.kpi_observation (tenant_id, kpi_id, period_end DESC);

-- Defense in depth: tables deny row access unless a separately reviewed policy is added.
-- Do not enable public role grants as part of this reference-model migration.
ALTER TABLE qqq_v50.enterprise_node ENABLE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.enterprise_node FORCE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.enterprise_edge ENABLE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.enterprise_edge FORCE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.evidence_reference ENABLE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.evidence_reference FORCE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.event_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.event_record FORCE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.decision_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.decision_record FORCE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.approval_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.approval_record FORCE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.policy_version ENABLE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.policy_version FORCE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.agent_job_proposal ENABLE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.agent_job_proposal FORCE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.kpi_definition_version ENABLE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.kpi_definition_version FORCE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.kpi_observation ENABLE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.kpi_observation FORCE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.scenario_run ENABLE ROW LEVEL SECURITY;
ALTER TABLE qqq_v50.scenario_run FORCE ROW LEVEL SECURITY;
COMMIT;
