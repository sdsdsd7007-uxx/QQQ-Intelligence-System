import json
from pathlib import Path

import yaml
from openapi_spec_validator import validate_spec
import pytest

from qqq_omega.mobile_contracts import (
    MobileContractError,
    validate_mobile_event,
    validate_mobile_replay_job,
    validate_mobile_twin,
)

ROOT = Path(__file__).resolve().parents[1]


def read_json(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def valid_event():
    return {
        "specversion": "1.0",
        "id": "EVT-MOB-001",
        "source": "urn:omega:mobile:device:0001",
        "type": "org.omega.mobile.power.battery-changed.v1",
        "time": "2026-12-08T13:30:00Z",
        "tenantid": "11111111-1111-4111-8111-111111111111",
        "deviceid": "22222222-2222-4222-8222-222222222222",
        "platform": "ANDROID",
        "environment": "test",
        "data": {
            "eventcategory": "POWER",
            "actor": {"kind": "DEVICE", "ref": "device-agent", "authenticated": True},
            "context": {
                "deviceid": "22222222-2222-4222-8222-222222222222",
                "applicationstate": "FOREGROUND",
                "connectivitymode": "ONLINE",
                "powerstate": "NORMAL"
            },
            "classification": "INTERNAL",
            "payload": {"battery_percent": 82},
            "provenance": {
                "capture_method": "NATIVE_API",
                "integrity_status": "HASHED",
                "source_timestamp": "2026-12-08T13:30:00Z"
            },
            "authorization": {
                "scope": "POWER_STATE",
                "purpose": "device health display",
                "execution_authorized": False
            }
        }
    }


def valid_twin():
    return {
        "twin_id": "33333333-3333-4333-8333-333333333333",
        "tenant_id": "11111111-1111-4111-8111-111111111111",
        "device_id": "22222222-2222-4222-8222-222222222222",
        "platform": "ANDROID",
        "twin_version": 1,
        "identity_status": "ENROLLED",
        "lifecycle_status": "ACTIVE",
        "observed_state": {
            "runtime": "FOREGROUND",
            "power": {"mode": "NORMAL", "battery_percent": 82, "charging": False, "observed_at": "2026-12-08T13:30:00Z"},
            "network": {"mode": "ONLINE", "transport": "WIFI", "internet_available": True, "observed_at": "2026-12-08T13:30:00Z"},
            "storage": {"available_bytes": 1000, "total_bytes": 2000},
            "application": {"app_id": "org.example.app", "app_version": "1.0", "state": "FOREGROUND"}
        },
        "desired_state": {},
        "inferred_state": None,
        "verified_state": None,
        "freshness": {"status": "FRESH", "last_observed_at": "2026-12-08T13:30:00Z"},
        "provenance_refs": ["EVT-MOB-001"]
    }


def valid_replay():
    return {
        "replay_id": "44444444-4444-4444-8444-444444444444",
        "device_id": "22222222-2222-4222-8222-222222222222",
        "recording_id": "55555555-5555-4555-8555-555555555555",
        "requested_count": 100,
        "mode": "SIMULATION_XN",
        "environment": "SIMULATION",
        "status": "PROPOSED",
        "authorization": {"execution_authorized": False}
    }


def test_mobile_event_schema_and_registry_are_versioned_and_fail_closed():
    schema = read_json("schemas/omega-mobile-event.schema.json")
    registry = read_json("catalogues/omega-mobile-capability-registry.json")
    policy = read_json("policies/omega-mobile-privacy-execution.json")
    assert schema["$schema"] == "https://json-schema.org/draft/2020-12/schema"
    assert schema["$id"] == "urn:omega:mobile:event:1.0.0"
    assert schema["additionalProperties"] is False
    assert registry["status"] == "DESIGN_ONLY_NOT_IMPLEMENTED"
    assert registry["execution_authorized"] is False
    assert policy["default_decision"] == "DENY"
    assert policy["execution_rules"]["production_execution_authorized"] is False


def test_mobile_event_accepts_valid_contract_and_rejects_missing_tenant():
    event = valid_event()
    validate_mobile_event(event)
    event.pop("tenantid")
    with pytest.raises(MobileContractError, match="tenantid"):
        validate_mobile_event(event)


def test_mobile_event_rejects_authorization_smuggled_in_event():
    event = valid_event()
    event["data"]["authorization"]["execution_authorized"] = True
    with pytest.raises(MobileContractError, match="events are evidence"):
        validate_mobile_event(event)


def test_mobile_event_rejects_device_identity_mismatch():
    event = valid_event()
    event["data"]["context"]["deviceid"] = "99999999-9999-4999-8999-999999999999"
    with pytest.raises(MobileContractError, match="device IDs differ"):
        validate_mobile_event(event)


def test_mobile_twin_preserves_unknown_and_requires_evidence_for_verified_state():
    twin = valid_twin()
    validate_mobile_twin(twin)
    twin["verified_state"] = {
        "state": {"runtime": "FOREGROUND"},
        "verified_by": "reviewer-1",
        "verified_at": "2026-12-08T13:30:00Z",
        "evidence_refs": ["EVT-MOB-001"]
    }
    twin["provenance_refs"] = []
    with pytest.raises(MobileContractError, match="provenance references"):
        validate_mobile_twin(twin)


def test_mobile_twin_rejects_verified_state_without_direct_evidence_refs():
    twin = valid_twin()
    twin["verified_state"] = {
        "state": {"runtime": "FOREGROUND"},
        "verified_by": "reviewer-1",
        "verified_at": "2026-12-08T13:30:00Z",
        "evidence_refs": []
    }
    with pytest.raises(MobileContractError, match="non-empty evidence_refs"):
        validate_mobile_twin(twin)


def test_mobile_twin_rejects_active_state_for_revoked_identity():
    twin = valid_twin()
    twin["identity_status"] = "REVOKED"
    with pytest.raises(MobileContractError, match="cannot have an ACTIVE twin"):
        validate_mobile_twin(twin)


def test_replay_job_validates_bounded_simulation_but_does_not_execute():
    validate_mobile_replay_job(valid_replay())
    job = valid_replay()
    job["requested_count"] = 10001
    with pytest.raises(MobileContractError, match="between 1 and 10000"):
        validate_mobile_replay_job(job)


def test_replay_job_cannot_claim_completed_without_authorization():
    job = valid_replay()
    job["status"] = "COMPLETED"
    with pytest.raises(MobileContractError, match="cannot claim"):
        validate_mobile_replay_job(job)


def test_production_replay_requires_separate_authorization_and_approver():
    job = valid_replay()
    job["environment"] = "PRODUCTION"
    with pytest.raises(MobileContractError, match="explicit authorization"):
        validate_mobile_replay_job(job)
    job["authorization"] = {
        "execution_authorized": True,
        "authorization_ref": "AUTH-001",
        "approved_by": "reviewer-2",
        "expires_at": "2026-12-09T00:00:00Z"
    }
    job["requested_by"] = "operator-1"
    validate_mobile_replay_job(job)
    job["authorization"]["approved_by"] = "operator-1"
    with pytest.raises(MobileContractError, match="distinct approver"):
        validate_mobile_replay_job(job)


def test_mobile_database_migration_has_tenant_rls_and_replay_ledger():
    sql = (ROOT / "db/migrations/0004_omega_mobile_fabric.sql").read_text(encoding="utf-8")
    required = [
        "mobile_devices", "mobile_installations", "mobile_permission_grants",
        "mobile_event_records", "mobile_observations", "mobile_twin_snapshots",
        "mobile_sync_jobs", "mobile_recordings", "mobile_replay_jobs",
        "mobile_replay_attempts", "mobile_checkpoints", "mobile_verifications"
    ]
    for table in required:
        assert f"CREATE TABLE {table}" in sql
        assert f"'{table}'" in sql
    assert "ENABLE ROW LEVEL SECURITY" in sql
    assert "FORCE ROW LEVEL SECURITY" in sql
    assert "qqq_current_tenant_id()" in sql
    assert "UNIQUE (tenant_id, idempotency_key)" in sql
    assert "mobile_event_records_append_only" in sql
    assert "approval_principal_id <> requested_by" in sql
    assert "UNIQUE (tenant_id, recording_id, device_id)" in sql
    assert "FOREIGN KEY (tenant_id, recording_id, device_id)" in sql
    assert "qqq_mobile_validate_replay_source" in sql
    assert "source_status <> 'VALIDATED'" in sql
    assert "source_eligibility NOT IN ('ELIGIBLE_FOR_SIMULATION','ELIGIBLE_FOR_REVIEW')" in sql
    assert "execution_authorized boolean NOT NULL DEFAULT false" in sql
    assert "CHECK (execution_authorized OR job_status IN ('PROPOSED','VALIDATED','REJECTED','CANCELLED'))" in sql
    assert "CHECK (execution_authorized OR job_status IN ('PROPOSED','VALIDATED','QUEUED','REJECTED','CANCELLED'))" not in sql


def test_mobile_risk_register_has_owner_verification_and_unknown_residuals():
    register = read_json("catalogues/omega-mobile-risk-register.json")
    risks = register["risks"]
    assert len(risks) >= 12
    assert len({r["risk_id"] for r in risks}) == len(risks)
    assert all(r["owner_role"] for r in risks)
    assert all(r["verification"] for r in risks)
    assert all(r["residual_risk"] == "UNKNOWN" for r in risks)
    assert register["acceptance"]["self_acceptance_allowed"] is False


def test_mobile_openapi_is_valid_and_uses_separate_replay_proposal_route():
    spec = yaml.safe_load((ROOT / "openapi/qqq-omega-mobile.openapi.yaml").read_text(encoding="utf-8"))
    validate_spec(spec)
    assert spec["openapi"] == "3.1.0"
    assert "/v1/mobile/events" in spec["paths"]
    assert "/v1/mobile/replay-jobs" in spec["paths"]
    assert spec["components"]["schemas"]["ReplayJobProposal"]["properties"]["execution_authorized"]["const"] is False
