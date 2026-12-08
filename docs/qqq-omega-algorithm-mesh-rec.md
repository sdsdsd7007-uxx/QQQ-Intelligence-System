# QQQ Omega Algorithm Mesh and Recommendation Intelligence

## Architecture

A shared Algorithm Intelligence Layer serves AUTO-1 through AUTO-15. It is a registry and selector above the engines, not one algorithm per engine and not a permanently running service. Every engine declares a bounded capability set and shares the REC capabilities: goal, KPI, risk, value, governance, scenario, learning and improvement recommendations.

## Event-driven lifecycle

`OBSERVE -> CLASSIFY_REQUEST -> SELECT_ALGORITHMS -> EXECUTE_RELEVANT_ONLY -> STORE_EVIDENCE -> SLEEP`

The current Python prototype implements classification/selection and REC scoring. It does not run graph solvers, Monte Carlo simulations, SAT solvers, forecasting jobs or distributed workers. Those require separately reviewed adapters, resource budgets and evidence. Empty or unsupported events fail closed. No continuous polling, no worker wake-up and no execution authorization are created by dispatch.

## Algorithm families by engine

- AUTO-1: source validation, descriptive statistics, anomaly detection.
- AUTO-2: MCDA, evidence weighting, recommendation ranking.
- AUTO-3: constraint reasoning, rule evaluation, sensitivity analysis.
- AUTO-4: Bayesian updating, time-series forecasting, scenario sampling.
- AUTO-5: policy rules, authorization and idempotency checks.
- AUTO-6: causal graphs, counterfactuals and confounding checks.
- AUTO-7: portfolio optimization, critical path and strategic alignment.
- AUTO-8: precautionary principle, reversibility and risk-adjusted value.
- AUTO-9: algorithm selection, calibration and meta-evaluation.
- AUTO-10: capability matching, trust-graph routing and load-aware scheduling.
- AUTO-11: dependency graphs, Dijkstra, A*, topological sort, PageRank, community detection and critical path.
- AUTO-12: constraint satisfaction, rule conflict detection, SAT, consistency and trade-off analysis.
- AUTO-13: cost-benefit, MCDA, expected value, opportunity cost and portfolio optimization.
- AUTO-14: Monte Carlo, scenario trees, Bayesian networks, Markov models, time-series forecasting, trend and signal analysis.
- AUTO-15: system dynamics, network effects, resilience, sustainability and long-horizon scenarios.

REC is shared by every engine. Engine mapping is capability availability, not a guarantee that every listed algorithm is installed or executed.

## Recommendation score

Prototype formula:

`positive = (evidence + confidence + value + strategic_alignment) / 4`

`negative = (risk + contradictions + uncertainty) / 3`

`recommendation_score = clamp(positive - negative, 0, 100)`

This is an illustrative normalized score, not a calibrated probability or universal wisdom measure. Each input must have a documented definition, source, time, scope, owner and uncertainty. Governance and critical hazards are hard gates, not compensating weights. Outcomes include HOLD, ASK, ESCALATE, WAIT and RECOMMEND. All outputs set `execution_authorized=false`.

## Trust and risk indicators

See `catalogues/qqq-trust-risk-indicators.json`. It defines evidence coverage, source quality, provenance completeness, confidence calibration, reproducibility, risk exposure, uncertainty, contradiction severity, governance gap and recovery exposure. Targets are proposed thresholds and require domain/country calibration; UNKNOWN must never be coerced to zero.

## Persistence and assurance

Migration `0002_qqq_algorithm_mesh.sql` adds event dispatch, recommendation evidence and trust/risk metric observations with tenant RLS and immutable event identity. API demo storage remains in-memory. Do not claim live PostgreSQL persistence until the application repository is connected and integration-tested.

## Safety and rollout

- Sleep by default; event-driven activation only.
- Select the minimum relevant algorithms; lazy-load adapters.
- Store event, selected algorithms, algorithm version, evidence IDs and metrics.
- No model/algorithm self-approval, policy changes, permission changes or production release.
- Human review for high risk, material contradictions, low confidence or critical impact.
- Production HOLD until exact-head CI, independent review, trusted identity, staging, rollback and explicit release approval.
