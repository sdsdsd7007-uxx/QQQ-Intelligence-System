-- QQQ OMEGA-X Federated Identity, Hierarchy, Evidence, Trust, Reality and Memory.
-- PostgreSQL 15+. This is a target migration; run only after reviewed backup/restore rehearsal.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE federations (
  federation_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  federation_key text NOT NULL UNIQUE CHECK (length(trim(federation_key)) BETWEEN 2 AND 120),
  display_name text NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 240),
  status text NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('PROPOSED','ACTIVE','SUSPENDED','RETIRED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE regions (
  region_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  federation_id uuid NOT NULL REFERENCES federations(federation_id) ON DELETE RESTRICT,
  region_key text NOT NULL,
  display_name text NOT NULL,
  status text NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('PROPOSED','ACTIVE','SUSPENDED','RETIRED')),
  UNIQUE (federation_id, region_key),
  UNIQUE (region_id, federation_id)
);

CREATE TABLE countries (
  country_code char(2) PRIMARY KEY CHECK (country_code ~ '^[A-Z]{2}$'),
  country_name text NOT NULL CHECK (length(trim(country_name)) BETWEEN 1 AND 160),
  region_id uuid REFERENCES regions(region_id) ON DELETE RESTRICT,
  registry_source text NOT NULL DEFAULT 'UNVERIFIED',
  registry_version text NOT NULL DEFAULT 'UNVERIFIED',
  legal_profile_status text NOT NULL DEFAULT 'UNCONFIGURED'
    CHECK (legal_profile_status IN ('UNCONFIGURED','DRAFT','REVIEW_REQUIRED','APPROVED','ACTIVE','SUSPENDED')),
  legal_review_evidence_ref text,
  policy_version integer NOT NULL DEFAULT 1 CHECK (policy_version > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE jurisdictions (
  jurisdiction_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code char(2) NOT NULL REFERENCES countries(country_code) ON DELETE RESTRICT,
  jurisdiction_key text NOT NULL,
  jurisdiction_name text NOT NULL,
  jurisdiction_type text NOT NULL CHECK (jurisdiction_type IN ('NATIONAL','SUBNATIONAL','REGULATORY','SPECIAL')),
  policy_status text NOT NULL DEFAULT 'UNCONFIGURED'
    CHECK (policy_status IN ('UNCONFIGURED','DRAFT','REVIEW_REQUIRED','APPROVED','ACTIVE','SUSPENDED')),
  policy_version integer NOT NULL DEFAULT 1 CHECK (policy_version > 0),
  legal_review_evidence_ref text,
  UNIQUE (country_code, jurisdiction_key),
  UNIQUE (jurisdiction_id, country_code)
);

ALTER TABLE tenants ADD COLUMN country_code char(2);
ALTER TABLE tenants ADD COLUMN jurisdiction_id uuid;
ALTER TABLE tenants ADD CONSTRAINT tenants_country_fk
  FOREIGN KEY (country_code) REFERENCES countries(country_code) ON DELETE RESTRICT;
ALTER TABLE tenants ADD CONSTRAINT tenants_jurisdiction_country_fk
  FOREIGN KEY (jurisdiction_id, country_code)
  REFERENCES jurisdictions(jurisdiction_id, country_code) ON DELETE RESTRICT;
ALTER TABLE tenants ADD CONSTRAINT tenants_id_country_uq UNIQUE (tenant_id, country_code);
-- Existing rows remain NULL until a reviewed country/jurisdiction backfill is supplied.

CREATE TABLE principals (
  principal_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_type text NOT NULL CHECK (principal_type IN ('HUMAN','SERVICE','DEVICE','MODEL','AGENT')),
  display_label text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','ACTIVE','SUSPENDED','REVOKED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE countries ADD COLUMN legal_reviewed_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT;
ALTER TABLE jurisdictions ADD COLUMN legal_reviewed_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT;
ALTER TABLE countries ADD CONSTRAINT countries_legal_activation_requires_review
  CHECK (legal_profile_status NOT IN ('APPROVED','ACTIVE') OR (legal_review_evidence_ref IS NOT NULL AND legal_reviewed_by IS NOT NULL));
ALTER TABLE jurisdictions ADD CONSTRAINT jurisdictions_legal_activation_requires_review
  CHECK (policy_status NOT IN ('APPROVED','ACTIVE') OR (legal_review_evidence_ref IS NOT NULL AND legal_reviewed_by IS NOT NULL));

CREATE OR REPLACE FUNCTION qqq_require_country_scope_for_new_tenants() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' AND (NEW.country_code IS NULL OR NEW.jurisdiction_id IS NULL) THEN
    RAISE EXCEPTION 'New tenants require an explicit country and jurisdiction';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.country_code IS NOT NULL AND (NEW.country_code IS NULL OR NEW.jurisdiction_id IS NULL) THEN
    RAISE EXCEPTION 'Tenant country/jurisdiction scope cannot be cleared';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER tenants_require_geographic_scope
  BEFORE INSERT OR UPDATE OF country_code, jurisdiction_id ON tenants
  FOR EACH ROW EXECUTE FUNCTION qqq_require_country_scope_for_new_tenants();

CREATE TABLE external_identity_links (
  identity_link_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  issuer text NOT NULL,
  subject text NOT NULL,
  audience text NOT NULL,
  key_id text,
  auth_method text NOT NULL CHECK (auth_method IN ('OIDC','OAUTH2_CLIENT_CREDENTIALS','MTLS','HARDWARE_ATTESTATION','OTHER_REVIEWED')),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','VERIFIED','SUSPENDED','REVOKED')),
  verified_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  verified_at timestamptz,
  valid_from timestamptz,
  valid_to timestamptz,
  UNIQUE (issuer, subject, audience),
  CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_to > valid_from),
  CHECK (status <> 'VERIFIED' OR (verified_at IS NOT NULL AND verified_by IS NOT NULL AND verified_by <> principal_id)),
  CHECK (verified_by IS NULL OR verified_by <> principal_id)
);

CREATE TABLE federation_memberships (
  membership_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  federation_id uuid NOT NULL REFERENCES federations(federation_id) ON DELETE RESTRICT,
  principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  membership_status text NOT NULL DEFAULT 'PENDING' CHECK (membership_status IN ('PENDING','ACTIVE','SUSPENDED','REVOKED','EXPIRED')),
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  approved_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (federation_id, principal_id, membership_id),
  CHECK (valid_to IS NULL OR valid_to > valid_from),
  CHECK (membership_status <> 'ACTIVE' OR approved_by IS NOT NULL),
  CHECK (approved_by IS NULL OR approved_by <> principal_id)
);

CREATE TABLE country_memberships (
  membership_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code char(2) NOT NULL REFERENCES countries(country_code) ON DELETE RESTRICT,
  principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  membership_status text NOT NULL DEFAULT 'PENDING' CHECK (membership_status IN ('PENDING','ACTIVE','SUSPENDED','REVOKED','EXPIRED')),
  purpose_scope text[] NOT NULL DEFAULT '{}',
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  approved_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_code, principal_id, membership_id),
  CHECK (valid_to IS NULL OR valid_to > valid_from),
  CHECK (membership_status <> 'ACTIVE' OR approved_by IS NOT NULL),
  CHECK (approved_by IS NULL OR approved_by <> principal_id)
);

CREATE TABLE tenant_memberships (
  membership_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  membership_status text NOT NULL DEFAULT 'PENDING' CHECK (membership_status IN ('PENDING','ACTIVE','SUSPENDED','REVOKED','EXPIRED')),
  purpose_scope text[] NOT NULL DEFAULT '{}',
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  approved_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, principal_id, membership_id),
  CHECK (valid_to IS NULL OR valid_to > valid_from),
  CHECK (membership_status <> 'ACTIVE' OR approved_by IS NOT NULL),
  CHECK (approved_by IS NULL OR approved_by <> principal_id)
);

