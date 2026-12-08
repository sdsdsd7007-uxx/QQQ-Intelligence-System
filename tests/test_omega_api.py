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
    response = client.get("/systems/analyze", headers={"Authorization":"Bearer invalid"})
    assert response.status_code == 401
