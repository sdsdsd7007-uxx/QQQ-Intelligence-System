-- Trusted identity context and mobile execution-boundary enforcement.
-- PostgreSQL 15+. Key material MUST be provisioned out-of-band by a trusted DBA/KMS.
-- This migration does not create credentials, grant an application role, or authorize production.
CREATE SCHEMA IF NOT EXISTS qqq_private;
REVOKE ALL ON SCHEMA qqq_private FROM PUBLIC;

CREATE TABLE qqq_private.identity_signing_keys (
  key_id text PRIMARY KEY CHECK (length(trim(key_id)) BETWEEN 1 AND 120),
  secret bytea NOT NULL CHECK (octet_length(secret) >= 32),
  active boolean NOT NULL DEFAULT false,
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_to IS NULL OR valid_to > valid_from)
);

CREATE TABLE qqq_private.identity_token_nonces (
  key_id text NOT NULL REFERENCES qqq_private.identity_signing_keys(key_id) ON DELETE RESTRICT,
  nonce text NOT NULL CHECK (length(nonce) BETWEEN 16 AND 200),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (key_id, nonce)
);

CREATE TABLE qqq_private.identity_contexts (
  backend_pid integer NOT NULL,
  transaction_id bigint NOT NULL,
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  key_id text NOT NULL REFERENCES qqq_private.identity_signing_keys(key_id) ON DELETE RESTRICT,
  expires_at timestamptz NOT NULL,
  established_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (backend_pid, transaction_id)
);

REVOKE ALL ON ALL TABLES IN SCHEMA qqq_private FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA qqq_private FROM PUBLIC;

-- Signed assertion payload: key_id|tenant_uuid|principal_uuid|expiry_epoch_microseconds|nonce.
-- The trusted identity service signs this exact UTF-8 string with HMAC-SHA256.
CREATE OR REPLACE FUNCTION public.qqq_set_verified_identity_context(
  p_key_id text,
  p_tenant_id uuid,
  p_principal_id uuid,
  p_expires_at timestamptz,
  p_nonce text,
  p_signature_hex text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $identity$
DECLARE
  signing_secret bytea;
  expiry_us text;
  payload text;
  expected_signature text;
BEGIN
  IF p_key_id IS NULL OR p_tenant_id IS NULL OR p_principal_id IS NULL
     OR p_expires_at IS NULL OR p_nonce IS NULL
     OR p_nonce !~ '^[A-Za-z0-9_-]{16,200}$'
     OR p_signature_hex IS NULL OR p_signature_hex !~ '^[0-9A-Fa-f]{64}$' THEN
    RAISE EXCEPTION 'Malformed identity assertion' USING ERRCODE = '28000';
  END IF;

  IF p_expires_at <= clock_timestamp()
     OR p_expires_at > clock_timestamp() + interval '5 minutes' THEN
    RAISE EXCEPTION 'Identity assertion expired or exceeds maximum lifetime' USING ERRCODE = '28000';
  END IF;

  SELECT k.secret INTO signing_secret
    FROM qqq_private.identity_signing_keys k
   WHERE k.key_id = p_key_id
     AND k.active
     AND k.valid_from <= clock_timestamp()
     AND (k.valid_to IS NULL OR k.valid_to > clock_timestamp())
   FOR KEY SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown, inactive or expired identity signing key' USING ERRCODE = '28000';
  END IF;

  expiry_us := floor(extract(epoch FROM p_expires_at) * 1000000)::bigint::text;
  payload := p_key_id || '|' || p_tenant_id::text || '|' || p_principal_id::text || '|' || expiry_us || '|' || p_nonce;
  expected_signature := encode(public.hmac(convert_to(payload, 'UTF8'), signing_secret, 'sha256'), 'hex');
  IF lower(p_signature_hex) <> expected_signature THEN
    RAISE EXCEPTION 'Invalid identity assertion signature' USING ERRCODE = '28000';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM principals p
     WHERE p.principal_id = p_principal_id AND p.status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'Principal is missing, inactive or revoked' USING ERRCODE = '28000';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM tenant_memberships m
     WHERE m.tenant_id = p_tenant_id
       AND m.principal_id = p_principal_id
       AND m.membership_status = 'ACTIVE'
       AND m.valid_from <= clock_timestamp()
       AND (m.valid_to IS NULL OR m.valid_to > clock_timestamp())
  ) THEN
    RAISE EXCEPTION 'No active tenant membership for identity assertion' USING ERRCODE = '28000';
  END IF;

  -- A nonce is single-use, including across concurrent requests.
  INSERT INTO qqq_private.identity_token_nonces(key_id, nonce, expires_at)
  VALUES (p_key_id, p_nonce, p_expires_at);

  -- Remove stale context rows for this backend. A context is bound to both PID and XID.
  DELETE FROM qqq_private.identity_contexts
   WHERE backend_pid = pg_backend_pid()
     AND transaction_id <> txid_current();

  IF EXISTS (
    SELECT 1 FROM qqq_private.identity_contexts
     WHERE backend_pid = pg_backend_pid()
       AND transaction_id = txid_current()
  ) THEN
    RAISE EXCEPTION 'Identity context is already established for this transaction' USING ERRCODE = '28000';
  END IF;

  INSERT INTO qqq_private.identity_contexts
    (backend_pid, transaction_id, tenant_id, principal_id, key_id, expires_at)
  VALUES
    (pg_backend_pid(), txid_current(), p_tenant_id, p_principal_id, p_key_id, p_expires_at);