CREATE TABLE role_registry (
  role_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_key text NOT NULL UNIQUE,
  display_name text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('PROPOSED','ACTIVE','RETIRED')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0)
);

CREATE TABLE permission_registry (
  permission_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  permission_key text NOT NULL UNIQUE,
  resource_type text NOT NULL,
  action text NOT NULL,
  description text NOT NULL DEFAULT '',
  risk_class text NOT NULL DEFAULT 'LOW' CHECK (risk_class IN ('LOW','MEDIUM','HIGH','CRITICAL'))
);

CREATE TABLE role_permissions (
  role_id uuid NOT NULL REFERENCES role_registry(role_id) ON DELETE RESTRICT,
  permission_id uuid NOT NULL REFERENCES permission_registry(permission_id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE hierarchy_nodes (
  node_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_node_id uuid REFERENCES hierarchy_nodes(node_id) ON DELETE RESTRICT,
  node_type text NOT NULL CHECK (node_type IN ('PLANET','FEDERATION','REGION','COUNTRY','JURISDICTION','TENANT','PORTFOLIO','PROJECT','DOMAIN','WORKSTREAM','SUBPROJECT','COMPONENT','WORK_ITEM')),
  node_key text NOT NULL,
  node_name text NOT NULL,
  federation_id uuid REFERENCES federations(federation_id) ON DELETE RESTRICT,
  region_id uuid REFERENCES regions(region_id) ON DELETE RESTRICT,
  country_code char(2) REFERENCES countries(country_code) ON DELETE RESTRICT,
  jurisdiction_id uuid REFERENCES jurisdictions(jurisdiction_id) ON DELETE RESTRICT,
  tenant_id uuid REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  lifecycle_status text NOT NULL DEFAULT 'PROPOSED' CHECK (lifecycle_status IN ('PROPOSED','ACTIVE','PAUSED','RETIRED')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (node_type, node_key, tenant_id),
  UNIQUE (tenant_id, node_id),
  CHECK (parent_node_id IS NULL OR parent_node_id <> node_id),
  CHECK (node_type <> 'FEDERATION' OR federation_id IS NOT NULL),
  CHECK (node_type <> 'REGION' OR region_id IS NOT NULL),
  CHECK (node_type <> 'COUNTRY' OR country_code IS NOT NULL),
  CHECK (node_type <> 'JURISDICTION' OR jurisdiction_id IS NOT NULL),
  CHECK (node_type <> 'TENANT' OR (tenant_id IS NOT NULL AND country_code IS NOT NULL AND jurisdiction_id IS NOT NULL)),
  CHECK (node_type NOT IN ('PORTFOLIO','PROJECT','DOMAIN','WORKSTREAM','SUBPROJECT','COMPONENT','WORK_ITEM') OR tenant_id IS NOT NULL)
);
CREATE INDEX hierarchy_nodes_parent_idx ON hierarchy_nodes(parent_node_id);
CREATE INDEX hierarchy_nodes_tenant_type_idx ON hierarchy_nodes(tenant_id, node_type);

CREATE OR REPLACE FUNCTION qqq_prevent_hierarchy_cycle() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE cycle_found boolean;
BEGIN
  IF NEW.parent_node_id IS NULL THEN RETURN NEW; END IF;
  WITH RECURSIVE ancestors(node_id, parent_node_id) AS (
    SELECT node_id, parent_node_id FROM hierarchy_nodes WHERE node_id = NEW.parent_node_id
    UNION ALL
    SELECT n.node_id, n.parent_node_id FROM hierarchy_nodes n
      JOIN ancestors a ON n.node_id = a.parent_node_id
  )
  SELECT EXISTS(SELECT 1 FROM ancestors WHERE node_id = NEW.node_id) INTO cycle_found;
  IF cycle_found THEN RAISE EXCEPTION 'Hierarchy cycle detected'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER hierarchy_nodes_no_cycle
  BEFORE INSERT OR UPDATE OF parent_node_id ON hierarchy_nodes
  FOR EACH ROW EXECUTE FUNCTION qqq_prevent_hierarchy_cycle();

CREATE OR REPLACE FUNCTION qqq_validate_hierarchy_parent() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE p hierarchy_nodes%ROWTYPE;
DECLARE expected_parent text;
BEGIN
  IF NEW.node_type = 'PLANET' THEN
    IF NEW.parent_node_id IS NOT NULL THEN RAISE EXCEPTION 'PLANET is the hierarchy root'; END IF;
    RETURN NEW;
  END IF;
  IF NEW.parent_node_id IS NULL THEN RAISE EXCEPTION 'Non-root hierarchy nodes require a parent'; END IF;
  SELECT * INTO p FROM hierarchy_nodes WHERE node_id = NEW.parent_node_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Hierarchy parent not found'; END IF;
  expected_parent := CASE NEW.node_type
    WHEN 'FEDERATION' THEN 'PLANET'
    WHEN 'REGION' THEN 'FEDERATION'
    WHEN 'COUNTRY' THEN 'REGION'
    WHEN 'JURISDICTION' THEN 'COUNTRY'
    WHEN 'TENANT' THEN 'JURISDICTION'
    WHEN 'PORTFOLIO' THEN 'TENANT'
    WHEN 'PROJECT' THEN 'PORTFOLIO'
    WHEN 'DOMAIN' THEN 'PROJECT'
    WHEN 'WORKSTREAM' THEN 'DOMAIN'
    WHEN 'SUBPROJECT' THEN 'WORKSTREAM'
    WHEN 'COMPONENT' THEN 'SUBPROJECT'
    WHEN 'WORK_ITEM' THEN 'COMPONENT'
    ELSE NULL
  END;
  IF p.node_type IS DISTINCT FROM expected_parent THEN
    RAISE EXCEPTION 'Invalid hierarchy parent type for %: expected %', NEW.node_type, expected_parent;
  END IF;
  IF p.tenant_id IS NOT NULL AND NEW.tenant_id IS DISTINCT FROM p.tenant_id THEN
    RAISE EXCEPTION 'Tenant scope cannot escape its hierarchy parent';
  END IF;
  IF p.country_code IS NOT NULL AND NEW.country_code IS DISTINCT FROM p.country_code THEN
    RAISE EXCEPTION 'Country scope cannot escape its hierarchy parent';
  END IF;
  IF p.jurisdiction_id IS NOT NULL AND NEW.jurisdiction_id IS DISTINCT FROM p.jurisdiction_id THEN
    RAISE EXCEPTION 'Jurisdiction scope cannot escape its hierarchy parent';
  END IF;
  IF p.federation_id IS NOT NULL AND NEW.federation_id IS DISTINCT FROM p.federation_id THEN
    RAISE EXCEPTION 'Federation scope cannot escape its hierarchy parent';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER hierarchy_nodes_parent_scope
  BEFORE INSERT OR UPDATE OF parent_node_id, node_type, federation_id, country_code, jurisdiction_id, tenant_id
  ON hierarchy_nodes
  FOR EACH ROW EXECUTE FUNCTION qqq_validate_hierarchy_parent();

CREATE TABLE authorization_grants (
  grant_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  membership_type text NOT NULL CHECK (membership_type IN ('FEDERATION','COUNTRY','TENANT')),
  membership_id uuid NOT NULL,
  role_id uuid NOT NULL REFERENCES role_registry(role_id) ON DELETE RESTRICT,
  permission_id uuid NOT NULL REFERENCES permission_registry(permission_id) ON DELETE RESTRICT,
  scope_node_id uuid NOT NULL REFERENCES hierarchy_nodes(node_id) ON DELETE RESTRICT,
  purpose text NOT NULL CHECK (length(trim(purpose)) BETWEEN 1 AND 240),
  classification_ceiling text NOT NULL CHECK (classification_ceiling IN ('PUBLIC','INTERNAL','CONFIDENTIAL','RESTRICTED')),
  valid_from timestamptz NOT NULL,
  valid_to timestamptz NOT NULL,
  grant_status text NOT NULL DEFAULT 'PENDING' CHECK (grant_status IN ('PENDING','ACTIVE','SUSPENDED','REVOKED','EXPIRED')),
  granted_by uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  approved_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_to > valid_from),
  CHECK (grant_status <> 'ACTIVE' OR approved_by IS NOT NULL),
  CHECK (granted_by <> principal_id),
  CHECK (approved_by IS NULL OR approved_by <> principal_id),
  CHECK (approved_by IS NULL OR approved_by <> granted_by)
);
CREATE INDEX authorization_grants_subject_scope_idx ON authorization_grants(principal_id, scope_node_id, grant_status, valid_to);

CREATE TABLE approval_grants (
  approval_grant_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  subject_principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  approver_principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid NOT NULL,
  purpose text NOT NULL,
  scope_node_id uuid NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_to timestamptz NOT NULL,
  single_use boolean NOT NULL DEFAULT true,
  used_at timestamptz,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','USED','REVOKED','EXPIRED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (subject_principal_id <> approver_principal_id),
  CHECK (valid_to > valid_from),
  CHECK (used_at IS NULL OR single_use),
  CHECK (status NOT IN ('APPROVED','USED') OR (approver_principal_id IS NOT NULL AND valid_to > now())),
  FOREIGN KEY (tenant_id, scope_node_id) REFERENCES hierarchy_nodes(tenant_id, node_id) ON DELETE RESTRICT
);

CREATE TABLE capability_registry (
  capability_id text PRIMARY KEY CHECK (length(trim(capability_id)) BETWEEN 3 AND 120),
  capability_name text NOT NULL,
  capability_type text NOT NULL CHECK (capability_type IN ('ENGINE','SHARED_SERVICE','ALGORITHM','MODEL','ADAPTER','FABRIC')),
  family text NOT NULL,
  version text NOT NULL,
  owner_role text NOT NULL,
  lifecycle_state text NOT NULL DEFAULT 'PROPOSED'
    CHECK (lifecycle_state IN ('PROPOSED','REGISTERED','VALIDATED','APPROVED','AVAILABLE','DEPRECATED','RESERVED_NOT_DEFINED')),
  risk_classification text NOT NULL DEFAULT 'UNKNOWN' CHECK (risk_classification IN ('LOW','MEDIUM','HIGH','CRITICAL','UNKNOWN')),
  autonomy_ceiling text NOT NULL DEFAULT 'ADVISORY_ONLY',
  resource_budget jsonb NOT NULL DEFAULT '{}'::jsonb,
  network_requirement text NOT NULL DEFAULT 'NONE' CHECK (network_requirement IN ('NONE','OPTIONAL','REQUIRED','UNKNOWN')),
  evidence_requirements jsonb NOT NULL DEFAULT '[]'::jsonb,
  trust_requirements jsonb NOT NULL DEFAULT '[]'::jsonb,
  test_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  kpi_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  provenance jsonb NOT NULL DEFAULT '{}'::jsonb,
  execution_authority boolean NOT NULL DEFAULT false CHECK (execution_authority = false),
  registered_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  approved_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  approved_at timestamptz,
  registered_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (lifecycle_state NOT IN ('REGISTERED','VALIDATED','APPROVED','AVAILABLE','DEPRECATED') OR registered_by IS NOT NULL),
  CHECK (lifecycle_state NOT IN ('APPROVED','AVAILABLE') OR (approved_by IS NOT NULL AND approved_at IS NOT NULL))
);

CREATE TABLE capability_dependencies (
  capability_id text NOT NULL REFERENCES capability_registry(capability_id) ON DELETE RESTRICT,
  depends_on_capability_id text NOT NULL REFERENCES capability_registry(capability_id) ON DELETE RESTRICT,
  dependency_type text NOT NULL CHECK (dependency_type IN ('REQUIRED','OPTIONAL','ALTERNATIVE')),
  version_constraint text NOT NULL DEFAULT '*',
  PRIMARY KEY (capability_id, depends_on_capability_id),
  CHECK (capability_id <> depends_on_capability_id)
);

CREATE TABLE capability_consumers (
  capability_id text NOT NULL REFERENCES capability_registry(capability_id) ON DELETE RESTRICT,
  consumer_id text NOT NULL,
  consumer_type text NOT NULL CHECK (consumer_type IN ('AUTO_ENGINE','OMEGA_FABRIC','QQQ_CORE','HPIT','MASIA','S03','S04')),
  status text NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('PROPOSED','VALIDATED','APPROVED','AVAILABLE','RETIRED')),
  PRIMARY KEY (capability_id, consumer_id, consumer_type)
);

ALTER TABLE evidence ADD CONSTRAINT evidence_tenant_id_uq UNIQUE (tenant_id, evidence_id);

CREATE TABLE object_evidence_links (
  link_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  evidence_id uuid NOT NULL,
  object_type text NOT NULL CHECK (object_type IN ('OBJECTIVE','KPI','DECISION','RISK','SCENARIO','VALUE','APPROVAL','OUTCOME','PRINCIPAL','CAPABILITY','ASSESSMENT','MEMORY')),
  object_id uuid NOT NULL,
  relation_type text NOT NULL CHECK (relation_type IN ('SUPPORTS','CONTRADICTS','DEPENDS_ON','INFLUENCES','VERIFIES','AUTHORIZES','CREATES','LEARNS_FROM')),
  link_reason text NOT NULL,
  linked_by uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  supersedes_link_id uuid REFERENCES object_evidence_links(link_id) ON DELETE RESTRICT,
  link_hash char(64) NOT NULL CHECK (link_hash ~ '^[0-9a-fA-F]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, evidence_id) REFERENCES evidence(tenant_id, evidence_id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, evidence_id, object_type, object_id, relation_type, link_hash)
);
CREATE INDEX object_evidence_links_object_idx ON object_evidence_links(tenant_id, object_type, object_id);

CREATE TABLE universal_knowledge_graph_edges (
  edge_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  subject_type text NOT NULL,
  subject_id uuid NOT NULL,
  predicate text NOT NULL CHECK (predicate IN ('SUPPORTS','CONTRADICTS','DEPENDS_ON','INFLUENCES','VERIFIES','AUTHORIZES','CREATES','LEARNS_FROM')),
  object_type text NOT NULL,
  object_id uuid NOT NULL,
  evidence_id uuid NOT NULL,
  confidence numeric CHECK (confidence BETWEEN 0 AND 1),
  valid_from timestamptz,
  valid_to timestamptz,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, evidence_id) REFERENCES evidence(tenant_id, evidence_id) ON DELETE RESTRICT,
  CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_to > valid_from)
);
CREATE INDEX knowledge_graph_subject_idx ON universal_knowledge_graph_edges(tenant_id, subject_type, subject_id);
CREATE INDEX knowledge_graph_object_idx ON universal_knowledge_graph_edges(tenant_id, object_type, object_id);

