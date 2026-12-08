"""QQQ Omega bounded API prototype; advisory outputs never authorize execution."""
from datetime import datetime, timedelta, timezone
import hmac
import os
import uuid
from typing import Literal

import jwt
from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel, ConfigDict, Field

SECRET = os.environ.get("QQQ_JWT_SECRET", "")
if not SECRET and os.environ.get("QQQ_ENV", "development") != "development":
    raise RuntimeError("QQQ_JWT_SECRET must be configured outside development")
if not SECRET:
    SECRET = "development-only-change-me-not-for-production"
ALGORITHM = "HS256"
oauth2 = OAuth2PasswordBearer(tokenUrl="/token")
app = FastAPI(title="QQQ Omega Core", version="1.1.0",
              description="Governed advisory prototype; execution disabled.")

# DEMO ONLY: replace with OIDC/OAuth2 identity provider and managed secrets.
DEMO_USERS = {
    "analyst": {"password": "change-me-analyst", "roles": ["analyst"]},
    "reviewer": {"password": "change-me-reviewer", "roles": ["reviewer"]},
    "admin": {"password": "change-me-admin", "roles": ["admin", "analyst", "reviewer"]},
}
# Ephemeral prototype storage; PostgreSQL migration is supplied separately.
STORE = {"objectives": [], "kpis": [], "evidence": [], "decisions": []}
EVIDENCE_TYPES = {"FACT", "OBSERVATION", "INFERENCE", "HYPOTHESIS", "SCENARIO", "FORECAST"}

class ObjectiveIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=240)
    owner: str = Field(min_length=1, max_length=160)
    status: Literal["PROPOSED", "ACTIVE", "PAUSED", "CLOSED"] = "PROPOSED"

class KPIIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    objective_id: uuid.UUID
    name: str = Field(min_length=1, max_length=160)
    formula: str = Field(min_length=1, max_length=1000)
    target: float
    baseline: float | None = None
    unit: str = Field(min_length=1, max_length=40)

class EvidenceIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    objective_id: uuid.UUID | None = None
    source: str = Field(min_length=1, max_length=500)
    evidence_type: Literal["FACT", "OBSERVATION", "INFERENCE", "HYPOTHESIS", "SCENARIO", "FORECAST"]
    confidence: float = Field(ge=0, le=100)
    observed_at: datetime
    content_hash: str | None = Field(default=None, pattern=r"^[a-fA-F0-9]{64}$")

class AnalysisIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    subject: str = Field(min_length=1, max_length=500)
    evidence_ids: list[uuid.UUID] = Field(max_length=500)

class WisdomIn(BaseModel):
    evidence: float = Field(ge=0, le=100)
    confidence: float = Field(ge=0, le=100)
    value: float = Field(ge=0, le=100)
    safety: float = Field(ge=0, le=100)
    governance: float = Field(ge=0, le=100)
    risk: float = Field(ge=0, le=100)
    bias: float = Field(ge=0, le=100)

class ReviewIn(BaseModel):
    risk_score: float = Field(ge=0, le=100)
    evidence_score: float = Field(ge=0, le=100)
    critical_hazard: bool = False

class DecisionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    objective_id: uuid.UUID
    rationale: str = Field(min_length=1, max_length=4000)

def issue_token(username: str, roles: list[str], tenant_id: str = "demo-tenant") -> str:
    now = datetime.now(timezone.utc)
    claims = {"sub": username, "roles": roles, "tenant_id": tenant_id,
              "iat": now, "exp": now + timedelta(minutes=20)}
    return jwt.encode(claims, SECRET, algorithm=ALGORITHM)

def current_principal(token: str = Depends(oauth2)) -> dict:
    try:
        payload = jwt.decode(token, SECRET, algorithms=[ALGORITHM],
                             options={"require": ["sub", "exp", "iat", "tenant_id"]})
        return {"sub": payload["sub"], "roles": payload.get("roles", []),
                "tenant_id": payload["tenant_id"]}
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired bearer token",
                            headers={"WWW-Authenticate": "Bearer"})

def require_roles(*roles: str):
    def guard(principal: dict = Depends(current_principal)):
        if not set(roles).intersection(principal["roles"]):
            raise HTTPException(status_code=403, detail="Insufficient role")
        return principal
    return guard

