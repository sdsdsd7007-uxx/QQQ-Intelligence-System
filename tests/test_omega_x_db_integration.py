"""Live PostgreSQL acceptance tests for trusted tenant identity and mobile guards.

Only run against an isolated CI database. These tests deliberately use roles that
are neither owners, superusers nor BYPASSRLS roles.
"""
import hashlib
import hmac
import os
import time
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.exc import DBAPIError

DATABASE_URL = os.getenv("QQQ_TEST_DATABASE_URL")
ROLE_APP = "qqq_omega_ci_app"
ROLE_WORKER = "qqq_omega_ci_worker"
KEY_ID = "ci-identity-key"
KEY_SECRET = bytes.fromhex("91" * 32)


@pytest.fixture(scope="module")
def pg_engine():
    if not DATABASE_URL:
        pytest.skip("QQQ_TEST_DATABASE_URL is not configured; live PostgreSQL checks are not run")
    engine = create_engine(DATABASE_URL, future=True)
    try:
        with engine.connect() as conn:
            revision = conn.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
            assert revision == "0005_trusted_identity_mobile_guards"
        yield engine
    finally:
        engine.dispose()


def _epoch_microseconds(value):
    epoch = datetime(1970, 1, 1, tzinfo=timezone.utc)
    return (value - epoch) // timedelta(microseconds=1)


def _signed_assertion(tenant_id, principal_id, expires_at, nonce):
    payload = f"{KEY_ID}|{tenant_id}|{principal_id}|{_epoch_microseconds(expires_at)}|{nonce}"
    signature = hmac.new(KEY_SECRET, payload.encode("utf-8"), hashlib.sha256).hexdigest()
    return {
        "key_id": KEY_ID,
        "tenant_id": str(tenant_id),
        "principal_id": str(principal_id),
        "expires_at": expires_at,
        "nonce": nonce,
        "signature": signature,
    }


def _seed_scope(conn, with_mobile=False):
    tenant_a, tenant_b = uuid.uuid4(), uuid.uuid4()
    requester, reviewer = uuid.uuid4(), uuid.uuid4()
    federation_id, region_id, jurisdiction_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    conn.execute(text("""
        INSERT INTO federations (federation_id, federation_key, display_name)
        VALUES (:id, :key, 'CI federation')
    """), {"id": federation_id, "key": f"ci-fed-{federation_id}"})
    conn.execute(text("""
        INSERT INTO regions (region_id, federation_id, region_key, display_name)
        VALUES (:id, :federation, :key, 'CI region')
    """), {"id": region_id, "federation": federation_id, "key": f"ci-region-{region_id}"})
    conn.execute(text("""
        INSERT INTO countries (country_code, country_name, region_id)
        VALUES ('UG', 'CI synthetic country', :region)
    """), {"region": region_id})
    conn.execute(text("""
        INSERT INTO jurisdictions
          (jurisdiction_id, country_code, jurisdiction_key, jurisdiction_name, jurisdiction_type)
        VALUES (:id, 'UG', :key, 'CI jurisdiction', 'NATIONAL')
    """), {"id": jurisdiction_id, "key": f"ci-jurisdiction-{jurisdiction_id}"})
    for tenant_id in (tenant_a, tenant_b):
        conn.execute(text("""
            INSERT INTO tenants (tenant_id, tenant_key, country_code, jurisdiction_id)
            VALUES (:id, :key, 'UG', :jurisdiction)
        """), {"id": tenant_id, "key": f"ci-tenant-{tenant_id}", "jurisdiction": jurisdiction_id})
    for principal_id, label in ((requester, "CI requester"), (reviewer, "CI reviewer")):
        conn.execute(text("""
            INSERT INTO principals (principal_id, principal_type, display_label, status)
            VALUES (:id, 'HUMAN', :label, 'ACTIVE')
        """), {"id": principal_id, "label": label})
    for tenant_id in (tenant_a, tenant_b):
        for principal_id, approver_id in ((requester, reviewer), (reviewer, requester)):
            conn.execute(text("""
                INSERT INTO tenant_memberships
                  (tenant_id, principal_id, membership_status, purpose_scope, valid_from, approved_by)
                VALUES (:tenant, :principal, 'ACTIVE', ARRAY['CI_TEST'], now() - interval '1 minute', :approver)
            """), {"tenant": tenant_id, "principal": principal_id, "approver": approver_id})
    conn.execute(text("""
        INSERT INTO qqq_private.identity_signing_keys
          (key_id, secret, active, valid_from)
        VALUES (:key, :secret, true, now() - interval '1 minute')
        ON CONFLICT (key_id) DO UPDATE
          SET secret = EXCLUDED.secret, active = true,
              valid_from = EXCLUDED.valid_from, valid_to = NULL
    """), {"key": KEY_ID, "secret": KEY_SECRET})
    return tenant_a, tenant_b, requester, reviewer


