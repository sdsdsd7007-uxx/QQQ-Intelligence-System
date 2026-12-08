import json
from pathlib import Path

import yaml
from openapi_spec_validator import validate_spec

ROOT = Path(__file__).resolve().parents[1]


def read_json(path: str):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def test_canonical_capability_registry_covers_1_to_40_without_inventing_reserved_engines():
    registry = read_json("catalogues/qqq-omega-x-capability-registry.json")
    engines = registry["engine_registry"]
    assert {item["engine_id"] for item in engines} == {f"AUTO-{i}" for i in range(1, 41)}
    reserved = {item["engine_id"] for item in engines if item["status"] == "RESERVED_NOT_DEFINED"}
    assert reserved == {"AUTO-21", "AUTO-22", "AUTO-23", "AUTO-24", "AUTO-25", "AUTO-40"}
    assert all(item["execution_authority"] is False for item in engines)
    assert all(item["default_state"] == "SLEEP" for item in engines)
    assert all(item["activation"] == "EVENT_DRIVEN" for item in engines)
    assert all(item["shared_rec"] is True for item in engines if item["status"] != "RESERVED_NOT_DEFINED")
    assert all(item["shared_rec"] is False for item in engines if item["status"] == "RESERVED_NOT_DEFINED")


def test_omega_fabrics_are_shared_capabilities_not_duplicate_platforms():
    registry = read_json("catalogues/qqq-omega-x-capability-registry.json")
    fabric_ids = {item["id"] for item in registry["omega_fabrics"]}
    assert fabric_ids == {
        "OMEGA-DELTA", "OMEGA-SIGMA", "OMEGA-OMEGA", "OMEGA-LAMBDA",
        "OMEGA-PSI", "OMEGA-PHI", "OMEGA-XI", "OMEGA-INFINITY"
    }
    assert len({item["capability_id"] for item in registry["shared_capabilities"]}) == len(registry["shared_capabilities"])
    assert registry["governance"]["self_approval"] is False
    assert registry["governance"]["production_release"] == "HOLD"


def test_twenty_intelligence_levels_are_capabilities_and_execute_is_pre_gated():
    registry = read_json("catalogues/qqq-omega-x-capability-registry.json")
    levels = registry["intelligence_levels"]
    assert [item["level"] for item in levels] == [f"L{i}" for i in range(1, 21)]
    execute = next(item for item in levels if item["level"] == "L6")
    assert execute["execution_stage"] is True
    assert "only after pre-execution assurance" in execute["group"]
    assert len(registry["pre_execution_assurance_gate"]) >= 8


def test_hierarchy_and_constitution_are_canonical():
    registry = read_json("catalogues/qqq-omega-x-capability-registry.json")
    assert registry["hierarchy"] == [
        "PLANET", "FEDERATION", "REGION", "COUNTRY", "JURISDICTION", "TENANT",
        "PORTFOLIO", "PROJECT", "DOMAIN", "WORKSTREAM", "SUBPROJECT", "COMPONENT", "WORK_ITEM"
    ]
    rules = set(registry["constitutional_principles"])
    assert {
        "NO_NODE_TRUSTS_ITSELF", "NO_ENGINE_GOVERNS_ITSELF", "NO_COUNTRY_AUTHORIZES_ITSELF",
        "NO_MODEL_VERIFIES_ITSELF", "NO_INTELLIGENCE_APPROVES_ITS_OWN_AUTHORITY",
        "EVIDENCE_BEFORE_CONFIDENCE", "AUTHORITY_BEFORE_EXECUTION"
    }.issubset(rules)


def test_omega_x_openapi_31_is_valid_and_declares_federated_fabrics():
    spec = yaml.safe_load((ROOT / "openapi/qqq-omega-x.openapi.yaml").read_text(encoding="utf-8"))
    validate_spec(spec)
    assert spec["openapi"] == "3.1.0"
    paths = spec["paths"]
    for path in [
        "/v1/identity/context", "/v1/federations/{federation_id}/memberships",
        "/v1/countries/{country_code}/memberships", "/v1/tenants/{tenant_id}/memberships",
        "/v1/hierarchy/nodes", "/v1/capabilities", "/v1/evidence/links",
        "/v1/intelligence/assessments", "/v1/trust/assessments",
        "/v1/reality/assessments", "/v1/memory/entries",
        "/v1/governance/reviews", "/v1/decisions/{decision_id}/assurance", "/v1/events"
    ]:
        assert path in paths
    assert "bearerAuth" in spec["components"]["securitySchemes"]
    assurance = spec["paths"]["/v1/decisions/{decision_id}/assurance"]["post"]
    assert "execution_grant_issued" in spec["components"]["schemas"]["DecisionAssuranceResult"]["required"]


def test_omega_x_migration_has_federated_identity_hierarchy_and_fabric_tables():
    sql = (ROOT / "db/migrations/0003_qqq_omega_x_federated_fabrics.sql").read_text(encoding="utf-8")
    required_tables = [
        "federations", "regions", "countries", "jurisdictions", "principals",
        "external_identity_links", "federation_memberships", "country_memberships",
        "tenant_memberships", "role_registry", "permission_registry", "role_permissions",
        "hierarchy_nodes", "authorization_grants", "approval_grants", "capability_registry",
        "capability_dependencies", "capability_consumers", "object_evidence_links",
        "universal_knowledge_graph_edges", "trust_assessments", "reality_assessments",
        "intelligence_assessments", "wisdom_assessments", "memory_entries",
        "memory_evidence_links", "governance_assessments", "cross_border_transfer_reviews",
        "intelligence_event_inbox"
    ]
    for table in required_tables:
        assert f"CREATE TABLE {table}" in sql
    assert "UNCONFIGURED" in sql
    assert "DEFAULT 'BLOCKED'" in sql
    assert "FOREIGN KEY (tenant_id, evidence_id)" in sql
    assert "FOREIGN KEY (tenant_id, memory_entry_id)" in sql
    assert "FOREIGN KEY (jurisdiction_id, country_code)" in sql