END;
$identity$;

CREATE OR REPLACE FUNCTION public.qqq_current_tenant_id() RETURNS uuid
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $identity$
  SELECT c.tenant_id
    FROM qqq_private.identity_contexts c
   WHERE c.backend_pid = pg_backend_pid()
     AND c.transaction_id = txid_current()
     AND c.expires_at > clock_timestamp()
$identity$;

CREATE OR REPLACE FUNCTION public.qqq_current_principal_id() RETURNS uuid
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $identity$
  SELECT c.principal_id
    FROM qqq_private.identity_contexts c
   WHERE c.backend_pid = pg_backend_pid()
     AND c.transaction_id = txid_current()
     AND c.expires_at > clock_timestamp()
$identity$;

REVOKE ALL ON FUNCTION public.qqq_set_verified_identity_context(text, uuid, uuid, timestamptz, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qqq_current_tenant_id() TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.qqq_current_principal_id() TO PUBLIC;

-- Revalidation is deliberately fail-closed and must be called by the trusted worker
-- immediately before EACH side-effecting replay unit, not just when a job is queued.
CREATE OR REPLACE FUNCTION qqq_private.assert_mobile_replay_ready(
  p_tenant_id uuid,
  p_device_id uuid,
  p_recording_id uuid,
  p_requested_by uuid,
  p_approval_principal_id uuid,
  p_authorization_expires_at timestamptz
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $mobile$
BEGIN
  IF p_authorization_expires_at IS NULL OR p_authorization_expires_at <= clock_timestamp() THEN
    RAISE EXCEPTION 'Replay authorization is missing or expired' USING ERRCODE = '42501';
  END IF;

  IF p_approval_principal_id IS NULL OR p_approval_principal_id = p_requested_by THEN
    RAISE EXCEPTION 'Replay requires a distinct approver' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM principals p
     WHERE p.principal_id = p_requested_by AND p.status = 'ACTIVE'
  ) OR NOT EXISTS (
    SELECT 1 FROM principals p
     WHERE p.principal_id = p_approval_principal_id AND p.status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'Replay requester or approver is inactive or revoked' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM tenant_memberships m
     WHERE m.tenant_id = p_tenant_id AND m.principal_id = p_requested_by
       AND m.membership_status = 'ACTIVE' AND m.valid_from <= clock_timestamp()
       AND (m.valid_to IS NULL OR m.valid_to > clock_timestamp())
  ) OR NOT EXISTS (
    SELECT 1 FROM tenant_memberships m
     WHERE m.tenant_id = p_tenant_id AND m.principal_id = p_approval_principal_id
       AND m.membership_status = 'ACTIVE' AND m.valid_from <= clock_timestamp()
       AND (m.valid_to IS NULL OR m.valid_to > clock_timestamp())
  ) THEN
    RAISE EXCEPTION 'Replay requester or approver tenant membership is inactive, expired or revoked' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM mobile_recordings r
      JOIN mobile_devices d ON d.tenant_id = r.tenant_id AND d.device_id = r.device_id
     WHERE r.tenant_id = p_tenant_id
       AND r.recording_id = p_recording_id
       AND r.device_id = p_device_id
       AND r.recording_status = 'VALIDATED'
       AND r.replay_eligibility IN ('ELIGIBLE_FOR_SIMULATION','ELIGIBLE_FOR_REVIEW')
       AND r.consent_evidence_ref IS NOT NULL
       AND r.retention_policy_ref IS NOT NULL
       AND d.enrollment_status = 'ENROLLED'
       AND d.identity_status IN ('ATTESTED','VERIFIED')
  ) THEN
    RAISE EXCEPTION 'Replay source, consent, retention or device eligibility is no longer valid' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM mobile_permission_grants g
     WHERE g.tenant_id = p_tenant_id
       AND g.device_id = p_device_id
       AND g.permission_scope = 'REPLAY_EXECUTION'
       AND g.permission_status = 'ACTIVE'
       AND g.valid_from <= clock_timestamp()
       AND g.valid_to > clock_timestamp()
       AND g.consent_evidence_ref IS NOT NULL
       AND g.reviewed_by IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Replay execution permission is missing, expired or revoked' USING ERRCODE = '42501';
  END IF;
END;
$mobile$;