CREATE TABLE trust_assessments (
  trust_assessment_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  subject_type text NOT NULL,
  subject_id uuid NOT NULL,
  subject_principal_id uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  assessor_principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  verifier_principal_id uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  verified_at timestamptz,
  evidence_score numeric CHECK (evidence_score BETWEEN 0 AND 100),
  verification_score numeric CHECK (verification_score BETWEEN 0 AND 100),
  auditability_score numeric CHECK (auditability_score BETWEEN 0 AND 100),
  repeatability_score numeric CHECK (repeatability_score BETWEEN 0 AND 100),
  uncertainty_score numeric CHECK (uncertainty_score BETWEEN 0 AND 100),
  trust_score numeric CHECK (trust_score BETWEEN 0 AND 100),
  formula_version text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','ASSESSED','VERIFIED','REJECTED','UNKNOWN')),
  evidence_refs uuid[] NOT NULL DEFAULT '{}',
  assessed_at timestamptz NOT NULL DEFAULT now(),
  CHECK (subject_principal_id IS NULL OR assessor_principal_id <> subject_principal_id),
  CHECK (status <> 'VERIFIED' OR (trust_score IS NOT NULL AND verification_score IS NOT NULL AND verifier_principal_id IS NOT NULL AND verified_at IS NOT NULL)),
  CHECK (verifier_principal_id IS NULL OR verifier_principal_id <> assessor_principal_id),
  CHECK (subject_principal_id IS NULL OR verifier_principal_id IS NULL OR verifier_principal_id <> subject_principal_id)
);
CREATE INDEX trust_assessments_subject_idx ON trust_assessments(tenant_id, subject_type, subject_id, assessed_at DESC);

