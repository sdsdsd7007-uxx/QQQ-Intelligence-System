-- OMEGA Mobile Intelligence Fabric: tenant-scoped mobile registry, event journal,
-- Digital Twin snapshots, offline sync, recordings and Replay-XN ledger.
-- PostgreSQL 15+. Reference migration only; execute only after reviewed backup/restore rehearsal.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE mobile_devices (
  device_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  device_key text NOT NULL CHECK (length(trim(device_key)) BETWEEN 8 AND 160),
  platform text NOT NULL CHECK (platform IN ('ANDROID','IOS','IPADOS','ANDROID_TABLET','IOS_TABLET','WEAR_OS','WATCHOS','EMULATOR','SIMULATOR')),
  device_family text NOT NULL CHECK (device_family IN ('PHONE','TABLET','FOLDABLE','WEARABLE','RUGGED','VIRTUAL','GATEWAY')),
  ownership_class text NOT NULL DEFAULT 'UNKNOWN' CHECK (ownership_class IN ('PERSONAL','ORGANIZATION','SHARED','UNKNOWN')),
  manufacturer text,
  model text,
  os_version text,
  hardware_profile jsonb NOT NULL DEFAULT '{}'::jsonb,
  enrollment_status text NOT NULL DEFAULT 'PENDING' CHECK (enrollment_status IN ('PENDING','ENROLLED','SUSPENDED','REVOKED','RETIRED')),
  identity_status text NOT NULL DEFAULT 'PENDING' CHECK (identity_status IN ('PENDING','ATTESTED','VERIFIED','REJECTED','UNKNOWN')),
  created_by uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  approved_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  approved_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, device_key),
  UNIQUE (tenant_id, device_id),
  CHECK (approved_by IS NULL OR approved_by <> created_by),
  CHECK (enrollment_status <> 'ENROLLED' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL AND identity_status IN ('ATTESTED','VERIFIED')))
);
CREATE INDEX mobile_devices_tenant_status_idx ON mobile_devices(tenant_id, enrollment_status, last_seen_at DESC);

CREATE TABLE mobile_installations (
  installation_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  device_id uuid NOT NULL,
  app_identifier text NOT NULL CHECK (length(trim(app_identifier)) BETWEEN 3 AND 255),
  app_version text NOT NULL,
  installation_status text NOT NULL DEFAULT 'ACTIVE' CHECK (installation_status IN ('ACTIVE','SUSPENDED','REMOVED','UNKNOWN')),
  installed_at timestamptz,
  observed_at timestamptz NOT NULL DEFAULT now(),
  provenance jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (tenant_id, installation_id),
  FOREIGN KEY (tenant_id, device_id) REFERENCES mobile_devices(tenant_id, device_id) ON DELETE RESTRICT
);
CREATE INDEX mobile_installations_device_idx ON mobile_installations(tenant_id, device_id, observed_at DESC);

CREATE TABLE mobile_permission_grants (
  permission_grant_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  device_id uuid NOT NULL,
  installation_id uuid,
  permission_scope text NOT NULL,
  purpose text NOT NULL CHECK (length(trim(purpose)) BETWEEN 1 AND 512),
  platform_permission_ref text,
  consent_evidence_ref text,
  granted_by uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  reviewed_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  permission_status text NOT NULL DEFAULT 'PENDING' CHECK (permission_status IN ('PENDING','ACTIVE','DENIED','REVOKED','EXPIRED')),
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_to timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_to > valid_from),
  CHECK (reviewed_by IS NULL OR reviewed_by <> granted_by),
  CHECK (permission_status <> 'ACTIVE' OR (consent_evidence_ref IS NOT NULL AND reviewed_by IS NOT NULL)),
  FOREIGN KEY (tenant_id, device_id) REFERENCES mobile_devices(tenant_id, device_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, installation_id) REFERENCES mobile_installations(tenant_id, installation_id) ON DELETE RESTRICT
);
CREATE INDEX mobile_permission_scope_idx ON mobile_permission_grants(tenant_id, device_id, permission_scope, permission_status, valid_to);