def _assertion_as_role(conn, tenant, principal, expires_at=None, nonce=None):
    expires_at = expires_at or (datetime.now(timezone.utc) + timedelta(minutes=2))
    nonce = nonce or uuid.uuid4().hex + uuid.uuid4().hex
    token = _signed_assertion(tenant, principal, expires_at, nonce)
    conn.execute(text("""
        SELECT public.qqq_set_verified_identity_context(
          :key_id, :tenant_id, :principal_id, :expires_at, :nonce, :signature
        )
    """), token)


def test_signed_identity_context_blocks_guc_forgery_and_cross_tenant_crud(pg_engine):
    with pg_engine.connect() as conn:
        tx = conn.begin()
        try:
            tenant_a, tenant_b, requester, reviewer = _seed_scope(conn)
            subject_a, subject_b = uuid.uuid4(), uuid.uuid4()
            for tenant_id, subject_id in ((tenant_a, subject_a), (tenant_b, subject_b)):
                conn.execute(text("""
                    INSERT INTO trust_assessments
                      (tenant_id, subject_type, subject_id, assessor_principal_id,
                       evidence_score, verification_score, auditability_score,
                       repeatability_score, uncertainty_score, trust_score, formula_version, status)
                    VALUES
                      (:tenant, 'TEST_SUBJECT', :subject, :assessor,
                       90, 90, 90, 90, 10, 90, 'ci-1', 'ASSESSED')
                """), {"tenant": tenant_id, "subject": subject_id, "assessor": requester})
            device_a, device_b = uuid.uuid4(), uuid.uuid4()
            for tenant_id, device_id in ((tenant_a, device_a), (tenant_b, device_b)):
                conn.execute(text("""
                    INSERT INTO mobile_devices
                      (device_id, tenant_id, device_key, platform, device_family, created_by)
                    VALUES (:device, :tenant, :key, 'ANDROID', 'PHONE', :principal)
                """), {"device": device_id, "tenant": tenant_id,
                       "key": f"ci-device-{device_id}", "principal": requester})

            conn.execute(text(f"""
                DO $$ BEGIN
                  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{ROLE_APP}') THEN
                    CREATE ROLE {ROLE_APP} NOLOGIN NOSUPERUSER NOBYPASSRLS;
                  END IF;
                END $$;
            """))
            conn.execute(text(f"GRANT USAGE ON SCHEMA public TO {ROLE_APP}"))
            conn.execute(text(f"GRANT SELECT, INSERT, UPDATE, DELETE ON trust_assessments, mobile_devices TO {ROLE_APP}"))
            conn.execute(text(f"GRANT EXECUTE ON FUNCTION public.qqq_set_verified_identity_context(text, uuid, uuid, timestamptz, text, text) TO {ROLE_APP}"))

            role = conn.execute(text("SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = :role"),
                                {"role": ROLE_APP}).one()
            assert role.rolsuper is False and role.rolbypassrls is False

            conn.execute(text(f"SET LOCAL ROLE {ROLE_APP}"))
            # Arbitrary session GUCs cannot establish identity.
            conn.execute(text("SELECT set_config('app.tenant_id', :tenant, true)"),
                         {"tenant": str(tenant_a)})
            conn.execute(text("SELECT set_config('app.principal_id', :principal, true)"),
                         {"principal": str(requester)})
            assert conn.execute(text("SELECT count(*) FROM trust_assessments")).scalar_one() == 0

            _assertion_as_role(conn, tenant_a, requester)
            # Forging both old GUCs after authentication must not switch the DB identity.
            conn.execute(text("SELECT set_config('app.tenant_id', :tenant, true)"),
                         {"tenant": str(tenant_b)})
            conn.execute(text("SELECT set_config('app.principal_id', :principal, true)"),
                         {"principal": str(reviewer)})
            assert conn.execute(text("SELECT public.qqq_current_tenant_id()")).scalar_one() == tenant_a
            assert conn.execute(text("SELECT public.qqq_current_principal_id()")).scalar_one() == requester
            assert conn.execute(text("SELECT subject_id FROM trust_assessments")).scalars().all() == [subject_a]
            assert conn.execute(text("SELECT device_id FROM mobile_devices")).scalars().all() == [device_a]

            # Application roles cannot inspect the private signing-key store.
            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("SELECT secret FROM qqq_private.identity_signing_keys"))

            # Cross-tenant INSERT is denied by WITH CHECK for both a QQQ table and a mobile table.
            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("""
                        INSERT INTO trust_assessments
                          (tenant_id, subject_type, subject_id, assessor_principal_id,
                           evidence_score, verification_score, auditability_score,
                           repeatability_score, uncertainty_score, trust_score, formula_version, status)
                        VALUES
                          (:tenant, 'TEST_SUBJECT', :subject, :assessor,
                           90, 90, 90, 90, 10, 90, 'ci-1', 'ASSESSED')
                    """), {"tenant": tenant_b, "subject": uuid.uuid4(), "assessor": requester})
            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("""
                        INSERT INTO mobile_devices
                          (tenant_id, device_key, platform, device_family, created_by)
                        VALUES (:tenant, :key, 'ANDROID', 'PHONE', :principal)
                    """), {"tenant": tenant_b, "key": f"ci-forged-{uuid.uuid4()}", "principal": requester})

            # Cross-tenant UPDATE and DELETE affect zero rows (RLS hides the foreign tenant).
            assert conn.execute(text("UPDATE trust_assessments SET trust_score = 1 WHERE tenant_id = :tenant"),
                                {"tenant": tenant_b}).rowcount == 0
            assert conn.execute(text("DELETE FROM trust_assessments WHERE tenant_id = :tenant"),
                                {"tenant": tenant_b}).rowcount == 0
            assert conn.execute(text("UPDATE mobile_devices SET device_key = 'forged' WHERE tenant_id = :tenant"),
                                {"tenant": tenant_b}).rowcount == 0
            assert conn.execute(text("DELETE FROM mobile_devices WHERE tenant_id = :tenant"),
                                {"tenant": tenant_b}).rowcount == 0

            # Revocation invalidates the already-established context in the same transaction.
            conn.execute(text("RESET ROLE"))
            conn.execute(text("""
                UPDATE tenant_memberships SET membership_status = 'REVOKED'
                 WHERE tenant_id = :tenant AND principal_id = :principal
            """), {"tenant": tenant_a, "principal": requester})
            conn.execute(text(f"SET LOCAL ROLE {ROLE_APP}"))
            assert conn.execute(text("SELECT public.qqq_current_tenant_id()")).scalar_one() is None
            assert conn.execute(text("SELECT count(*) FROM trust_assessments")).scalar_one() == 0
            conn.execute(text("RESET ROLE"))
            tx.rollback()
        except Exception:
            if tx.is_active:
                tx.rollback()
            raise