def test_omega_x_rls_and_independence_constraints_are_present():
    sql = (ROOT / "db/migrations/0003_qqq_omega_x_federated_fabrics.sql").read_text(encoding="utf-8")
    assert "ENABLE ROW LEVEL SECURITY" in sql
    assert "FORCE ROW LEVEL SECURITY" in sql
    assert "qqq_current_tenant_id()" in sql
    assert "qqq_current_principal_id()" in sql
    assert "assessor_principal_id <> subject_principal_id" in sql
    assert "verifier_principal_id <> declared_by" in sql
    assert "verified_by <> created_by" in sql
    assert "subject_principal_id <> approver_principal_id" in sql
    assert "Evidence link history is append-only" in sql
    assert "Hierarchy cycle detected" in sql


def test_cross_border_transfer_is_blocked_by_default_and_requires_separate_basis():
    sql = (ROOT / "db/migrations/0003_qqq_omega_x_federated_fabrics.sql").read_text(encoding="utf-8")
    assert "status text NOT NULL DEFAULT 'BLOCKED'" in sql
    assert "approved_by IS NOT NULL AND legal_basis_ref IS NOT NULL AND valid_to IS NOT NULL" in sql


def test_roadmap_has_ordered_phase_gates_and_no_release_claim():
    roadmap = (ROOT / "docs/qqq-omega-x-roadmap.md").read_text(encoding="utf-8")
    for phase in range(0, 11):
        assert f"Phase {phase}" in roadmap
    assert "Production remains HOLD" in roadmap
    assert "AUTO-21..25 and AUTO-40" in roadmap


def test_execution_architecture_preserves_separation_of_authority_and_wisdom():
    doc = (ROOT / "docs/qqq-omega-x-execution-architecture.md").read_text(encoding="utf-8")
    for phrase in [
        "OMEGA-Δ", "OMEGA-Σ", "OMEGA-Ω", "OMEGA-Λ", "OMEGA-Ψ",
        "OMEGA-Φ", "OMEGA-Ξ", "OMEGA-∞", "Pre-Execution Assurance Gate",
        "Parent-level membership does not automatically grant access",
        "Five engines using one source and one model are one correlated evidence cluster",
        "No Intelligence Approves Its Own Authority"
    ]:
        assert phrase in doc


def test_algorithm_definitions_are_deduplicated_and_have_explicit_consumers():
    registry = read_json("catalogues/qqq-omega-x-capability-registry.json")
    definitions = registry["algorithm_definitions"]
    ids = [item["capability_id"] for item in definitions]
    assert len(ids) == len(set(ids))
    assert len(registry["algorithm_capabilities"]) == 34
    assert all(item["execution_authority"] is False for item in definitions)
    assert all(item["lifecycle_state"] == "PROPOSED" for item in definitions)
    assert all(item["consumers"] for item in definitions)
    reserved_ids = {"AUTO-21", "AUTO-22", "AUTO-23", "AUTO-24", "AUTO-25", "AUTO-40"}
    assert not reserved_ids.intersection({x["consumer_engine_id"] for x in registry["algorithm_capabilities"]})


def test_kpi_registry_defines_formulas_without_premature_targets():
    registry = read_json("catalogues/qqq-omega-x-kpi-registry.json")
    ids = [item["kpi_id"] for item in registry["kpis"]]
    assert len(ids) >= 12
    assert len(ids) == len(set(ids))
    assert all("formula" in item and "data_sources" in item for item in registry["kpis"])
    assert registry["status"] == "DEFINITIONS_ONLY_BASELINE_REQUIRED"
    assert "Missing data is UNKNOWN, not zero." in registry["policy"]


def test_technical_spec_contains_live_database_and_signed_context_caveats():
    spec = (ROOT / "docs/qqq-omega-x-technical-spec.md").read_text(encoding="utf-8")
    assert "Custom GUC values are not cryptographic assertions" in spec
    assert "live PostgreSQL tests" in spec
    assert "does not prove a live identity provider" in spec


def test_database_requires_independent_review_for_verified_and_approved_states():
    sql = (ROOT / "db/migrations/0003_qqq_omega_x_federated_fabrics.sql").read_text(encoding="utf-8")
    assert "verified_by IS NOT NULL AND verified_by <> principal_id" in sql
    assert "verifier_principal_id IS NOT NULL AND verified_at IS NOT NULL" in sql
    assert "reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND reviewed_by <> owner_principal_id" in sql
    assert "lifecycle_state NOT IN ('APPROVED','AVAILABLE') OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)" in sql
    assert "status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','USED','REVOKED','EXPIRED'))" in sql


def test_active_membership_and_capability_promotion_require_independent_approval():
    sql = (ROOT / "db/migrations/0003_qqq_omega_x_federated_fabrics.sql").read_text(encoding="utf-8")
    assert sql.count("membership_status <> 'ACTIVE' OR approved_by IS NOT NULL") >= 3
    assert "lifecycle_state NOT IN ('REGISTERED','VALIDATED','APPROVED','AVAILABLE','DEPRECATED') OR registered_by IS NOT NULL" in sql
    assert "lifecycle_state NOT IN ('APPROVED','AVAILABLE') OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)" in sql
    assert "grant_status <> 'ACTIVE' OR approved_by IS NOT NULL" in sql