CREATE OR REPLACE FUNCTION public.qqq_mobile_assert_replay_execution(p_replay_id uuid) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $mobile$
DECLARE j mobile_replay_jobs%ROWTYPE;
BEGIN
  SELECT * INTO j FROM mobile_replay_jobs WHERE replay_id = p_replay_id FOR KEY SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Replay job not found' USING ERRCODE = '42501';
  END IF;
  IF j.job_status NOT IN ('AUTHORIZED','QUEUED','RUNNING','PAUSED') OR NOT j.execution_authorized THEN
    RAISE EXCEPTION 'Replay job is not in an authorized executable state' USING ERRCODE = '42501';
  END IF;
  PERFORM qqq_private.assert_mobile_replay_ready(
    j.tenant_id, j.device_id, j.recording_id, j.requested_by,
    j.approval_principal_id, j.authorization_expires_at
  );
END;
$mobile$;

REVOKE ALL ON FUNCTION public.qqq_mobile_assert_replay_execution(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION qqq_private.assert_mobile_replay_ready(uuid, uuid, uuid, uuid, uuid, timestamptz) FROM PUBLIC;

CREATE OR REPLACE FUNCTION qqq_mobile_guard_replay_execution() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $mobile$
BEGIN
  IF NEW.job_status IN ('AUTHORIZED','QUEUED','RUNNING','PAUSED','FAILED','COMPLETED','VERIFYING','VERIFIED','RECONCILED') THEN
    IF NOT NEW.execution_authorized THEN
      RAISE EXCEPTION 'Replay execution state requires explicit authorization' USING ERRCODE = '42501';
    END IF;
    PERFORM qqq_private.assert_mobile_replay_ready(
      NEW.tenant_id, NEW.device_id, NEW.recording_id, NEW.requested_by,
      NEW.approval_principal_id, NEW.authorization_expires_at
    );
  END IF;
  RETURN NEW;
END;
$mobile$;

DROP TRIGGER IF EXISTS mobile_replay_execution_guard ON mobile_replay_jobs;
CREATE TRIGGER mobile_replay_execution_guard
  BEFORE INSERT OR UPDATE OF job_status, execution_authorized, approval_principal_id,
    authorization_ref, authorization_expires_at, tenant_id, device_id, recording_id
  ON mobile_replay_jobs
  FOR EACH ROW EXECUTE FUNCTION qqq_mobile_guard_replay_execution();

-- Any source or permission revocation cancels queued/running jobs; executor must also
-- call qqq_mobile_assert_replay_execution before every unit to catch time-based expiry.
CREATE OR REPLACE FUNCTION qqq_mobile_cancel_jobs_on_recording_ineligibility() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $mobile$
BEGIN
  IF NEW.recording_status <> 'VALIDATED'
     OR NEW.replay_eligibility NOT IN ('ELIGIBLE_FOR_SIMULATION','ELIGIBLE_FOR_REVIEW')
     OR NEW.consent_evidence_ref IS NULL THEN
    UPDATE mobile_replay_jobs
       SET job_status = 'CANCELLED', execution_authorized = false
     WHERE tenant_id = NEW.tenant_id AND recording_id = NEW.recording_id
       AND job_status IN ('AUTHORIZED','QUEUED','RUNNING','PAUSED');
  END IF;
  RETURN NEW;
END;
$mobile$;

CREATE TRIGGER mobile_recording_revocation_cancels_replays
  AFTER UPDATE OF recording_status, replay_eligibility, consent_evidence_ref
  ON mobile_recordings
  FOR EACH ROW EXECUTE FUNCTION qqq_mobile_cancel_jobs_on_recording_ineligibility();

CREATE OR REPLACE FUNCTION qqq_mobile_cancel_jobs_on_permission_revocation() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $mobile$
BEGIN
  IF NEW.permission_status <> 'ACTIVE' OR NEW.valid_to <= clock_timestamp()
     OR NEW.permission_scope <> 'REPLAY_EXECUTION' THEN
    UPDATE mobile_replay_jobs
       SET job_status = 'CANCELLED', execution_authorized = false
     WHERE tenant_id = NEW.tenant_id AND device_id = NEW.device_id
       AND job_status IN ('AUTHORIZED','QUEUED','RUNNING','PAUSED');
  END IF;
  RETURN NEW;
END;
$mobile$;

CREATE TRIGGER mobile_permission_revocation_cancels_replays
  AFTER UPDATE OF permission_status, valid_to, permission_scope
  ON mobile_permission_grants
  FOR EACH ROW EXECUTE FUNCTION qqq_mobile_cancel_jobs_on_permission_revocation();

-- Explicit role provisioning is intentionally separate. A DBA must grant:
--   GRANT EXECUTE ON FUNCTION public.qqq_set_verified_identity_context(text,uuid,uuid,timestamptz,text,text) TO <trusted_app_role>;
--   GRANT EXECUTE ON FUNCTION public.qqq_mobile_assert_replay_execution(uuid) TO <trusted_replay_worker_role>;
--   GRANT SELECT, INSERT, UPDATE, DELETE on approved tenant tables to <trusted_app_role>;
-- Never grant either function or table access to PUBLIC/untrusted client roles.