def test_identity_assertion_rejects_bad_signature_expiry_and_replay(pg_engine):
    with pg_engine.connect() as conn:
        tx = conn.begin()
        try:
            tenant_a, _, requester, _ = _seed_scope(conn)
            conn.execute(text(f"""
                DO $$ BEGIN
                  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{ROLE_APP}') THEN
                    CREATE ROLE {ROLE_APP} NOLOGIN NOSUPERUSER NOBYPASSRLS;
                  END IF;
                END $$;
            """))
            conn.execute(text(f"GRANT USAGE ON SCHEMA public TO {ROLE_APP}"))
            conn.execute(text(f"GRANT EXECUTE ON FUNCTION public.qqq_set_verified_identity_context(text, uuid, uuid, timestamptz, text, text) TO {ROLE_APP}"))
            conn.execute(text(f"SET LOCAL ROLE {ROLE_APP}"))

            expires = datetime.now(timezone.utc) + timedelta(minutes=2)
            token = _signed_assertion(tenant_a, requester, expires, uuid.uuid4().hex + uuid.uuid4().hex)
            token["signature"] = "0" * 64
            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    # Deliberately invoke with a malformed signature.
                    conn.execute(text("""
                        SELECT public.qqq_set_verified_identity_context(
                          :key_id, :tenant_id, :principal_id, :expires_at, :nonce, :signature
                        )
                    """), token)

            expired = datetime.now(timezone.utc) - timedelta(seconds=1)
            expired_token = _signed_assertion(tenant_a, requester, expired, uuid.uuid4().hex + uuid.uuid4().hex)
            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("""
                        SELECT public.qqq_set_verified_identity_context(
                          :key_id, :tenant_id, :principal_id, :expires_at, :nonce, :signature
                        )
                    """), expired_token)

            # Membership revocation is synchronized to the private identity projection.
            conn.execute(text("RESET ROLE"))
            conn.execute(text("""
                UPDATE tenant_memberships SET membership_status = 'REVOKED'
                 WHERE tenant_id = :tenant AND principal_id = :principal
            """), {"tenant": tenant_a, "principal": requester})
            conn.execute(text(f"SET LOCAL ROLE {ROLE_APP}"))
            revoked_token = _signed_assertion(
                tenant_a, requester, datetime.now(timezone.utc) + timedelta(minutes=2),
                uuid.uuid4().hex + uuid.uuid4().hex
            )
            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("""
                        SELECT public.qqq_set_verified_identity_context(
                          :key_id, :tenant_id, :principal_id, :expires_at, :nonce, :signature
                        )
                    """), revoked_token)
            conn.execute(text("RESET ROLE"))
            tx.rollback()
        except Exception:
            if tx.is_active:
                tx.rollback()
            raise