CREATE TABLE reality_assessments (
  reality_assessment_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  subject_type text NOT NULL,
  subject_id uuid NOT NULL,
  declared_state text NOT NULL,
  observed_state text,
  verified_state text,
  verification_status text NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING','OBSERVED','VERIFIED','DISPUTED','UNKNOWN','EXPIRED')),
  declared_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  verifier_principal_id uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  verification_method text,
  verification_evidence_refs uuid[] NOT NULL DEFAULT '{}',
  observed_at timestamptz,
  verified_at timestamptz,
  freshness_expires_at timestamptz,
  CHECK (verifier_principal_id IS NULL OR declared_by IS NULL OR verifier_principal_id <> declared_by),
  CHECK (verification_status <> 'VERIFIED' OR (verified_state IS NOT NULL AND verifier_principal_id IS NOT NULL AND verified_at IS NOT NULL)),
  CHECK (freshness_expires_at IS NULL OR observed_at IS NULL OR freshness_expires_at > observed_at)
);
CREATE INDEX reality_assessments_subject_idx ON reality_assessments(tenant_id, subject_type, subject_id, observed_at DESC);

CREATE TABLE intelligence_assessments (
  assessment_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  engine_id text NOT NULL,
  capability_version text NOT NULL,
  model_version text,
  analysis jsonb NOT NULL,
  evidence_refs uuid[] NOT NULL DEFAULT '{}',
  assumptions jsonb NOT NULL DEFAULT '[]'::jsonb,
  confidence numeric CHECK (confidence BETWEEN 0 AND 1),
  uncertainty numeric CHECK (uncertainty BETWEEN 0 AND 1),
  known_limitations jsonb NOT NULL DEFAULT '[]'::jsonb,
  alternative_explanations jsonb NOT NULL DEFAULT '[]'::jsonb,
  contradictions jsonb NOT NULL DEFAULT '[]'::jsonb,
  data_freshness jsonb NOT NULL DEFAULT '{}'::jsonb,
  independent_verification text NOT NULL DEFAULT 'PENDING'
    CHECK (independent_verification IN ('PENDING','VERIFIED','REJECTED','NOT_REQUIRED','UNKNOWN')),
  created_by uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  verified_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  verified_at timestamptz,
  recommendation_status text NOT NULL DEFAULT 'REVIEW_REQUIRED'
    CHECK (recommendation_status IN ('DRAFT','REVIEW_REQUIRED','ACCEPTED','REJECTED','SUPERSEDED')),
  execution_authorized boolean NOT NULL DEFAULT false CHECK (execution_authorized = false),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (verified_by IS NULL OR verified_by <> created_by),
  CHECK (independent_verification <> 'VERIFIED' OR (verified_by IS NOT NULL AND verified_at IS NOT NULL))
);
CREATE INDEX intelligence_assessments_engine_idx ON intelligence_assessments(tenant_id, engine_id, created_at DESC);

