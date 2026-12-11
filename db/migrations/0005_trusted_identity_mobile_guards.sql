-- Trusted identity context and mobile execution-boundary enforcement.
-- PostgreSQL 15+. Key material MUST be provisioned out-of-band by a trusted DBA/KMS.
-- This migration does not create credentials, grant an application role, or authorize production.
CREATE SCHEMA IF NOT EXISTS qqq_private;
REVOKE ALL ON SCHEMA qqq_private FROM PUBLIC;

CREATE TABLE qqq_private.identity_signing_keys (
  key_id text PRIMARY KEY CHECK (length(trim(key_id)) BETWEEN 1 AND 120),
  audience text NOT NULL CHECK (length(trim(audience)) BETWEEN 1 AND 160),
  secret bytea NOT NULL CHECK (octet_length(secret) >= 32),
  active boolean NOT NULL DEFAULT false,
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_to IS NULL OR valid_to > valid_from)
);

CREATE TABLE qqq_private.identity_membership_status (
  membership_id uuid PRIMARY KEY REFERENCES tenant_memberships(membership_id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
  principal_id uuid NOT NULL REFERENCES principals(principal_id) ON DELETE RESTRICT,
  membership_status text NOT NULL CHECK (membership_status IN ('PENDING','ACTIVE','SUSPENDED','REVOKED','EXPIRED')),
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (valid_to IS NULL OR valid_to > valid_from)
);
CREATE INDEX identity_membership_lookup_idx
  ON qqq_private.identity_membership_status(tenant_id, principal_id, membership_status, valid_from, valid_to);

CREATE OR REPLACE FUNCTION qqq_private.sync_identity_membership_status() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $identity$
BEGIN
  INSERT INTO qqq_private.identity_membership_status
    (membership_id, tenant_id, principal_id, membership_status, valid_from, valid_to, updated_at)
  VALUES
    (NEW.membership_id, NEW.tenant_id, NEW.principal_id, NEW.membership_status,
     NEW.valid_from, NEW.valid_to, clock_timestamp())
  ON CONFLICT (membership_id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    principal_id = EXCLUDED.principal_id,
    membership_status = EXCLUDED.membership_status,
    valid_from = EXCLUDED.valid_from,
    valid_to = EXCLUDED.valid_to,
    updated_at = clock_timestamp();
  RETURN NEW;
END;
$identity$;

CREATE TRIGGER tenant_memberships_identity_projection
  AFTER INSERT OR UPDATE OF membership_id, tenant_id, principal_id, membership_status, valid_from, valid_to
  ON tenant_memberships
  FOR EACH ROW EXECUTE FUNCTION qqq_private.sync_identity_membership_status();

-- Existing membership rows are copied only when the migration principal can bypass
-- forced RLS. Otherwise the private projection remains empty until a DBA performs
-- the documented privileged reconciliation. This is intentionally fail-closed.
DO $identity$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_roles
     WHERE rolname = current_user AND (rolsuper OR rolbypassrls)
  ) THEN
    INSERT INTO qqq_private.identity_membership_status
      (membership_id, tenant_id, principal_id, membership_status, valid_from, valid_to)
    SELECT membership_id, tenant_id, principal_id, membership_status, valid_from, valid_to
      FROM tenant_memberships
    ON CONFLICT (membership_id) DO UPDATE SET
      tenant_id = EXCLUDED.tenant_id,
      principal_id = EXCLUDED.principal_id,
      membership_status = EXCLUDED.membership_status,
      valid_from = EXCLUDED.valid_from,
      valid_to = EXCLUDED.valid_to,
      updated_at = clock_timestamp();
  ELSE
    RAISE NOTICE 'Existing tenant memberships were not backfilled due to forced RLS; perform privileged reconciliation before enabling app access';
  END IF;
END;
$identity$;

REVOKE ALL ON FUNCTION qqq_private.sync_identity_membership_status() FROM PUBLIC;

CREATE TABLE qqq_private.identity_token_nonces (
  key_id text NOT NULL REFERENCES qqq_private.identity_signing_keys(key_id) ON DELETE RESTRICT,
  nonce text NOT NULL CHECK (length(nonce) BETWEEN 16 AND 200),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (key_id, nonce)
);
CREATE INDEX identity_token_nonce_expiry_idx ON qqq_private.identity_token_nonces(expires_at);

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
CREATE INDEX identity_context_expiry_idx ON qqq_private.identity_contexts(expires_at);

REVOKE ALL ON ALL TABLES IN SCHEMA qqq_private FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA qqq_private FROM PUBLIC;

-- Signed assertion payload: key_id|tenant_uuid|principal_uuid|expiry_epoch_microseconds|nonce.
-- The trusted identity service signs this exact UTF-8 string with HMAC-SHA256.
CREATE OR REPLACE FUNCTION public.qqq_set_verified_identity_context(
  p_key_id text,
  p_audience text,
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
  signing_audience text;
  expiry_us text;
  payload text;
  expected_signature text;
BEGIN
  IF p_key_id IS NULL OR p_audience IS NULL OR p_tenant_id IS NULL OR p_principal_id IS NULL
     OR p_expires_at IS NULL OR p_nonce IS NULL
     OR p_nonce !~ '^[A-Za-z0-9_-]{16,200}$'
     OR p_signature_hex IS NULL OR p_signature_hex !~ '^[0-9A-Fa-f]{64}$' THEN
    RAISE EXCEPTION 'Malformed identity assertion' USING ERRCODE = '28000';
  END IF;

  IF p_expires_at <= clock_timestamp()
     OR p_expires_at > clock_timestamp() + interval '5 minutes' THEN
    RAISE EXCEPTION 'Identity assertion expired or exceeds maximum lifetime' USING ERRCODE = '28000';
  END IF;

  SELECT k.secret, k.audience INTO signing_secret, signing_audience
    FROM qqq_private.identity_signing_keys k
   WHERE k.key_id = p_key_id
     AND k.audience = p_audience
     AND k.active
     AND k.valid_from <= clock_timestamp()
     AND (k.valid_to IS NULL OR k.valid_to > p_expires_at)
   FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown, inactive or expired identity signing key' USING ERRCODE = '28000';
  END IF;

  expiry_us := floor(extract(epoch FROM p_expires_at) * 1000000)::bigint::text;
  payload := p_key_id || '|' || p_audience || '|' || p_tenant_id::text || '|' || p_principal_id::text || '|' || expiry_us || '|' || p_nonce;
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
    SELECT 1 FROM qqq_private.identity_membership_status m
     WHERE m.tenant_id = p_tenant_id
       AND m.principal_id = p_principal_id
       AND m.membership_status = 'ACTIVE'
       AND m.valid_from <= clock_timestamp()
       AND (m.valid_to IS NULL OR m.valid_to > clock_timestamp())
  ) THEN
    RAISE EXCEPTION 'No active tenant membership for identity assertion' USING ERRCODE = '28000';
  END IF;

  -- Bounded cleanup: expired assertions can no longer be replayed.
  DELETE FROM qqq_private.identity_token_nonces WHERE expires_at <= clock_timestamp();
  DELETE FROM qqq_private.identity_contexts
   WHERE expires_at <= clock_timestamp()
      OR (backend_pid = pg_backend_pid() AND transaction_id <> txid_current());

  -- A nonce is single-use once this transaction commits, including across concurrent requests.
  -- A rollback also rolls back nonce consumption; the trusted issuer must not reissue a nonce.
  INSERT INTO qqq_private.identity_token_nonces(key_id, nonce, expires_at)
  VALUES (p_key_id, p_nonce, p_expires_at);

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
    JOIN principals p ON p.principal_id = c.principal_id AND p.status = 'ACTIVE'
    JOIN qqq_private.identity_signing_keys k ON k.key_id = c.key_id AND k.active
      AND k.valid_from <= clock_timestamp() AND (k.valid_to IS NULL OR k.valid_to > clock_timestamp())
    JOIN qqq_private.identity_membership_status m
      ON m.tenant_id = c.tenant_id AND m.principal_id = c.principal_id
     AND m.membership_status = 'ACTIVE'
     AND m.valid_from <= clock_timestamp()
     AND (m.valid_to IS NULL OR m.valid_to > clock_timestamp())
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
    JOIN principals p ON p.principal_id = c.principal_id AND p.status = 'ACTIVE'
    JOIN qqq_private.identity_signing_keys k ON k.key_id = c.key_id AND k.active
      AND k.valid_from <= clock_timestamp() AND (k.valid_to IS NULL OR k.valid_to > clock_timestamp())
    JOIN qqq_private.identity_membership_status m
      ON m.tenant_id = c.tenant_id AND m.principal_id = c.principal_id
     AND m.membership_status = 'ACTIVE'
     AND m.valid_from <= clock_timestamp()
     AND (m.valid_to IS NULL OR m.valid_to > clock_timestamp())
   WHERE c.backend_pid = pg_backend_pid()
     AND c.transaction_id = txid_current()
     AND c.expires_at > clock_timestamp()
$identity$;

REVOKE ALL ON FUNCTION public.qqq_set_verified_identity_context(text, text, uuid, uuid, timestamptz, text, text) FROM PUBLIC;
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
  IF j.job_status NOT IN ('AUTHORIZED','QUEUED','RUNNING','PAUSED') OR NOT j.execution_authorized
     OR nullif(trim(j.authorization_ref), '') IS NULL THEN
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
    IF NOT NEW.execution_authorized OR nullif(trim(NEW.authorization_ref), '') IS NULL THEN
      RAISE EXCEPTION 'Replay execution state requires explicit authorization reference' USING ERRCODE = '42501';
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

-- Revocation and time-based expiry are enforced by the state-transition trigger and
-- qqq_mobile_assert_replay_execution. The trusted worker MUST call that function
-- immediately before each side-effecting unit. No asynchronous cancellation is implied.

-- Explicit role provisioning is intentionally separate. A DBA must grant:
--   GRANT EXECUTE ON FUNCTION public.qqq_set_verified_identity_context(text,text,uuid,uuid,timestamptz,text,text) TO <trusted_app_role>;
--   GRANT EXECUTE ON FUNCTION public.qqq_mobile_assert_replay_execution(uuid) TO <trusted_replay_worker_role>;
--   GRANT SELECT, INSERT, UPDATE, DELETE on approved tenant tables to <trusted_app_role>;
-- Never grant either function or table access to PUBLIC/untrusted client roles.