def test_mobile_replay_revalidates_authorization_source_and_permission(pg_engine):
    with pg_engine.connect() as conn:
        tx = conn.begin()
        try:
            tenant, _, requester, reviewer = _seed_scope(conn)
            device_id, recording_id, replay_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
            conn.execute(text(f"""
                DO $$ BEGIN
                  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{ROLE_WORKER}') THEN
                    CREATE ROLE {ROLE_WORKER} NOLOGIN NOSUPERUSER NOBYPASSRLS;
                  END IF;
                END $$;
            """))
            conn.execute(text(f"GRANT USAGE ON SCHEMA public TO {ROLE_WORKER}"))
            conn.execute(text(f"GRANT EXECUTE ON FUNCTION public.qqq_mobile_assert_replay_execution(uuid) TO {ROLE_WORKER}"))
            conn.execute(text(f"GRANT EXECUTE ON FUNCTION public.qqq_set_verified_identity_context(text, uuid, uuid, timestamptz, text, text) TO {ROLE_WORKER}"))

            conn.execute(text("""
                INSERT INTO mobile_devices
                  (device_id, tenant_id, device_key, platform, device_family, enrollment_status,
                   identity_status, created_by, approved_by, approved_at)
                VALUES (:device, :tenant, :key, 'ANDROID', 'PHONE', 'ENROLLED',
                        'VERIFIED', :requester, :reviewer, now())
            """), {"device": device_id, "tenant": tenant, "key": f"ci-replay-device-{device_id}",
                   "requester": requester, "reviewer": reviewer})
            conn.execute(text("""
                INSERT INTO mobile_recordings
                  (recording_id, tenant_id, device_id, owner_principal_id, media_type,
                   storage_ref, content_hash, consent_evidence_ref, purpose, classification,
                   retention_policy_ref, replay_eligibility, recording_status, reviewed_by, reviewed_at)
                VALUES (:recording, :tenant, :device, :requester, 'STRUCTURED_DATA',
                        'ci://recording', :hash, 'CI-CONSENT', 'CI replay guard test', 'INTERNAL',
                        'CI-RETENTION', 'ELIGIBLE_FOR_SIMULATION', 'VALIDATED', :reviewer, now())
            """), {"recording": recording_id, "tenant": tenant, "device": device_id,
                   "requester": requester, "reviewer": reviewer, "hash": "a" * 64})
            conn.execute(text("""
                INSERT INTO mobile_permission_grants
                  (tenant_id, device_id, permission_scope, purpose, consent_evidence_ref,
                   granted_by, reviewed_by, permission_status, valid_from, valid_to)
                VALUES (:tenant, :device, 'REPLAY_EXECUTION', 'CI replay guard test', 'CI-CONSENT',
                        :requester, :reviewer, 'ACTIVE', now() - interval '1 minute', now() + interval '5 minutes')
            """), {"tenant": tenant, "device": device_id, "requester": requester, "reviewer": reviewer})

            conn.execute(text("""
                INSERT INTO mobile_replay_jobs
                  (replay_id, tenant_id, device_id, recording_id, requested_by, requested_count,
                   replay_mode, execution_environment, job_status, execution_authorized,
                   approval_principal_id, authorization_ref, authorization_expires_at, idempotency_key)
                VALUES (:replay, :tenant, :device, :recording, :requester, 1,
                        'SIMULATION_XN', 'SIMULATION', 'PROPOSED', false,
                        NULL, NULL, NULL, :idem)
            """), {"replay": replay_id, "tenant": tenant, "device": device_id,
                   "recording": recording_id, "requester": requester, "idem": f"ci-{replay_id}"})

            # Direct state escalation without authorization is rejected by the database.
            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("""
                        UPDATE mobile_replay_jobs SET job_status = 'QUEUED' WHERE replay_id = :replay
                    """), {"replay": replay_id})

            expiry = datetime.now(timezone.utc) + timedelta(minutes=1)
            conn.execute(text("""
                UPDATE mobile_replay_jobs
                   SET job_status = 'QUEUED', execution_authorized = true,
                       approval_principal_id = :reviewer, authorization_ref = 'CI-AUTH',
                       authorization_expires_at = :expiry
                 WHERE replay_id = :replay
            """), {"reviewer": reviewer, "expiry": expiry, "replay": replay_id})

            conn.execute(text(f"SET LOCAL ROLE {ROLE_WORKER}"))
            _assertion_as_role(conn, tenant, requester)
            conn.execute(text("SELECT public.qqq_mobile_assert_replay_execution(:replay)"),
                         {"replay": replay_id})
            conn.execute(text("RESET ROLE"))

            # Source eligibility revocation is rechecked at the execution boundary.
            conn.execute(text("""
                UPDATE mobile_recordings SET replay_eligibility = 'REVOKED'
                 WHERE recording_id = :recording
            """), {"recording": recording_id})
            conn.execute(text(f"SET LOCAL ROLE {ROLE_WORKER}"))
            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("SELECT public.qqq_mobile_assert_replay_execution(:replay)"),
                                 {"replay": replay_id})
            conn.execute(text("RESET ROLE"))

            # Restoring an eligible source does not erase the permission revocation check.
            conn.execute(text("""
                UPDATE mobile_recordings SET replay_eligibility = 'ELIGIBLE_FOR_SIMULATION'
                 WHERE recording_id = :recording
            """), {"recording": recording_id})
            conn.execute(text("""
                UPDATE mobile_permission_grants SET permission_status = 'REVOKED'
                 WHERE tenant_id = :tenant AND device_id = :device
                   AND permission_scope = 'REPLAY_EXECUTION'
            """), {"tenant": tenant, "device": device_id})
            conn.execute(text(f"SET LOCAL ROLE {ROLE_WORKER}"))
            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("SELECT public.qqq_mobile_assert_replay_execution(:replay)"),
                                 {"replay": replay_id})
            conn.execute(text("RESET ROLE"))

            # A separately authorized job proves expiry is checked even after enqueue.
            conn.execute(text("""
                UPDATE mobile_permission_grants
                   SET permission_status = 'ACTIVE', valid_to = now() + interval '5 minutes'
                 WHERE tenant_id = :tenant AND device_id = :device
                   AND permission_scope = 'REPLAY_EXECUTION'
            """), {"tenant": tenant, "device": device_id})
            replay_id_2 = uuid.uuid4()
            conn.execute(text("""
                INSERT INTO mobile_replay_jobs
                  (replay_id, tenant_id, device_id, recording_id, requested_by, requested_count,
                   replay_mode, execution_environment, job_status, execution_authorized,
                   approval_principal_id, authorization_ref, authorization_expires_at, idempotency_key)
                VALUES (:replay, :tenant, :device, :recording, :requester, 1,
                        'SIMULATION_XN', 'SIMULATION', 'PROPOSED', false,
                        NULL, NULL, NULL, :idem)
            """), {"replay": replay_id_2, "tenant": tenant, "device": device_id,
                   "recording": recording_id, "requester": requester, "idem": f"ci-{replay_id_2}"})
            short_expiry = datetime.now(timezone.utc) + timedelta(seconds=2)
            conn.execute(text("""
                UPDATE mobile_replay_jobs
                   SET job_status = 'QUEUED', execution_authorized = true,
                       approval_principal_id = :reviewer, authorization_ref = 'CI-AUTH-EXPIRING',
                       authorization_expires_at = :expiry
                 WHERE replay_id = :replay
            """), {"reviewer": reviewer, "expiry": short_expiry, "replay": replay_id_2})
            conn.execute(text(f"SET LOCAL ROLE {ROLE_WORKER}"))
            conn.execute(text("SELECT public.qqq_mobile_assert_replay_execution(:replay)"),
                         {"replay": replay_id_2})
            time.sleep(2.1)
            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("SELECT public.qqq_mobile_assert_replay_execution(:replay)"),
                                 {"replay": replay_id_2})
            conn.execute(text("RESET ROLE"))

            # A fresh job cannot enter QUEUED after its source has been revoked.
            replay_id_2 = uuid.uuid4()
            conn.execute(text("""
                INSERT INTO mobile_replay_jobs
                  (replay_id, tenant_id, device_id, recording_id, requested_by, requested_count,
                   replay_mode, execution_environment, job_status, execution_authorized, idempotency_key)
                VALUES (:replay, :tenant, :device, :recording, :requester, 1,
                        'SIMULATION_XN', 'SIMULATION', 'PROPOSED', false, :idem)
            """), {"replay": replay_id_2, "tenant": tenant, "device": device_id,
                   "recording": recording_id, "requester": requester, "idem": f"ci-{replay_id_2}"})
            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("""
                        UPDATE mobile_replay_jobs
                           SET job_status = 'QUEUED', execution_authorized = true,
                               approval_principal_id = :reviewer, authorization_ref = 'CI-AUTH',
                               authorization_expires_at = now() + interval '1 minute'
                         WHERE replay_id = :replay
                    """), {"reviewer": reviewer, "replay": replay_id_2})
            tx.rollback()
        except Exception:
            if tx.is_active:
                tx.rollback()
            raise