CREATE TABLE wisdom_assessments (
  wisdom_assessment_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  subject_type text NOT NULL,
  subject_id uuid NOT NULL,
  horizon text NOT NULL CHECK (horizon IN ('IMMEDIATE','30_DAYS','1_YEAR','5_YEARS','25_YEARS','50_YEARS')),
  benefit_score numeric CHECK (benefit_score BETWEEN 0 AND 100),
  harm_score numeric CHECK (harm_score BETWEEN 0 AND 100),
  resilience_score numeric CHECK (resilience_score BETWEEN 0 AND 100),
  reversibility_score numeric CHECK (reversibility_score BETWEEN 0 AND 100),
  distributional_impact jsonb NOT NULL DEFAULT '{}'::jsonb,
  assumptions jsonb NOT NULL DEFAULT '[]'::jsonb,
  evidence_refs uuid[] NOT NULL DEFAULT '{}',
  created_by uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  reviewed_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  hard_gate text NOT NULL DEFAULT 'HOLD' CHECK (hard_gate IN ('HOLD','PASS','ESCALATE')),
  recommendation text NOT NULL DEFAULT 'WAIT' CHECK (recommendation IN ('WAIT','ASK','CONSIDER','REJECT')),
  execution_authorized boolean NOT NULL DEFAULT false CHECK (execution_authorized = false),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (reviewed_by IS NULL OR reviewed_by <> created_by),
  CHECK (hard_gate <> 'PASS' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);

CREATE TABLE memory_entries (
  memory_entry_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  memory_type text NOT NULL CHECK (memory_type IN ('OPERATIONAL','DECISION','FAILURE','SUCCESS','GOVERNANCE','INSTITUTIONAL','WISDOM')),
  title text NOT NULL,
  storage_ref text NOT NULL,
  content_hash char(64) NOT NULL CHECK (content_hash ~ '^[0-9a-fA-F]{64}$'),
  owner_principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  purpose text NOT NULL,
  data_classification text NOT NULL CHECK (data_classification IN ('PUBLIC','INTERNAL','CONFIDENTIAL','RESTRICTED')),
  provenance jsonb NOT NULL,
  retention_policy_ref text NOT NULL,
  expires_at timestamptz,
  reviewed_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  status text NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('PROPOSED','VALIDATED','ACTIVE','SUPERSEDED','EXPIRED','QUARANTINED','DELETION_PENDING')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, memory_entry_id),
  CHECK (status <> 'ACTIVE' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND reviewed_by <> owner_principal_id))
);
CREATE INDEX memory_entries_tenant_type_idx ON memory_entries(tenant_id, memory_type, created_at DESC);

