"""Deterministic, offline validators for the OMEGA mobile contract baseline.

These functions validate supplied data structures only. They do not authenticate
devices, verify signatures, grant permissions, contact devices, or execute jobs.
"""
from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID
import re


class MobileContractError(ValueError):
    """Raised when a mobile contract violates its declared invariants."""


PLATFORMS = {
    "ANDROID", "IOS", "IPADOS", "ANDROID_TABLET", "IOS_TABLET",
    "WEAR_OS", "WATCHOS", "EMULATOR", "SIMULATOR",
}
ENVIRONMENTS = {"development", "test", "simulation", "staging", "production"}
CLASSIFICATIONS = {"PUBLIC", "INTERNAL", "CONFIDENTIAL", "RESTRICTED"}
EVENT_CATEGORIES = {
    "DEVICE", "APPLICATION", "POWER", "NETWORK", "SENSOR",
    "RECORDING", "REPLAY", "SECURITY", "SYNC", "RECOVERY",
}
EVENT_TYPE = re.compile(r"^org\.omega\.mobile\.[a-z0-9-]+\.[a-z0-9-]+\.v[1-9][0-9]*$")


def _require(condition: bool, message: str) -> None:
    if not condition:
        raise MobileContractError(message)


def _uuid(value: Any, field: str) -> None:
    _require(isinstance(value, str), f"{field} must be a UUID string")
    try:
        UUID(value)
    except (ValueError, AttributeError, TypeError) as exc:
        raise MobileContractError(f"{field} must be a UUID string") from exc


def _timestamp(value: Any, field: str) -> None:
    _require(isinstance(value, str), f"{field} must be an RFC3339/ISO-8601 timestamp")
    try:
        datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise MobileContractError(f"{field} must be an RFC3339/ISO-8601 timestamp") from exc


def validate_mobile_event(event: dict[str, Any]) -> None:
    """Validate the OMEGA mobile event profile's security-critical structure."""
    _require(isinstance(event, dict), "event must be an object")
    required = {"specversion", "id", "source", "type", "time", "tenantid", "environment", "data"}
    _require(required.issubset(event), f"event missing required fields: {sorted(required - set(event))}")
    _require(event["specversion"] == "1.0", "unsupported CloudEvents specversion")
    _require(isinstance(event["id"], str) and 1 <= len(event["id"]) <= 200, "invalid event id")
    _require(isinstance(event["source"], str) and bool(event["source"].strip()), "invalid event source")
    _require(isinstance(event["type"], str) and bool(EVENT_TYPE.fullmatch(event["type"])), "invalid mobile event type")
    _uuid(event["tenantid"], "tenantid")
    _require(event["environment"] in ENVIRONMENTS, "unsupported event environment")
    _timestamp(event["time"], "time")
    if "deviceid" in event:
        _uuid(event["deviceid"], "deviceid")
    if "installationid" in event:
        _uuid(event["installationid"], "installationid")
    if "platform" in event:
        _require(event["platform"] in PLATFORMS, "unsupported mobile platform")

    data = event["data"]
    _require(isinstance(data, dict), "data must be an object")
    for key in ("eventcategory", "actor", "context", "classification", "payload", "provenance", "authorization"):
        _require(key in data, f"data missing {key}")
    _require(data["eventcategory"] in EVENT_CATEGORIES, "unsupported event category")
    _require(data["classification"] in CLASSIFICATIONS, "unsupported data classification")
    _require(isinstance(data["payload"], dict), "payload must be an object")

    actor = data["actor"]
    _require(isinstance(actor, dict), "actor must be an object")
    _require(actor.get("kind") in {"HUMAN", "SERVICE", "DEVICE", "SYSTEM", "MODEL"}, "invalid actor kind")
    _require(isinstance(actor.get("ref"), str) and bool(actor["ref"]), "actor ref is required")
    _require(isinstance(actor.get("authenticated"), bool), "actor authenticated flag is required")

    context = data["context"]
    _require(isinstance(context, dict), "context must be an object")
    _uuid(context.get("deviceid"), "data.context.deviceid")
    if "deviceid" in event:
        _require(context["deviceid"] == event["deviceid"], "top-level and context device IDs differ")
    _require(context.get("applicationstate") in {"FOREGROUND", "BACKGROUND", "SUSPENDED", "STOPPED", "UNKNOWN"},
             "invalid application state")
    _require(context.get("connectivitymode") in {"ONLINE", "DEGRADED", "OFFLINE", "LOW_POWER", "DORMANT", "UNKNOWN"},
             "invalid connectivity mode")
    _require(context.get("powerstate") in {"NORMAL", "LOW_POWER", "CRITICAL", "CHARGING", "NO_POWER", "UNKNOWN"},
             "invalid power state")
    if "boot_session_id" in context:
        _uuid(context["boot_session_id"], "boot_session_id")
    if "monotonic_time_ns" in context:
        _require(isinstance(context["monotonic_time_ns"], int) and context["monotonic_time_ns"] >= 0,
                 "monotonic_time_ns must be a non-negative integer")

    provenance = data["provenance"]
    _require(isinstance(provenance, dict), "provenance must be an object")
    _require(provenance.get("capture_method") in {
        "NATIVE_API", "USER_ACTION", "OS_CALLBACK", "AUTHORIZED_MDM", "SIMULATOR", "TEST_FIXTURE"
    }, "invalid provenance capture method")
    _require(provenance.get("integrity_status") in {
        "UNVERIFIED", "HASHED", "SIGNED", "VERIFIED", "REJECTED"
    }, "invalid provenance integrity status")
    _timestamp(provenance.get("source_timestamp"), "provenance.source_timestamp")

    authorization = data["authorization"]
    _require(isinstance(authorization, dict), "authorization must be an object")
    _require(isinstance(authorization.get("scope"), str) and bool(authorization["scope"]), "authorization scope is required")
    _require(isinstance(authorization.get("purpose"), str) and bool(authorization["purpose"]), "authorization purpose is required")
    _require(authorization.get("execution_authorized") is False,
             "events are evidence, not execution grants; execution_authorized must be false")
    if authorization.get("expires_at") is not None:
        _timestamp(authorization["expires_at"], "authorization.expires_at")
    if "observedat" in event:
        _timestamp(event["observedat"], "observedat")
    if "ingestedat" in event:
        _timestamp(event["ingestedat"], "ingestedat")


