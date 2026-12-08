import os
os.environ.setdefault("QQQ_ENV", "development")

from fastapi.testclient import TestClient
from omega_api.main import app, issue_token

client = TestClient(app)

def auth(username="analyst", roles=None):
    return {"Authorization": f"Bearer {issue_token(username, roles or [username])}"}

def test_health_is_non_operational():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["execution_enabled"] is False

def test_objective_requires_authentication():
    assert client.post("/objectives", json={"name":"Mission","owner":"Team"}).status_code == 401

def test_objective_requires_role():
    response = client.post("/objectives", json={"name":"Mission","owner":"Team"}, headers=auth("viewer", ["viewer"]))
    assert response.status_code == 403

def test_analyst_can_create_proposal():
    response = client.post("/objectives", json={"name":"Mission","owner":"Team"}, headers=auth())
    assert response.status_code == 201
    assert response.json()["status"] == "PROPOSED"

def test_reviewer_role_required_for_governance():
    response = client.post("/governance/review", json={"risk_score":10,"evidence_score":90}, headers=auth())
    assert response.status_code == 403

def test_critical_hazard_is_non_compensable():
    response = client.post("/governance/review", json={"risk_score":1,"evidence_score":100,"critical_hazard":True}, headers=auth("reviewer", ["reviewer"]))
    assert response.status_code == 200
    assert response.json()["outcome"] == "REJECT"
    assert response.json()["execution_authorized"] is False

def test_high_risk_escalates():
    response = client.post("/governance/review", json={"risk_score":85,"evidence_score":95}, headers=auth("reviewer", ["reviewer"]))
    assert response.json()["outcome"] == "ESCALATE"

def test_wisdom_never_authorizes_execution_and_holds_low_safety():
    payload = {"evidence":95,"confidence":95,"value":100,"safety":20,"governance":95,"risk":1,"bias":0}
    response = client.post("/wisdom/evaluate", json=payload, headers=auth())
    assert response.status_code == 200
    assert response.json()["safety_gate"] == "HOLD"
    assert response.json()["execution_authorized"] is False

def test_expired_or_invalid_token_rejected():
    response = client.post("/systems/analyze", json={"subject":"test","evidence_ids":[]}, headers={"Authorization":"Bearer invalid"})
    assert response.status_code == 401

def test_openapi_contract_is_valid_yaml_and_declares_auth():
    import yaml
    from pathlib import Path
    from openapi_spec_validator import validate_spec
    spec = yaml.safe_load(Path("openapi/qqq-omega.openapi.yaml").read_text(encoding="utf-8"))
    validate_spec(spec)
    assert spec["openapi"] == "3.1.0"
    assert "/token" in spec["paths"]
    assert "bearerAuth" in spec["components"]["securitySchemes"]
    assert "/wisdom/evaluate" in spec["paths"]
    assert spec["paths"]["/governance/review"]["post"]["x-required-roles"] == ["reviewer", "admin"]

def test_database_contract_has_tenant_rls_and_non_execution_constraint():
    from pathlib import Path
    sql = Path("db/migrations/0001_qqq_omega_core.sql").read_text(encoding="utf-8")
    assert "ENABLE ROW LEVEL SECURITY" in sql
    assert "CHECK (execution_authorized = false)" in sql
    assert "FOREIGN KEY (tenant_id, objective_id)" in sql

def test_demo_token_endpoint_uses_oauth2_form():
    response = client.post("/token", data={"username":"analyst","password":"change-me-analyst"})
    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"
    assert response.json()["expires_in"] == 1200

def test_kpi_and_evidence_are_linked_to_tenant_objective():
    headers = auth()
    objective = client.post("/objectives", json={"name":"KPI objective","owner":"Team"}, headers=headers)
    assert objective.status_code == 201
    objective_id = objective.json()["objective_id"]
    kpi = client.post("/kpis", json={"objective_id":objective_id,"name":"Trust","formula":"verified/total","target":95,"unit":"percent"}, headers=headers)
    assert kpi.status_code == 201
    assert kpi.json()["objective_id"] == objective_id
    evidence = client.post("/evidence", json={"objective_id":objective_id,"source":"signed report","evidence_type":"FACT","confidence":99,"observed_at":"2026-12-08T07:00:00Z"}, headers=headers)
    assert evidence.status_code == 201
    assert evidence.json()["evidence_type"] == "FACT"

def test_kpi_cannot_reference_unknown_objective():
    import uuid
    response = client.post("/kpis", json={"objective_id":str(uuid.uuid4()),"name":"KPI","formula":"x/y","target":1,"unit":"count"}, headers=auth())
    assert response.status_code == 404

def test_fastapi_implements_core_resource_paths():
    routes = {(route.path, method) for route in app.routes for method in getattr(route, "methods", set())}
    assert ("/objectives", "GET") in routes
    assert ("/objectives", "POST") in routes
    assert ("/kpis", "GET") in routes
    assert ("/kpis", "POST") in routes
    assert ("/evidence", "POST") in routes
    assert ("/wisdom/evaluate", "POST") in routes
    assert ("/governance/review", "POST") in routes

def test_readme_indexes_prototype_and_marks_nonproduction_boundary():
    from pathlib import Path
    readme = Path("README.md").read_text(encoding="utf-8")
    assert "openapi/qqq-omega.openapi.yaml" in readme
    assert "omega_api/main.py" in readme
    assert "Production HOLD" in readme

def test_alembic_migration_is_registered():
    from pathlib import Path
    migration = Path("alembic/versions/0001_qqq_omega_core.py").read_text(encoding="utf-8")
    assert 'revision = "0001_qqq_omega_core"' in migration
    assert 'def upgrade()' in migration