def test_live_hierarchy_cycle_and_parent_type_constraints(pg_engine):
    with pg_engine.connect() as conn:
        tx = conn.begin()
        try:
            federation_id = uuid.uuid4()
            conn.execute(text("""
                INSERT INTO federations (federation_id, federation_key, display_name, status)
                VALUES (:id, :key, 'CI Federation', 'PROPOSED')
            """), {"id": federation_id, "key": f"ci-fed-{federation_id}"})
            planet_id, federation_node_id = uuid.uuid4(), uuid.uuid4()
            conn.execute(text("""
                INSERT INTO hierarchy_nodes (node_id, node_type, node_key, node_name)
                VALUES (:id, 'PLANET', 'ci-planet', 'CI Planet')
            """), {"id": planet_id})
            conn.execute(text("""
                INSERT INTO hierarchy_nodes
                  (node_id, parent_node_id, node_type, node_key, node_name, federation_id)
                VALUES (:id, :parent, 'FEDERATION', 'ci-federation', 'CI Federation', :federation)
            """), {"id": federation_node_id, "parent": planet_id, "federation": federation_id})

            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("""
                        INSERT INTO hierarchy_nodes
                          (node_id, parent_node_id, node_type, node_key, node_name, federation_id)
                        VALUES (:id, :parent, 'REGION', 'bad-region', 'Bad Region', :federation)
                    """), {"id": uuid.uuid4(), "parent": planet_id, "federation": federation_id})

            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("""
                        UPDATE hierarchy_nodes SET parent_node_id = :parent WHERE node_id = :node
                    """), {"parent": federation_node_id, "node": planet_id})
            tx.rollback()
        except Exception:
            if tx.is_active:
                tx.rollback()
            raise


