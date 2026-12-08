"""Live PostgreSQL acceptance tests.

These tests run only when QQQ_TEST_DATABASE_URL is configured by an isolated CI database.
They deliberately exercise the new migration with a non-owner, non-superuser role.
"""
import os
import uuid

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.exc import DBAPIError, IntegrityError

DATABASE_URL = os.getenv("QQQ_TEST_DATABASE_URL")


@pytest.fixture(scope="module")
def pg_engine():
    if not DATABASE_URL:
        pytest.skip("QQQ_TEST_DATABASE_URL is not configured; live PostgreSQL checks are not run")
    engine = create_engine(DATABASE_URL, future=True)
    try:
        with engine.connect() as conn:
            revision = conn.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
            assert revision == "0004_omega_mobile_fabric"
        yield engine
    finally:
        engine.dispose()


def test_live_schema_and_tenant_rls_use_non_owner_non_bypass_role(pg_engine):
    tenant_a, tenant_b = uuid.uuid4(), uuid.uuid4()
    principal = uuid.uuid4()
    subject_a, subject_b = uuid.uuid4(), uuid.uuid4()
    role_name = "qqq_omega_ci_app"

    with pg_engine.connect() as conn:
        tx = conn.begin()
        try:
            conn.execute(text("""
                DO $$ BEGIN
                  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'qqq_omega_ci_app') THEN
                    CREATE ROLE qqq_omega_ci_app NOLOGIN NOSUPERUSER NOBYPASSRLS;
                  END IF;
                END $$;
            """))
            conn.execute(text("GRANT USAGE ON SCHEMA public TO qqq_omega_ci_app"))
            conn.execute(text("GRANT SELECT, INSERT ON trust_assessments TO qqq_omega_ci_app"))

            federation_id, region_id, jurisdiction_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
            country_code = "UG"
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
                VALUES (:code, 'CI synthetic country', :region)
            """), {"code": country_code, "region": region_id})
            conn.execute(text("""
                INSERT INTO jurisdictions
                  (jurisdiction_id, country_code, jurisdiction_key, jurisdiction_name, jurisdiction_type)
                VALUES (:id, :country, 'ci-jurisdiction', 'CI jurisdiction', 'NATIONAL')
            """), {"id": jurisdiction_id, "country": country_code})
            conn.execute(text("""
                INSERT INTO tenants (tenant_id, tenant_key, country_code, jurisdiction_id)
                VALUES (:id, :key, :country, :jurisdiction)
            """), {"id": tenant_a, "key": f"ci-a-{tenant_a}", "country": country_code, "jurisdiction": jurisdiction_id})
            conn.execute(text("""
                INSERT INTO tenants (tenant_id, tenant_key, country_code, jurisdiction_id)
                VALUES (:id, :key, :country, :jurisdiction)
            """), {"id": tenant_b, "key": f"ci-b-{tenant_b}", "country": country_code, "jurisdiction": jurisdiction_id})
            conn.execute(text("""
                INSERT INTO principals (principal_id, principal_type, display_label, status)
                VALUES (:id, 'HUMAN', 'CI reviewer', 'ACTIVE')
            """), {"id": principal})
            for tenant_id, subject_id in ((tenant_a, subject_a), (tenant_b, subject_b)):
                conn.execute(text("""
                    INSERT INTO trust_assessments
                      (tenant_id, subject_type, subject_id, assessor_principal_id,
                       evidence_score, verification_score, auditability_score,
                       repeatability_score, uncertainty_score, trust_score, formula_version, status)
                    VALUES
                      (:tenant, 'TEST_SUBJECT', :subject, :assessor,
                       90, 90, 90, 90, 10, 90, 'ci-1', 'ASSESSED')
                """), {"tenant": tenant_id, "subject": subject_id, "assessor": principal})

            role = conn.execute(text("""
                SELECT rolsuper, rolbypassrls
                FROM pg_roles WHERE rolname = :role
            """), {"role": role_name}).one()
            assert role.rolsuper is False
            assert role.rolbypassrls is False

            conn.execute(text("SET LOCAL ROLE qqq_omega_ci_app"))
            conn.execute(text("SELECT set_config('app.tenant_id', '', true)"))
            assert conn.execute(text("SELECT count(*) FROM trust_assessments")).scalar_one() == 0

            conn.execute(text("SELECT set_config('app.tenant_id', :tenant, true)"), {"tenant": str(tenant_a)})
            visible = conn.execute(text("SELECT subject_id FROM trust_assessments")).scalars().all()
            assert visible == [subject_a]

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
                    """), {"tenant": tenant_b, "subject": uuid.uuid4(), "assessor": principal})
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
