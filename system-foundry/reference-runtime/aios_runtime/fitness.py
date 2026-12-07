"""Evidence-aware architecture fitness and wisdom assessment.

Scores are descriptive decision support. They never grant permission, approve
release, or override a failed/unknown critical gate.
"""
from __future__ import annotations

from enum import StrEnum
from typing import Mapping

from pydantic import BaseModel, ConfigDict, Field, model_validator


class GateState(StrEnum):
    PASS = "PASS"
    FAIL = "FAIL"
    UNKNOWN = "UNKNOWN"


class FitnessInput(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", strict=True)

    correctness: float = Field(ge=0, le=100)
    security_privacy: float = Field(ge=0, le=100)
    policy_compliance: float = Field(ge=0, le=100)
    reliability: float = Field(ge=0, le=100)
    resilience: float = Field(ge=0, le=100)
    observability: float = Field(ge=0, le=100)
    evidence_provenance: float = Field(ge=0, le=100)
    learning_validity: float = Field(ge=0, le=100)
    maintainability: float = Field(ge=0, le=100)
    cost_efficiency: float = Field(ge=0, le=100)
    measured_value: float = Field(ge=0, le=100)
    confidence: float = Field(ge=0, le=100)
    sample_size: int = Field(ge=0)
    measurement_window: str = Field(min_length=1, max_length=120)
    baseline_version: str = Field(min_length=1, max_length=80)
    evidence_refs: tuple[str, ...] = ()
    critical_gates: Mapping[str, GateState]


class FitnessAssessment(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", strict=True)

    fitness_index: float = Field(ge=0, le=100)
    dimension_scores: Mapping[str, float]
    gate_state: GateState
    disposition: str
    confidence: float
    sample_size: int
    baseline_version: str
    evidence_refs: tuple[str, ...]
    reasons: tuple[str, ...]


class FitnessEvaluator:
    """Weighted quality vector; critical failures/unknowns cannot be averaged away."""

    DEFAULT_WEIGHTS = {
        "correctness": 0.13,
        "security_privacy": 0.14,
        "policy_compliance": 0.13,
        "reliability": 0.12,
        "resilience": 0.08,
        "observability": 0.10,
        "evidence_provenance": 0.10,
        "learning_validity": 0.06,
        "maintainability": 0.06,
        "cost_efficiency": 0.04,
        "measured_value": 0.04,
    }

    def __init__(self, weights: Mapping[str, float] | None = None) -> None:
        selected = dict(weights or self.DEFAULT_WEIGHTS)
        if set(selected) != set(self.DEFAULT_WEIGHTS):
            raise ValueError("weights must define every fitness dimension exactly once")
        if any(weight < 0 for weight in selected.values()) or abs(sum(selected.values()) - 1.0) > 1e-9:
            raise ValueError("weights must be non-negative and sum to 1.0")
        self._weights = selected

    def evaluate(self, data: FitnessInput) -> FitnessAssessment:
        dimensions = {key: float(getattr(data, key)) for key in self._weights}
        index = round(sum(dimensions[k] * self._weights[k] for k in dimensions), 2)
        states = set(data.critical_gates.values())
        reasons: list[str] = []
        if not data.critical_gates:
            states = {GateState.UNKNOWN}
            reasons.append("NO_CRITICAL_GATES_SUPPLIED")
        if GateState.FAIL in states:
            gate_state, disposition = GateState.FAIL, "QUARANTINE"
            reasons.append("CRITICAL_GATE_FAILED")
        elif GateState.UNKNOWN in states or data.sample_size == 0 or not data.evidence_refs:
            gate_state, disposition = GateState.UNKNOWN, "HOLD"
            reasons.append("CRITICAL_EVIDENCE_INCOMPLETE")
        else:
            gate_state, disposition = GateState.PASS, "REVIEW_ELIGIBLE"
        if data.confidence < 70:
            reasons.append("LOW_CONFIDENCE_REQUIRES_REVIEW")
            if disposition == "REVIEW_ELIGIBLE":
                disposition = "HOLD"
        return FitnessAssessment(
            fitness_index=index,
            dimension_scores=dimensions,
            gate_state=gate_state,
            disposition=disposition,
            confidence=data.confidence,
            sample_size=data.sample_size,
            baseline_version=data.baseline_version,
            evidence_refs=data.evidence_refs,
            reasons=tuple(reasons),
        )


class WisdomAssessment(BaseModel):
    """All seven numeric inputs use 0..100 scales; truth/clarity are explicit."""

    model_config = ConfigDict(frozen=True, extra="forbid", strict=True)

    truth_score: float = Field(ge=0, le=100)
    clarity_score: float = Field(ge=0, le=100)
    benefit: float = Field(ge=0, le=100)
    confidence: float = Field(ge=0, le=100)
    reversibility: float = Field(ge=0, le=100)
    risk: float = Field(ge=0, le=100)
    cost: float = Field(ge=0, le=100)

    @model_validator(mode="after")
    def finite_values(self) -> "WisdomAssessment":
        values = [
            self.truth_score, self.clarity_score, self.benefit, self.confidence,
            self.reversibility, self.risk, self.cost,
        ]
        if any(value != value or value in (float("inf"), float("-inf")) for value in values):
            raise ValueError("all wisdom inputs must be finite")
        return self

    @property
    def wisdom_index(self) -> float:
        # Truth and clarity are explicit factors, not inferred from model confidence.
        raw = (
            (self.truth_score / 100.0)
            * (self.clarity_score / 100.0)
            * self.benefit
            * (self.confidence / 100.0)
            * (self.reversibility / 100.0)
        ) / (max(self.risk, 1.0) / 100.0) / (max(self.cost, 1.0) / 100.0)
        return round(min(100.0, raw), 2)