CREATE TABLE memory_evidence_links (
  memory_entry_id uuid NOT NULL,
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  evidence_id uuid NOT NULL,
  PRIMARY KEY (memory_entry_id, evidence_id),
  FOREIGN KEY (tenant_id, memory_entry_id) REFERENCES memory_entries(tenant_id, memory_entry_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, evidence_id) REFERENCES evidence(tenant_id, evidence_id) ON DELETE RESTRICT
);

CREATE TABLE governance_assessments (
  governance_assessment_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  subject_type text NOT NULL,
  subject_id uuid NOT NULL,
  review_type text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('HOLD','DENY','REQUEST_MORE_EVIDENCE','REVIEW_PASS','REJECT','ESCALATE')),
  reviewer_principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  subject_owner_principal_id uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  evidence_refs uuid[] NOT NULL DEFAULT '{}',
  reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  policy_version text NOT NULL,
  reviewed_at timestamptz NOT NULL DEFAULT now(),
  CHECK (subject_owner_principal_id IS NULL OR reviewer_principal_id <> subject_owner_principal_id)
);

CREATE TABLE cross_border_transfer_reviews (
  transfer_review_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  source_country char(2) NOT NULL REFERENCES countries(country_code) ON DELETE RESTRICT,
  destination_country char(2) NOT NULL REFERENCES countries(country_code) ON DELETE RESTRICT,
  data_classification text NOT NULL CHECK (data_classification IN ('PUBLIC','INTERNAL','CONFIDENTIAL','RESTRICTED')),
  purpose text NOT NULL,
  legal_basis_ref text,
  destination_ref text NOT NULL,
  status text NOT NULL DEFAULT 'BLOCKED'
    CHECK (status IN ('BLOCKED','PENDING_REVIEW','APPROVED','DENIED','EXPIRED','REVOKED')),
  requested_by uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  approved_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  valid_to timestamptz,
  evidence_refs uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (source_country <> destination_country),
  FOREIGN KEY (tenant_id, source_country) REFERENCES tenants(tenant_id, country_code) ON DELETE RESTRICT,
  CHECK (approved_by IS NULL OR approved_by <> requested_by),
  CHECK (status <> 'APPROVED' OR (approved_by IS NOT NULL AND legal_basis_ref IS NOT NULL AND valid_to IS NOT NULL))
);