CREATE TABLE mobile_event_records (
  mobile_event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  device_id uuid NOT NULL,
  installation_id uuid,
  cloud_event_id text NOT NULL CHECK (length(trim(cloud_event_id)) BETWEEN 1 AND 200),
  source_uri text NOT NULL,
  event_type text NOT NULL,
  occurred_at timestamptz NOT NULL,
  observed_at timestamptz,
  ingested_at timestamptz NOT NULL DEFAULT now(),
  environment text NOT NULL CHECK (environment IN ('development','test','simulation','staging','production')),
  classification text NOT NULL CHECK (classification IN ('PUBLIC','INTERNAL','CONFIDENTIAL','RESTRICTED')),
  correlation_id text,
  causation_id text,
  payload jsonb NOT NULL,
  provenance jsonb NOT NULL,
  authorization_context jsonb NOT NULL,
  content_hash char(64) CHECK (content_hash IS NULL OR content_hash ~ '^[0-9a-fA-F]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, source_uri, cloud_event_id),
  UNIQUE (tenant_id, mobile_event_id),
  FOREIGN KEY (tenant_id, device_id) REFERENCES mobile_devices(tenant_id, device_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, installation_id) REFERENCES mobile_installations(tenant_id, installation_id) ON DELETE RESTRICT
);
CREATE INDEX mobile_events_device_time_idx ON mobile_event_records(tenant_id, device_id, occurred_at DESC);
CREATE INDEX mobile_events_type_time_idx ON mobile_event_records(tenant_id, event_type, occurred_at DESC);

CREATE TABLE mobile_observations (
  observation_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  device_id uuid NOT NULL,
  mobile_event_id uuid NOT NULL,
  property_key text NOT NULL,
  value_json jsonb NOT NULL,
  unit text,
  quality_status text NOT NULL DEFAULT 'OBSERVED' CHECK (quality_status IN ('OBSERVED','VERIFIED','DISPUTED','STALE','UNKNOWN')),
  valid_time timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  provenance jsonb NOT NULL,
  UNIQUE (tenant_id, observation_id),
  UNIQUE (tenant_id, mobile_event_id, property_key),
  CHECK (expires_at IS NULL OR expires_at > valid_time),
  FOREIGN KEY (tenant_id, device_id) REFERENCES mobile_devices(tenant_id, device_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, mobile_event_id) REFERENCES mobile_event_records(tenant_id, mobile_event_id) ON DELETE RESTRICT
);
CREATE INDEX mobile_observations_device_property_idx ON mobile_observations(tenant_id, device_id, property_key, valid_time DESC);

CREATE TABLE mobile_twin_snapshots (
  snapshot_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  device_id uuid NOT NULL,
  twin_version integer NOT NULL CHECK (twin_version > 0),
  observed_state jsonb NOT NULL,
  desired_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  inferred_state jsonb,
  verified_state jsonb,
  freshness_status text NOT NULL CHECK (freshness_status IN ('FRESH','AGING','STALE','UNKNOWN')),
  provenance_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  reality_gap_status text NOT NULL DEFAULT 'UNKNOWN' CHECK (reality_gap_status IN ('MATCH','MISMATCH','PARTIAL','UNKNOWN')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  verified_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  verified_at timestamptz,
  snapshot_hash char(64) NOT NULL CHECK (snapshot_hash ~ '^[0-9a-fA-F]{64}$'),
  UNIQUE (tenant_id, device_id, twin_version),
  UNIQUE (tenant_id, snapshot_id),
  CHECK (verified_by IS NULL OR verified_by <> created_by),
  CHECK (verified_state IS NULL OR (verified_by IS NOT NULL AND verified_at IS NOT NULL)),
  FOREIGN KEY (tenant_id, device_id) REFERENCES mobile_devices(tenant_id, device_id) ON DELETE RESTRICT
);
CREATE INDEX mobile_twin_latest_idx ON mobile_twin_snapshots(tenant_id, device_id, twin_version DESC);

CREATE TABLE mobile_sync_jobs (
  sync_job_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  device_id uuid NOT NULL,
  idempotency_key text NOT NULL,
  job_status text NOT NULL DEFAULT 'QUEUED' CHECK (job_status IN ('QUEUED','RUNNING','PAUSED','COMPLETED','FAILED','CANCELLED','EXPIRED','CONFLICT')),
  source_cursor text,
  destination_ref text NOT NULL,
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  next_attempt_at timestamptz,
  last_error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  UNIQUE (tenant_id, idempotency_key),
  UNIQUE (tenant_id, sync_job_id),
  FOREIGN KEY (tenant_id, device_id) REFERENCES mobile_devices(tenant_id, device_id) ON DELETE RESTRICT
);
CREATE INDEX mobile_sync_queue_idx ON mobile_sync_jobs(tenant_id, job_status, next_attempt_at);

CREATE TABLE mobile_recordings (
  recording_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  device_id uuid NOT NULL,
  installation_id uuid,
  owner_principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  media_type text NOT NULL CHECK (media_type IN ('VIDEO','AUDIO','SCREEN','IMAGE','WORKFLOW','STRUCTURED_DATA')),
  storage_ref text NOT NULL,
  content_hash char(64) NOT NULL CHECK (content_hash ~ '^[0-9a-fA-F]{64}$'),
  content_length_bytes bigint CHECK (content_length_bytes IS NULL OR content_length_bytes >= 0),
  consent_evidence_ref text,
  purpose text NOT NULL,
  classification text NOT NULL CHECK (classification IN ('PUBLIC','INTERNAL','CONFIDENTIAL','RESTRICTED')),
  retention_policy_ref text NOT NULL,
  replay_eligibility text NOT NULL DEFAULT 'NOT_ASSESSED' CHECK (replay_eligibility IN ('NOT_ASSESSED','ELIGIBLE_FOR_SIMULATION','ELIGIBLE_FOR_REVIEW','INELIGIBLE','REVOKED')),
  recording_status text NOT NULL DEFAULT 'PROPOSED' CHECK (recording_status IN ('PROPOSED','VALIDATED','QUARANTINED','SUPERSEDED','DELETION_PENDING','DELETED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  UNIQUE (tenant_id, recording_id),
  UNIQUE (tenant_id, recording_id, device_id),
  CHECK (reviewed_by IS NULL OR reviewed_by <> owner_principal_id),
  CHECK (recording_status NOT IN ('VALIDATED') OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)),
  FOREIGN KEY (tenant_id, device_id) REFERENCES mobile_devices(tenant_id, device_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, installation_id) REFERENCES mobile_installations(tenant_id, installation_id) ON DELETE RESTRICT
);
CREATE INDEX mobile_recordings_device_idx ON mobile_recordings(tenant_id, device_id, created_at DESC);

CREATE TABLE mobile_replay_jobs (
  replay_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  device_id uuid NOT NULL,
  recording_id uuid NOT NULL,
  requested_by uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  requested_count integer NOT NULL CHECK (requested_count BETWEEN 1 AND 10000),
  replay_mode text NOT NULL CHECK (replay_mode IN ('MEDIA_XN','FILE_XN','APP_XN','TEST_XN','SYNC_XN','SIMULATION_XN')),
  execution_environment text NOT NULL DEFAULT 'SIMULATION' CHECK (execution_environment IN ('SIMULATION','SANDBOX','STAGING','PRODUCTION')),
  job_status text NOT NULL DEFAULT 'PROPOSED' CHECK (job_status IN ('PROPOSED','VALIDATED','AUTHORIZED','QUEUED','RUNNING','PAUSED','FAILED','COMPLETED','VERIFYING','VERIFIED','REJECTED','CANCELLED','RECONCILED')),
  execution_authorized boolean NOT NULL DEFAULT false,
  approval_principal_id uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  authorization_ref text,
  authorization_expires_at timestamptz,
  idempotency_key text NOT NULL,
  completed_count integer NOT NULL DEFAULT 0 CHECK (completed_count >= 0),
  failed_count integer NOT NULL DEFAULT 0 CHECK (failed_count >= 0),
  verified_count integer NOT NULL DEFAULT 0 CHECK (verified_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz,
  UNIQUE (tenant_id, idempotency_key),
  UNIQUE (tenant_id, replay_id),
  CHECK (completed_count + failed_count <= requested_count),
  CHECK (verified_count <= completed_count),
  CHECK (approval_principal_id IS NULL OR approval_principal_id <> requested_by),
  CHECK (NOT execution_authorized OR (approval_principal_id IS NOT NULL AND authorization_ref IS NOT NULL AND authorization_expires_at IS NOT NULL)),
  CHECK (execution_environment <> 'PRODUCTION' OR (execution_authorized AND approval_principal_id IS NOT NULL)),
  CHECK (execution_authorized OR job_status IN ('PROPOSED','VALIDATED','QUEUED','REJECTED','CANCELLED')),
  FOREIGN KEY (tenant_id, device_id) REFERENCES mobile_devices(tenant_id, device_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, recording_id, device_id)
    REFERENCES mobile_recordings(tenant_id, recording_id, device_id) ON DELETE RESTRICT
);

-- A replay proposal may reference only a validated, replay-eligible source recording
-- belonging to the same device and tenant. This validates source eligibility; it does
-- not execute the replay or grant production authority.
CREATE OR REPLACE FUNCTION qqq_mobile_validate_replay_source() RETURNS trigger
LANGUAGE plpgsql AS $mobile$
DECLARE source_status text;
DECLARE source_eligibility text;
BEGIN
  SELECT recording_status, replay_eligibility
    INTO source_status, source_eligibility
    FROM mobile_recordings
   WHERE tenant_id = NEW.tenant_id
     AND recording_id = NEW.recording_id
     AND device_id = NEW.device_id
   FOR KEY SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Replay source recording does not belong to the supplied tenant and device';
  END IF;
  IF source_status <> 'VALIDATED' THEN
    RAISE EXCEPTION 'Replay source recording must be VALIDATED';
  END IF;
  IF source_eligibility NOT IN ('ELIGIBLE_FOR_SIMULATION','ELIGIBLE_FOR_REVIEW') THEN
    RAISE EXCEPTION 'Replay source recording is not eligible for simulation or review';
  END IF;
  RETURN NEW;
END;
$mobile$;

CREATE TRIGGER mobile_replay_source_eligibility
  BEFORE INSERT OR UPDATE OF tenant_id, device_id, recording_id ON mobile_replay_jobs
  FOR EACH ROW EXECUTE FUNCTION qqq_mobile_validate_replay_source();

CREATE INDEX mobile_replay_jobs_status_idx ON mobile_replay_jobs(tenant_id, job_status, created_at DESC);

CREATE TABLE mobile_replay_attempts (
  attempt_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  replay_id uuid NOT NULL,
  attempt_number integer NOT NULL CHECK (attempt_number > 0),
  idempotency_key text NOT NULL,
  attempt_status text NOT NULL CHECK (attempt_status IN ('STARTED','SUCCEEDED','FAILED','INTERRUPTED','CANCELLED','UNKNOWN')),
  input_hash char(64) NOT NULL CHECK (input_hash ~ '^[0-9a-fA-F]{64}$'),
  output_hash char(64) CHECK (output_hash IS NULL OR output_hash ~ '^[0-9a-fA-F]{64}$'),
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  error_code text,
  resource_usage jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (tenant_id, attempt_id),
  UNIQUE (tenant_id, replay_id, attempt_number),
  UNIQUE (tenant_id, idempotency_key),
  FOREIGN KEY (tenant_id, replay_id) REFERENCES mobile_replay_jobs(tenant_id, replay_id) ON DELETE RESTRICT,
  CHECK (ended_at IS NULL OR ended_at >= started_at),
  CHECK (attempt_status <> 'SUCCEEDED' OR (output_hash IS NOT NULL AND ended_at IS NOT NULL))
);
CREATE INDEX mobile_replay_attempts_job_idx ON mobile_replay_attempts(tenant_id, replay_id, attempt_number);

CREATE TABLE mobile_checkpoints (
  checkpoint_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  replay_id uuid NOT NULL,
  attempt_id uuid,
  checkpoint_sequence integer NOT NULL CHECK (checkpoint_sequence >= 0),
  state_ref text NOT NULL,
  checkpoint_hash char(64) NOT NULL CHECK (checkpoint_hash ~ '^[0-9a-fA-F]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, replay_id, checkpoint_sequence),
  FOREIGN KEY (tenant_id, replay_id) REFERENCES mobile_replay_jobs(tenant_id, replay_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, attempt_id) REFERENCES mobile_replay_attempts(tenant_id, attempt_id) ON DELETE RESTRICT
);

CREATE TABLE mobile_verifications (
  verification_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  replay_id uuid NOT NULL,
  attempt_id uuid,
  outcome text NOT NULL CHECK (outcome IN ('PASS','FAIL','INCONCLUSIVE','NOT_RUN')),
  verifier_principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  subject_owner_principal_id uuid REFERENCES principals(principal_id) ON DELETE RESTRICT,
  verification_method text NOT NULL,
  evidence_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, replay_id) REFERENCES mobile_replay_jobs(tenant_id, replay_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, attempt_id) REFERENCES mobile_replay_attempts(tenant_id, attempt_id) ON DELETE RESTRICT,
  CHECK (subject_owner_principal_id IS NULL OR verifier_principal_id <> subject_owner_principal_id),
  CHECK (outcome <> 'PASS' OR (verified_at IS NOT NULL AND jsonb_array_length(evidence_refs) > 0))
);
CREATE INDEX mobile_verifications_job_idx ON mobile_verifications(tenant_id, replay_id, created_at DESC);

CREATE OR REPLACE FUNCTION qqq_mobile_reject_append_only_mutation() RETURNS trigger
LANGUAGE plpgsql AS $mobile$
BEGIN
  RAISE EXCEPTION '% is append-only; insert a superseding record instead', TG_TABLE_NAME;
END;
$mobile$;

CREATE TRIGGER mobile_event_records_append_only
  BEFORE UPDATE OR DELETE ON mobile_event_records
  FOR EACH ROW EXECUTE FUNCTION qqq_mobile_reject_append_only_mutation();
CREATE TRIGGER mobile_observations_append_only
  BEFORE UPDATE OR DELETE ON mobile_observations
  FOR EACH ROW EXECUTE FUNCTION qqq_mobile_reject_append_only_mutation();
CREATE TRIGGER mobile_twin_snapshots_append_only
  BEFORE UPDATE OR DELETE ON mobile_twin_snapshots
  FOR EACH ROW EXECUTE FUNCTION qqq_mobile_reject_append_only_mutation();
CREATE TRIGGER mobile_replay_attempts_append_only
  BEFORE UPDATE OR DELETE ON mobile_replay_attempts
  FOR EACH ROW EXECUTE FUNCTION qqq_mobile_reject_append_only_mutation();
CREATE TRIGGER mobile_checkpoints_append_only
  BEFORE UPDATE OR DELETE ON mobile_checkpoints
  FOR EACH ROW EXECUTE FUNCTION qqq_mobile_reject_append_only_mutation();
CREATE TRIGGER mobile_verifications_append_only
  BEFORE UPDATE OR DELETE ON mobile_verifications
  FOR EACH ROW EXECUTE FUNCTION qqq_mobile_reject_append_only_mutation();

-- RLS requires both table grants and a trusted application identity context.
-- Custom GUC values are not cryptographic assertions; never expose direct SQL to untrusted clients.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'mobile_devices','mobile_installations','mobile_permission_grants',
    'mobile_event_records','mobile_observations','mobile_twin_snapshots',
    'mobile_sync_jobs','mobile_recordings','mobile_replay_jobs',
    'mobile_replay_attempts','mobile_checkpoints','mobile_verifications'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL USING (tenant_id = qqq_current_tenant_id()) WITH CHECK (tenant_id = qqq_current_tenant_id())',
      t || '_tenant_isolation', t
    );
  END LOOP;
END $$;

-- No GRANT statements are issued here. Reviewed role grants and trusted context
-- propagation must be configured separately and tested using a non-owner, non-BYPASSRLS role.