def test_identity_nonce_cannot_be_replayed_across_transactions(pg_engine):
    with pg_engine.connect() as conn:
        tx = conn.begin()
        try:
            tenant, _, requester, _ = _seed_scope(conn)
            conn.execute(text(f"""
                DO $$ BEGIN
                  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{ROLE_APP}') THEN
                    CREATE ROLE {ROLE_APP} NOLOGIN NOSUPERUSER NOBYPASSRLS;
                  END IF;
                END $$;
            """))
            conn.execute(text(f"GRANT USAGE ON SCHEMA public TO {ROLE_APP}"))
            conn.execute(text(f"GRANT EXECUTE ON FUNCTION public.qqq_set_verified_identity_context(text, uuid, uuid, timestamptz, text, text) TO {ROLE_APP}"))
            token = _signed_assertion(
                tenant, requester, datetime.now(timezone.utc) + timedelta(minutes=2),
                uuid.uuid4().hex + uuid.uuid4().hex
            )
            conn.execute(text(f"SET LOCAL ROLE {ROLE_APP}"))
            conn.execute(text("""
                SELECT public.qqq_set_verified_identity_context(
                  :key_id, :tenant_id, :principal_id, :expires_at, :nonce, :signature
                )
            """), token)
            conn.execute(text("RESET ROLE"))
            tx.commit()
        except Exception:
            if tx.is_active:
                tx.rollback()
            raise

        tx2 = conn.begin()
        try:
            conn.execute(text(f"SET LOCAL ROLE {ROLE_APP}"))
            with pytest.raises(DBAPIError):
                with conn.begin_nested():
                    conn.execute(text("""
                        SELECT public.qqq_set_verified_identity_context(
                          :key_id, :tenant_id, :principal_id, :expires_at, :nonce, :signature
                        )
                    """), token)
            conn.execute(text("RESET ROLE"))
            tx2.rollback()
        except Exception:
            if tx2.is_active:
                tx2.rollback()
            raise


def test_all_mobile_tables_have_forced_rls(pg_engine):
    expected = [
        "mobile_devices", "mobile_installations", "mobile_permission_grants",
        "mobile_event_records", "mobile_observations", "mobile_twin_snapshots",
        "mobile_sync_jobs", "mobile_recordings", "mobile_replay_jobs",
        "mobile_replay_attempts", "mobile_checkpoints", "mobile_verifications",
    ]
    with pg_engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity,
                   count(p.policyname) AS policy_count
              FROM pg_class c
              JOIN pg_namespace n ON n.oid = c.relnamespace
              LEFT JOIN pg_policies p ON p.schemaname = n.nspname AND p.tablename = c.relname
             WHERE n.nspname = 'public' AND c.relname::text = ANY(:tables)
             GROUP BY c.relname, c.relrowsecurity, c.relforcerowsecurity
        """), {"tables": expected}).all()
    found = {row.relname: row for row in rows}
    assert set(found) == set(expected)
    assert all(found[name].relrowsecurity and found[name].relforcerowsecurity
               and found[name].policy_count >= 1 for name in expected)