CREATE TABLE intelligence_event_inbox (
  event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL,
  event_type text NOT NULL,
  payload_ref text NOT NULL,
  source_principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  source_signature_ref text NOT NULL,
  status text NOT NULL DEFAULT 'QUEUED'
    CHECK (status IN ('QUEUED','CLAIMED','PROCESSED','QUARANTINED','REJECTED','EXPIRED')),
  not_before timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, idempotency_key),
  CHECK (expires_at > not_before)
);
CREATE INDEX intelligence_event_queue_idx ON intelligence_event_inbox(tenant_id, status, not_before);

-- Tenant-scoped tables use transaction-local context set only by the trusted application service.
-- Custom PostgreSQL GUCs are not cryptographic claims: the app role must not expose direct SQL to untrusted clients.
-- High-assurance deployments should use a signed, short-lived context assertion verified by a restricted DB function.
CREATE OR REPLACE FUNCTION qqq_current_tenant_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.tenant_id', true), '')::uuid
$$;
CREATE OR REPLACE FUNCTION qqq_current_principal_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.principal_id', true), '')::uuid
$$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'external_identity_links','federation_memberships','country_memberships',
    'tenant_memberships','authorization_grants','approval_grants','hierarchy_nodes',
    'object_evidence_links','universal_knowledge_graph_edges','trust_assessments',
    'reality_assessments','intelligence_assessments','wisdom_assessments',
    'memory_entries','memory_evidence_links','governance_assessments',
    'cross_border_transfer_reviews','intelligence_event_inbox'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

