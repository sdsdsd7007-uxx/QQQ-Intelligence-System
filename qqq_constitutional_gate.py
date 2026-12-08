#!/usr/bin/env python3
"""QQQ constitutional contract gate.

Standard-library only. Read-only: validates the milestone registry and
multimodal contract; it does not execute actions, access networks, mutate files,
change policy, or authorize production.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

REQUIRED_MILESTONE_FIELDS = {
    "milestone_id", "name", "objective", "owner_role",
    "reviewer_role", "acceptance_criteria", "evidence_requirements",
}
REQUIRED_REVIEW_DIMENSIONS = {
    "architecture_and_contracts",
    "security_privacy_and_identity",
    "evidence_and_assurance",
    "resource_and_connectivity_sustainability",
    "operations_recovery_and_human_control",
}
ALLOWED_MILESTONE_STATES = {
    "NOT_STARTED", "IN_PROGRESS", "READY_FOR_REVIEW", "ACCEPTED", "BLOCKED"
}
LIFECYCLE_STATES = {
    "design_status": {"NOT_DESIGNED", "DESIGNED"},
    "implementation_status": {"NOT_IMPLEMENTED", "PROTOTYPE", "IMPLEMENTED"},
    "test_status": {"NOT_RUN", "PASS", "FAIL", "INCONCLUSIVE"},
    "verification_status": {"NOT_VERIFIED", "VERIFIED"},
    "acceptance_status": {"NOT_REQUESTED", "PENDING", "ACCEPTED", "REJECTED"},
    "release_status": {"HOLD", "APPROVED", "RELEASED"},
    "operational_status": {"NOT_RUNNING", "PILOT", "LIMITED", "PRODUCTION", "RETIRED"},
}


class GateError(Exception):
    """Raised when a constitutional invariant is not satisfied."""


def load_json(path: Path) -> dict[str, Any]:
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise GateError(f"Required file not found: {path}") from exc
    except json.JSONDecodeError as exc:
        raise GateError(f"Invalid JSON in {path}: {exc}") from exc
    if not isinstance(value, dict):
        raise GateError(f"Top-level JSON value must be an object: {path}")
    return value


def require(condition: bool, message: str) -> None:
    if not condition:
        raise GateError(message)


def validate_registry(registry: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    require(registry.get("registry_id") == "QQQ-HPIT-MULTIMODAL-MILESTONE-REGISTRY",
            "Unexpected milestone registry identifier.")
    require(registry.get("status") == "DESIGN_ONLY_NOT_IMPLEMENTED",
            "Registry must remain design-only until implementation evidence exists.")
    baseline = registry.get("baseline", {})
    require(baseline.get("production_release") == "HOLD",
            "Production release must remain HOLD.")
    require(baseline.get("execution_authorized") is False,
            "Execution authorization must remain false.")
    require(baseline.get("background_jobs_enabled") is False,
            "Background jobs must remain disabled by default.")
    require(baseline.get("self_approval") is False and baseline.get("auto_merge") is False,
            "Self-approval and auto-merge must remain disabled.")

    fields = set(registry.get("required_milestone_fields", []))
    require(fields == REQUIRED_MILESTONE_FIELDS,
            "Milestone registry must declare exactly the seven required milestone fields.")
    dimensions = set(registry.get("review_dimensions", []))
    require(dimensions == REQUIRED_REVIEW_DIMENSIONS,
            "The five required review dimensions are missing or altered.")

    milestones = registry.get("milestones")
    require(isinstance(milestones, list) and milestones,
            "At least one milestone is required.")
    seen: set[str] = set()
    for index, milestone in enumerate(milestones):
        require(isinstance(milestone, dict), f"Milestone {index} must be an object.")
        missing = REQUIRED_MILESTONE_FIELDS - set(milestone)
        require(not missing, f"Milestone {index} missing fields: {sorted(missing)}")
        milestone_id = milestone["milestone_id"]
        require(isinstance(milestone_id, str) and milestone_id not in seen,
                f"Milestone identifier is invalid or duplicated: {milestone_id!r}")
        seen.add(milestone_id)
        require(milestone.get("status") in ALLOWED_MILESTONE_STATES,
                f"Invalid status for milestone {milestone_id}.")
        require(bool(milestone.get("acceptance_criteria")),
                f"Milestone {milestone_id} has no acceptance criteria.")
        require(bool(milestone.get("evidence_requirements")),
                f"Milestone {milestone_id} has no evidence requirements.")

    milestone_ids = {f"M{i}" for i in range(1, 16)}
    require(seen == milestone_ids, "Registry must contain exactly M1 through M15.")
    require(set(registry.get("milestone_lifecycle_model", {})) == set(LIFECYCLE_STATES),
            "Independent milestone lifecycle dimensions are incomplete.")
    for milestone in milestones:
        lifecycle = milestone.get("lifecycle", {})
        require(set(lifecycle) == set(LIFECYCLE_STATES),
                f"Milestone {milestone['milestone_id']} lifecycle dimensions are incomplete.")
        for field, allowed in LIFECYCLE_STATES.items():
            require(lifecycle.get(field) in allowed,
                    f"Invalid {field} for {milestone['milestone_id']}.")
        require(lifecycle.get("release_status") == "HOLD",
                f"Milestone {milestone['milestone_id']} must remain on release HOLD.")
        require(lifecycle.get("operational_status") != "PRODUCTION",
                f"Milestone {milestone['milestone_id']} cannot claim production operation.")

    automation = registry.get("automated_review_and_development", {})
    require(automation.get("patch_authority") == "PROPOSAL_ONLY_ON_NON_MAIN_BRANCH",
            "Automated patch authority must be proposal-only on non-main branches.")
    require(automation.get("auto_commit") is False
            and automation.get("auto_merge") is False
            and automation.get("self_approval") is False
            and automation.get("policy_self_modification") is False
            and automation.get("production_authorization") is False,
            "Unsafe automated development authority detected.")
    return errors


def validate_contract(contract: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    require(contract.get("contract_id") == "QQQ-CORE-MULTIMODAL-SMART-CONNECTIVITY",
            "Unexpected multimodal contract identifier.")
    require(contract.get("status") == "DESIGN_ONLY_NOT_IMPLEMENTED",
            "Contract must remain design-only.")
    state = contract.get("constitutional_state", {})
    require(state.get("production_release") == "HOLD",
            "Production release must remain HOLD.")
    for key in ("execution_authorized", "background_jobs_enabled", "self_approval",
                "auto_merge", "auto_deploy"):
        require(state.get(key) is False, f"{key} must remain false.")
    require(state.get("kernel_dependency") == "NONE",
            "Kernel dependency must be NONE.")
    require(state.get("additional_driver_dependency") == "NONE",
            "Additional driver dependency must be NONE.")
    require(state.get("external_spend_usd") == 0,
            "External spend budget must remain zero in this design baseline.")

    envelope = contract.get("multimodal_envelope", {})
    required_fields = set(envelope.get("required_fields", []))
    require({"event_id", "correlation_id", "occurred_at", "source", "media",
             "priority", "data_classification", "provenance",
             "authorization_context"} <= required_fields,
            "Multimodal envelope is missing required provenance or authorization fields.")
    require("TEXT" in envelope.get("media_types", []),
            "TEXT media type must be supported.")

    connectivity = contract.get("smart_connectivity", {})
    modes = connectivity.get("modes", {})
    require({"ONLINE", "DEGRADED", "OFFLINE", "LOW_POWER", "DORMANT"} <= set(modes),
            "Connectivity modes are incomplete.")
    require(bool(connectivity.get("egress_gate")),
            "Cloud egress gate must be explicit.")
    require("idempotency" in connectivity.get("retry_policy", "").lower(),
            "Retry policy must mention idempotency.")

    learning = contract.get("evidence_backed_learning", {})
    require(learning.get("rule") == "NO_EVIDENCE_NO_UPDATE",
            "Evidence-backed learning invariant is missing.")
    immutable = set(learning.get("immutable_without_governance_change", []))
    require({"permissions", "authorization_scope", "risk_overrides",
             "safety_thresholds", "production_release_policy"} <= immutable,
            "Learning must not mutate governance authority or safety controls.")

    bridge = contract.get("strategic_bridge", {})
    require(bridge.get("source_namespace") == "S03"
            and bridge.get("destination_namespace") == "S04",
            "S03-to-S04 bridge identifiers are invalid.")
    require(bridge.get("semantic_definition") == "OWNER_CONFIRMATION_REQUIRED",
            "S03/S04 semantics must remain owner-confirmed.")
    require(bridge.get("status") == "DESIGN_ONLY",
            "S03/S04 bridge must remain design-only.")

    automation = contract.get("automated_assurance_and_improvement", {})
    require(automation.get("automatic_patch_mode") == "PROPOSAL_ONLY",
            "Automatic patches must remain proposal-only.")
    forbidden = set(automation.get("forbidden_automation", []))
    require({"self_approval", "direct_main_write", "auto_merge", "auto_deploy",
             "policy_self_modification"} <= forbidden,
            "Forbidden automation safeguards are incomplete.")

    acceptance = contract.get("acceptance_boundary", {})
    require(acceptance.get("production_authorized") is False
            and acceptance.get("release_decision") == "HOLD",
            "Production acceptance boundary must remain HOLD.")
    return errors


def validate_supporting_artifacts(root: Path) -> None:
    language = load_json(root / "schemas" / "s03-signal-language.schema.json")
    resource = load_json(root / "policies" / "qqq-distributed-resource-wisdom.json")
    auto = load_json(root / "catalogues" / "qqq-auto-1-to-15.json")
    require(language.get("$id") == "urn:qqq:s03-signal-language:1.0.0",
            "S03 signal language schema identifier is invalid.")
    require(resource.get("principle") == "ZERO_CENTRALIZED_ADDITIONAL_CONSUMPTION",
            "Distributed resource wisdom principle is missing.")
    require("authenticated" in resource.get("all_to_all_semantics", "").lower(),
            "All-to-all routing must be authenticated and policy-mediated.")
    responsibilities = auto.get("responsibilities", [])
    require(len(responsibilities) == 15
            and {item.get("id") for item in responsibilities} == {f"AUTO-{i}" for i in range(1, 16)},
            "AUTO catalogue must contain exactly AUTO-1 through AUTO-15.")
    for path in (root / "src" / "s03_s04_bridge.py", root / "db" / "s03_s04_bridge_v1.sql",
                 root / "tests" / "test_s03_s04_bridge.py"):
        require(path.is_file(), f"Required S03-S04 bridge artifact missing: {path}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--registry", default="HPIT_MILESTONE_REGISTRY.json")
    parser.add_argument("--contract", default="QQQ_CORE_MULTIMODAL_CONTRACT.json")
    args = parser.parse_args()

    try:
        registry = load_json(Path(args.registry))
        contract = load_json(Path(args.contract))
        validate_registry(registry)
        validate_contract(contract)
        validate_supporting_artifacts(Path.cwd())
    except GateError as exc:
        print(json.dumps({"gate": "FAIL", "reason": str(exc)}, indent=2))
        return 1

    result = {
        "gate": "PASS",
        "scope": "STATIC_CONSTITUTIONAL_CONTRACT_VALIDATION_ONLY",
        "registry": args.registry,
        "contract": args.contract,
        "production_release": "HOLD",
        "execution_authorized": False,
        "integration_acceptance": "NOT_RUN",
        "independent_review": "NOT_VERIFIED",
        "staging_acceptance": "NOT_RUN",
        "rollback_readiness": "NOT_VERIFIED",
        "production_authorized": False,
    }
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
