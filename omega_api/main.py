"""QQQ Omega bounded API prototype; analysis never authorizes execution."""
from datetime import datetime, timedelta, timezone
from hashlib import pbkdf2_hmac
import base64
import hmac
import os
import uuid

import jwt
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel, ConfigDict, Field

SECRET = os.environ.get("QQQ_JWT_SECRET", "")
if not SECRET and os.environ.get("QQQ_ENV", "development") != "development":
    raise RuntimeError("QQQ_JWT_SECRET must be configured outside development")
if not SECRET:
    SECRET = "development-only-change-me-not-for-production"
ALGORITHM = "HS256"
oauth2 = OAuth2PasswordBearer(tokenUrl="/token")
app = FastAPI(title="QQQ Omega Core", version="1.1.0", description="Governed advisory prototype; execution disabled.")

# Demo identities only. Replace with a trusted identity provider before deployment.
DEMO_USERS = {
    "analyst": {"password": "change-me-analyst", "roles": ["analyst"]},
    "reviewer": {"password": "change-me-reviewer", "roles": ["reviewer"]},
    "admin": {"password": "change-me-admin", "roles": ["admin", "analyst", "reviewer"]},
}

class ObjectiveIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=240)
    owner: str = Field(min_length=1, max_length=160)
    status: str = "PROPOSED"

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
    evidence_type: str
    confidence: float = Field(ge=0, le=100)
    observed_at: datetime
    content_hash: str | None = Field(default=None, pattern=r"^[a-fA-F0-9]{64}$")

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
    evidence_type: str
    confidence: float = Field(ge=0, le=100)
    observed_at: datetime
    content_hash: str | None = Field(default=None, pattern=r"^[a-fA-F0-9]{64}$")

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

def issue_token(username: str, roles: list[str]) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode({"sub": username, "roles": roles, "iat": now, "exp": now + timedelta(minutes=20)}, SECRET, algorithm=ALGORITHM)

def current_principal(token: str = Depends(oauth2)) -> dict:
    try:
        payload = jwt.decode(token, SECRET, algorithms=[ALGORITHM], options={"require": ["sub", "exp", "iat"]})
        return {"sub": payload["sub"], "roles": payload.get("roles", []), "tenant_id": payload.get("tenant_id")}
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired bearer token", headers={"WWW-Authenticate": "Bearer"})

def require_roles(*roles: str):
    def guard(principal: dict = Depends(current_principal)):
        if not set(roles).intersection(principal["roles"]):
            raise HTTPException(status_code=403, detail="Insufficient role")
        return principal
    return guard

@app.post("/token")
def token(form_data: OAuth2PasswordRequestForm = Depends()):
    username, password = form_data.username, form_data.password
    user = DEMO_USERS.get(username)
    if not user or not hmac.compare_digest(user["password"], password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {"access_token": issue_token(username, user["roles"]), "token_type": "bearer", "expires_in": 1200}

@app.get("/health")
def health():
    return {"system": "QQQ Omega", "status": "prototype", "execution_enabled": False}

@app.post("/objectives", status_code=201)
def create_objective(data: ObjectiveIn, principal: dict = Depends(require_roles("analyst", "admin"))):
    return {"objective_id": str(uuid.uuid4()), **data.model_dump(), "owner_principal": principal["sub"], "created_at": datetime.now(timezone.utc).isoformat()}

@app.post("/systems/analyze")
def systems_analyze(payload: dict, principal: dict = Depends(current_principal)):
    return {"system_health": None, "critical_dependencies": [], "bottlenecks": [], "leverage_points": [], "advisory_only": True, "evidence_ids_received": len(payload.get("evidence_ids", []))}

@app.post("/contradictions/detect")
def contradictions(payload: dict, principal: dict = Depends(current_principal)):
    return {"severity": "UNKNOWN", "contradictions": [], "advisory_only": True}

@app.post("/value/evaluate")
def value(payload: dict, principal: dict = Depends(current_principal)):
    return {"value_score": None, "confidence": 0, "advisory_only": True}

@app.post("/foresight/scenarios")
def scenarios(payload: dict, principal: dict = Depends(current_principal)):
    return {"possible": [], "probable": [], "preferred": [], "advisory_only": True}

@app.post("/civilization/evaluate")
def civilization(payload: dict, principal: dict = Depends(current_principal)):
    return {"resilience": None, "knowledge": None, "advisory_only": True}

@app.post("/wisdom/evaluate")
def wisdom(data: WisdomIn, principal: dict = Depends(current_principal)):
    # Weighted score is advisory only. Critical hazards and hard safety thresholds are separate gates.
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
    return {"score": round(weighted, 2), "safety_gate": gate, "recommendation": recommendation, "execution_authorized": False}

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
def propose_decision(data: dict, principal: dict = Depends(require_roles("analyst", "reviewer", "admin"))):
    return {"decision_id": str(uuid.uuid4()), "status": "HOLD", "execution_authorized": False, "rationale": data.get("rationale", "")}