CREATE POLICY external_identity_self_read ON external_identity_links
  FOR SELECT USING (principal_id = qqq_current_principal_id());
CREATE POLICY federation_membership_self_read ON federation_memberships
  FOR SELECT USING (principal_id = qqq_current_principal_id());
CREATE POLICY country_membership_self_read ON country_memberships
  FOR SELECT USING (principal_id = qqq_current_principal_id());
CREATE POLICY tenant_membership_scope_read ON tenant_memberships
  FOR SELECT USING (principal_id = qqq_current_principal_id() OR tenant_id = qqq_current_tenant_id());
CREATE POLICY authorization_grants_scope_read ON authorization_grants
  FOR SELECT USING (principal_id = qqq_current_principal_id());
CREATE POLICY approval_grants_scope_read ON approval_grants
  FOR SELECT USING (tenant_id = qqq_current_tenant_id() AND (subject_principal_id = qqq_current_principal_id() OR approver_principal_id = qqq_current_principal_id()));
CREATE POLICY approval_grants_tenant_manage ON approval_grants
  FOR ALL USING (tenant_id = qqq_current_tenant_id()) WITH CHECK (tenant_id = qqq_current_tenant_id());
CREATE POLICY hierarchy_nodes_tenant_manage ON hierarchy_nodes
  FOR ALL USING (tenant_id = qqq_current_tenant_id() AND node_type NOT IN ('PLANET','FEDERATION','REGION','COUNTRY'))
  WITH CHECK (tenant_id = qqq_current_tenant_id() AND node_type NOT IN ('PLANET','FEDERATION','REGION','COUNTRY'));
CREATE POLICY hierarchy_nodes_scoped_read ON hierarchy_nodes
  FOR SELECT USING (
    (tenant_id IS NULL AND node_type IN ('PLANET','FEDERATION','REGION','COUNTRY')) OR
    tenant_id = qqq_current_tenant_id()
  );
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'object_evidence_links','universal_knowledge_graph_edges','trust_assessments',
    'reality_assessments','intelligence_assessments','wisdom_assessments',
    'memory_entries','memory_evidence_links','governance_assessments',
    'cross_border_transfer_reviews','intelligence_event_inbox'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (tenant_id = qqq_current_tenant_id()) WITH CHECK (tenant_id = qqq_current_tenant_id())',
      t || '_tenant_isolation', t
    );
  END LOOP;
END $$;

-- Mutations to evidence links are represented by superseding rows; do not edit history in place.
CREATE OR REPLACE FUNCTION qqq_reject_evidence_link_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Evidence link history is append-only; insert a superseding link instead';
END $$;
CREATE TRIGGER object_evidence_links_append_only
  BEFORE UPDATE OR DELETE ON object_evidence_links
  FOR EACH ROW EXECUTE FUNCTION qqq_reject_evidence_link_mutation();

-- Capability registry is a controlled catalogue. Database grants must keep application access read-only;
-- registry lifecycle promotion requires a separate reviewed administration path.
