"""Event-driven algorithm selection and REC scoring.

This module selects bounded algorithm capabilities. It does not execute heavy
algorithms, start workers, authorize actions, or run continuously.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

LIFECYCLE = (
    "OBSERVE", "CLASSIFY_REQUEST", "SELECT_ALGORITHMS", "EXECUTE_RELEVANT_ONLY",
    "STORE_EVIDENCE", "SLEEP",
)
ENGINE_ALGORITHMS = {
    "AUTO-1": ["source_validation", "descriptive_statistics", "anomaly_detection"],
    "AUTO-2": ["multi_criteria_decision_analysis", "evidence_weighting", "recommendation_ranking"],
    "AUTO-3": ["constraint_reasoning", "rule_evaluation", "sensitivity_analysis"],
    "AUTO-4": ["bayesian_updating", "time_series_forecasting", "scenario_sampling"],
    "AUTO-5": ["policy_rule_evaluation", "authorization_check", "idempotency_check"],
    "AUTO-6": ["causal_graphs", "counterfactual_analysis", "confounding_checks"],
    "AUTO-7": ["portfolio_optimization", "critical_path_analysis", "strategic_alignment_scoring"],
    "AUTO-8": ["precautionary_principle", "reversibility_analysis", "risk_adjusted_value"],
    "AUTO-9": ["algorithm_selection", "calibration_review", "meta_evaluation"],
    "AUTO-10": ["capability_matching", "trust_graph_routing", "load_aware_scheduling"],
    "AUTO-11": ["dependency_graphs", "dijkstra", "a_star", "topological_sort", "pagerank", "community_detection", "critical_path_analysis"],
    "AUTO-12": ["constraint_satisfaction", "rule_conflict_detection", "sat_solving", "consistency_checking", "trade_off_analysis"],
    "AUTO-13": ["cost_benefit_analysis", "mcda", "expected_value", "opportunity_cost", "portfolio_optimization"],
    "AUTO-14": ["monte_carlo", "scenario_trees", "bayesian_networks", "markov_models", "time_series_forecasting", "trend_detection", "signal_analysis"],
    "AUTO-15": ["system_dynamics", "network_effects", "resilience_models", "sustainability_indicators", "long_horizon_scenarios"],
}
REC_CAPABILITIES = [
    "goal_recommendation", "kpi_recommendation", "risk_recommendation",
    "value_recommendation", "governance_recommendation", "scenario_recommendation",
    "learning_recommendation", "improvement_recommendation",
]
EVENT_ALGORITHMS = {
    "observation": ["source_validation", "descriptive_statistics", "anomaly_detection"],
    "dependency_change": ["dependency_graphs", "topological_sort", "critical_path_analysis"],
    "contradiction": ["constraint_satisfaction", "rule_conflict_detection", "sat_solving", "consistency_checking"],
    "value_review": ["cost_benefit_analysis", "mcda", "expected_value", "opportunity_cost"],
    "forecast_request": ["bayesian_updating", "monte_carlo", "scenario_trees", "time_series_forecasting"],
    "strategic_horizon": ["system_dynamics", "resilience_models", "sustainability_indicators"],
    "governance_review": ["policy_rule_evaluation", "authorization_check", "precautionary_principle"],
    "learning_review": ["calibration_review", "meta_evaluation", "sensitivity_analysis"],
}

@dataclass(frozen=True)
class EventDispatch:
    event_id: str
    event_type: str
    engine_ids: list[str]
    selected_algorithms: list[str]
    lifecycle: list[str]
    execution_started: bool = False
    execution_authorized: bool = False
    final_state: str = "SLEEP"


def dispatch_event(event_id: str, event_type: str, engine_ids: list[str]) -> dict[str, Any]:
    """Select only relevant registered algorithms; no background execution."""
    if event_type not in EVENT_ALGORITHMS:
        raise ValueError("Unsupported event_type")
    if not engine_ids or any(engine not in ENGINE_ALGORITHMS for engine in engine_ids):
        raise ValueError("Unknown or empty engine_ids")
    relevant = set(EVENT_ALGORITHMS[event_type])
    selected: list[str] = []
    for engine in engine_ids:
        selected.extend(a for a in ENGINE_ALGORITHMS[engine] if a in relevant)
    # Shared event algorithms may also be used by the requested engine's declared set.
    selected = list(dict.fromkeys(selected))
    return EventDispatch(
        event_id=event_id, event_type=event_type, engine_ids=engine_ids,
        selected_algorithms=selected, lifecycle=list(LIFECYCLE),
    ).__dict__


def evaluate_rec(*, evidence: float, confidence: float, value: float,
                 strategic_alignment: float, risk: float, contradictions: float,
                 uncertainty: float, governance: float = 100,
                 critical_hazard: bool = False) -> dict[str, Any]:
    """Return an advisory score with non-compensable hard stops."""
    values = (evidence, confidence, value, strategic_alignment, risk,
              contradictions, uncertainty, governance)
    if any(not 0 <= v <= 100 for v in values):
        raise ValueError("All REC dimensions must be between 0 and 100")
    positive = (evidence + confidence + value + strategic_alignment) / 4
    negative = (risk + contradictions + uncertainty) / 3
    score = round(max(0.0, min(100.0, positive - negative)), 2)
    if critical_hazard or governance < 60 or risk >= 85:
        outcome, gate = "HOLD", "HARD_STOP"
    elif evidence < 50 or confidence < 50 or uncertainty >= 70:
        outcome, gate = "ASK", "INSUFFICIENT_ASSURANCE"
    elif contradictions >= 60 or risk >= 70:
        outcome, gate = "ESCALATE", "HUMAN_REVIEW"
    elif score >= 35:
        outcome, gate = "RECOMMEND", "ADVISORY_ONLY"
    else:
        outcome, gate = "WAIT", "ADVISORY_ONLY"
    return {
        "recommendation_score": score, "outcome": outcome, "gate": gate,
        "dimensions": {
            "evidence": evidence, "confidence": confidence, "value": value,
            "strategic_alignment": strategic_alignment, "risk": risk,
            "contradictions": contradictions, "uncertainty": uncertainty,
            "governance": governance,
        },
        "execution_authorized": False,
        "requires_human_approval": outcome in {"HOLD", "ASK", "ESCALATE"},
    }