def objective_in_tenant(objective_id: str, tenant_id: str) -> bool:
    return any(row["objective_id"] == objective_id and row["tenant_id"] == tenant_id
               for row in STORE["objectives"])

@app.post("/token")
def token(form_data: OAuth2PasswordRequestForm = Depends()):
    user = DEMO_USERS.get(form_data.username)
    if not user or not hmac.compare_digest(user["password"], form_data.password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {"access_token": issue_token(form_data.username, user["roles"]),
            "token_type": "bearer", "expires_in": 1200}

@app.get("/health")
def health():
    return {"system": "QQQ Omega", "status": "prototype", "execution_enabled": False}

@app.get("/objectives")
def list_objectives(principal: dict = Depends(current_principal)):
    return [row for row in STORE["objectives"] if row["tenant_id"] == principal["tenant_id"]]

@app.post("/objectives", status_code=201)
def create_objective(data: ObjectiveIn, principal: dict = Depends(require_roles("analyst", "admin"))):
    row = {"objective_id": str(uuid.uuid4()), **data.model_dump(),
           "owner_principal": principal["sub"], "tenant_id": principal["tenant_id"],
           "created_at": datetime.now(timezone.utc).isoformat()}
    STORE["objectives"].append(row)
    return row

@app.get("/kpis")
def list_kpis(principal: dict = Depends(current_principal)):
    return [row for row in STORE["kpis"] if row["tenant_id"] == principal["tenant_id"]]

@app.post("/kpis", status_code=201)
def create_kpi(data: KPIIn, principal: dict = Depends(require_roles("analyst", "admin"))):
    objective_id = str(data.objective_id)
    if not objective_in_tenant(objective_id, principal["tenant_id"]):
        raise HTTPException(status_code=404, detail="Objective not found in tenant scope")
    row = {"kpi_id": str(uuid.uuid4()), **data.model_dump(mode="json"),
           "tenant_id": principal["tenant_id"], "created_at": datetime.now(timezone.utc).isoformat()}
    STORE["kpis"].append(row)
    return row

@app.post("/evidence", status_code=201)
def register_evidence(data: EvidenceIn, principal: dict = Depends(require_roles("analyst", "reviewer", "admin"))):
    objective_id = str(data.objective_id) if data.objective_id else None
    if objective_id and not objective_in_tenant(objective_id, principal["tenant_id"]):
        raise HTTPException(status_code=404, detail="Objective not found in tenant scope")
    row = {"evidence_id": str(uuid.uuid4()), **data.model_dump(mode="json"),
           "tenant_id": principal["tenant_id"], "recorded_at": datetime.now(timezone.utc).isoformat()}
    STORE["evidence"].append(row)
    return row

@app.post("/systems/analyze")
def systems_analyze(payload: AnalysisIn, principal: dict = Depends(current_principal)):
    return {"system_health": None, "critical_dependencies": [], "bottlenecks": [],
            "leverage_points": [], "advisory_only": True,
            "evidence_ids_received": len(payload.evidence_ids)}

@app.post("/contradictions/detect")
def contradictions(payload: AnalysisIn, principal: dict = Depends(current_principal)):
    return {"severity": "UNKNOWN", "contradictions": [], "advisory_only": True}

@app.post("/value/evaluate")
def value(payload: AnalysisIn, principal: dict = Depends(current_principal)):
    return {"value_score": None, "confidence": 0, "advisory_only": True}

@app.post("/foresight/scenarios")
def scenarios(payload: AnalysisIn, principal: dict = Depends(current_principal)):
    return {"possible": [], "probable": [], "preferred": [], "advisory_only": True}

@app.post("/civilization/evaluate")
def civilization(payload: AnalysisIn, principal: dict = Depends(current_principal)):
    return {"resilience": None, "knowledge": None, "advisory_only": True}

@app.post("/wisdom/evaluate")
def wisdom(data: WisdomIn, principal: dict = Depends(current_principal)):
    # A weighted score is advisory. Hard safety gates are non-compensable.
    weighted = (data.evidence * .20 + data.confidence * .15 + data.value * .15 +
                data.safety * .20 + data.governance * .15 + (100-data.risk) * .10 +
                (100-data.bias) * .05)
    if data.safety < 70 or data.governance < 70:
        gate, recommendation = "HOLD", "WAIT"
    elif data.risk >= 80:
        gate, recommendation = "ESCALATE", "ASK"
    elif data.evidence < 60:
        gate, recommendation = "HOLD", "ASK"
    else:
        gate, recommendation = "PASS", "CONSIDER"
    return {"score": round(weighted, 2), "safety_gate": gate,
            "recommendation": recommendation, "execution_authorized": False}

@app.post("/governance/review")
def governance_review(data: ReviewIn, principal: dict = Depends(require_roles("reviewer", "admin"))):
    reasons = []
    if data.critical_hazard:
        outcome = "REJECT"; reasons.append("Critical hazard is a non-compensable hard stop.")
    elif data.evidence_score < 60:
        outcome = "HOLD"; reasons.append("Evidence score below minimum review threshold.")
    elif data.risk_score >= 80:
        outcome = "ESCALATE"; reasons.append("Risk requires elevated human review.")
    else:
        outcome = "REVIEW_PASS"; reasons.append("Review gate passed; execution authorization remains separate.")
    return {"outcome": outcome, "execution_authorized": False, "reasons": reasons}

@app.post("/decisions", status_code=201)
def propose_decision(data: DecisionIn, principal: dict = Depends(require_roles("analyst", "reviewer", "admin"))):
    objective_id = str(data.objective_id)
    if not objective_in_tenant(objective_id, principal["tenant_id"]):
        raise HTTPException(status_code=404, detail="Objective not found in tenant scope")
    row = {"decision_id": str(uuid.uuid4()), "objective_id": objective_id,
           "rationale": data.rationale, "status": "HOLD", "execution_authorized": False}
    STORE["decisions"].append(row)
    return row


# Shared event-driven Algorithm Intelligence Mesh and REC selector.
from pathlib import Path as _Path
from qqq_omega.algorithm_mesh import dispatch_event, evaluate_rec, ENGINE_ALGORITHMS, REC_CAPABILITIES

class AlgorithmDispatchIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    event_id: str = Field(min_length=1, max_length=160)
    event_type: Literal["observation", "dependency_change", "contradiction", "value_review",
                        "forecast_request", "strategic_horizon", "governance_review", "learning_review"]
    engine_ids: list[str] = Field(min_length=1, max_length=15)
    evidence_ids: list[uuid.UUID] = Field(default_factory=list, max_length=500)

class RECIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    evidence: float = Field(ge=0, le=100)
    confidence: float = Field(ge=0, le=100)
    value: float = Field(ge=0, le=100)
    strategic_alignment: float = Field(ge=0, le=100)
    risk: float = Field(ge=0, le=100)
    contradictions: float = Field(ge=0, le=100)
    uncertainty: float = Field(ge=0, le=100)
    governance: float = Field(default=100, ge=0, le=100)
    critical_hazard: bool = False

@app.post("/algorithm-mesh/dispatch")
def algorithm_mesh_dispatch(data: AlgorithmDispatchIn, principal: dict = Depends(current_principal)):
    try:
        result = dispatch_event(data.event_id, data.event_type, data.engine_ids)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    # Evidence references are metadata only; no algorithm worker is started.
    result["tenant_id"] = principal["tenant_id"]
    result["evidence_ids"] = [str(x) for x in data.evidence_ids]
    result["catalogue_version"] = "1.0.0"
    result["selection_only"] = True
    return result

@app.post("/recommendations/evaluate")
def recommendations_evaluate(data: RECIn, principal: dict = Depends(current_principal)):
    result = evaluate_rec(**data.model_dump())
    result["tenant_id"] = principal["tenant_id"]
    result["engine_scope"] = "AUTO-1..AUTO-15"
    result["rec_capabilities"] = REC_CAPABILITIES
    return result

@app.get("/algorithm-mesh/engines")
def algorithm_mesh_engines(principal: dict = Depends(current_principal)):
    return {
        "engines": [{"engine_id": engine, "algorithms": algorithms,
                     "rec_enabled": True, "default_state": "SLEEP",
                     "execution_authority": False}
                    for engine, algorithms in ENGINE_ALGORITHMS.items()],
        "tenant_id": principal["tenant_id"],
        "activation": "EVENT_DRIVEN",
        "continuous_polling": False,
    }

@app.get("/trust-risk/indicators")
def trust_risk_indicators(principal: dict = Depends(current_principal)):
    path = _Path(__file__).resolve().parents[1] / "catalogues" / "qqq-trust-risk-indicators.json"
    import json as _json
    return _json.loads(path.read_text(encoding="utf-8"))