def validate_mobile_twin(twin: dict[str, Any]) -> None:
    """Validate identity, state separation and freshness invariants for a mobile twin."""
    _require(isinstance(twin, dict), "twin must be an object")
    for field in ("twin_id", "tenant_id", "device_id"):
        _uuid(twin.get(field), field)
    _require(twin.get("platform") in PLATFORMS, "unsupported twin platform")
    _require(isinstance(twin.get("twin_version"), int) and twin["twin_version"] > 0, "twin_version must be positive")
    _require(twin.get("identity_status") in {"PENDING", "ENROLLED", "VERIFIED", "SUSPENDED", "REVOKED", "UNKNOWN"},
             "invalid identity status")
    _require(twin.get("lifecycle_status") in {"PROPOSED", "ACTIVE", "STALE", "QUARANTINED", "RETIRED"},
             "invalid lifecycle status")
    observed = twin.get("observed_state")
    _require(isinstance(observed, dict), "observed_state is required")
    for key in ("runtime", "power", "network", "storage", "application"):
        _require(key in observed, f"observed_state missing {key}")
    freshness = twin.get("freshness")
    _require(isinstance(freshness, dict), "freshness is required")
    _require(freshness.get("status") in {"FRESH", "AGING", "STALE", "UNKNOWN"}, "invalid freshness status")
    if freshness.get("last_observed_at") is not None:
        _timestamp(freshness["last_observed_at"], "freshness.last_observed_at")
    refs = twin.get("provenance_refs")
    _require(isinstance(refs, list), "provenance_refs must be an array")
    verified = twin.get("verified_state")
    if verified is not None:
        _require(isinstance(verified, dict), "verified_state must be an object or null")
        _require(bool(refs), "verified_state requires provenance references")
        _require(isinstance(verified.get("state"), dict),
                 "verified_state requires a state object")
        _require(isinstance(verified.get("verified_by"), str) and bool(verified["verified_by"]),
                 "verified_state requires an independent verifier reference")
        _timestamp(verified.get("verified_at"), "verified_state.verified_at")
        evidence_refs = verified.get("evidence_refs")
        _require(isinstance(evidence_refs, list) and len(evidence_refs) > 0
                 and all(isinstance(ref, str) and bool(ref) for ref in evidence_refs),
                 "verified_state requires non-empty evidence_refs")
    if twin.get("identity_status") in {"PENDING", "SUSPENDED", "REVOKED", "UNKNOWN"}:
        _require(twin.get("lifecycle_status") != "ACTIVE",
                 "unverified, suspended or revoked device identity cannot have an ACTIVE twin")


def validate_mobile_replay_job(job: dict[str, Any]) -> None:
    """Validate a replay job envelope; this function never authorizes or runs it."""
    _require(isinstance(job, dict), "replay job must be an object")
    _uuid(job.get("replay_id"), "replay_id")
    _uuid(job.get("device_id"), "device_id")
    _uuid(job.get("recording_id"), "recording_id")
    count = job.get("requested_count")
    _require(isinstance(count, int) and 1 <= count <= 10000, "requested_count must be between 1 and 10000")
    _require(job.get("mode") in {"MEDIA_XN", "FILE_XN", "APP_XN", "TEST_XN", "SYNC_XN", "SIMULATION_XN"},
             "unsupported replay mode")
    _require(job.get("environment") in {"SIMULATION", "SANDBOX", "STAGING", "PRODUCTION"},
             "unsupported replay environment")
    auth = job.get("authorization")
    _require(isinstance(auth, dict), "authorization object is required")
    authorized = auth.get("execution_authorized")
    _require(isinstance(authorized, bool), "execution_authorized must be boolean")
    if not authorized:
        _require(job.get("status", "PROPOSED") in {"PROPOSED", "VALIDATED", "QUEUED"},
                 "unauthorized replay cannot claim an executing or completed state")
    else:
        _require(isinstance(auth.get("authorization_ref"), str) and bool(auth["authorization_ref"]),
                 "authorized replay requires an authorization reference")
        _require(isinstance(auth.get("approved_by"), str) and auth["approved_by"] != job.get("requested_by"),
                 "authorized replay requires a distinct approver")
        _timestamp(auth.get("expires_at"), "authorization.expires_at")
    if job["environment"] == "PRODUCTION":
        _require(authorized is True, "production replay requires an explicit authorization record")
