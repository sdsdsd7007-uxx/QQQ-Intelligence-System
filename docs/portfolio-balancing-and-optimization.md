# Portfolio Balancing and Optimization Engine

**Status:** DESIGN + DETERMINISTIC LOCAL LIBRARY / NOT DEPLOYED / PRODUCTION HOLD

## 1. Optimization principles

1. Feasibility before ranking: legal, safety, rights, privacy, security, budget-authority and environmental constraints are hard gates.
2. Evidence before precision: missing, stale, conflicted or unverified inputs remain explicit; never impute unknown values as zero.
3. Balance before maximization: consider impact, cost, capacity, urgency, risk, reversibility, equity, sustainability and uncertainty together.
4. Pareto before arbitrary weights: expose non-dominated alternatives and trade-offs. A single weighted score is optional screening, not a decision.
5. Portfolio before local optimum: protect maintenance, resilience and foundational work from crowding out.
6. Reversible learning: prefer bounded pilots when uncertainty is high and information value is material.
7. Human accountability: optimizer proposes and explains; authorized owners decide.

## 2. Candidate eligibility

Every candidate requires a stable identity, objective, outcome baseline, target, evidence references, owner, independent reviewer, time horizon, budget envelope, capacity demand, dependencies, affected groups, safeguards, risks, uncertainty, acceptance criteria, stop conditions and expiry.

Eligibility states:
- ELIGIBLE: all mandatory gates pass and required evidence is complete.
- HOLD: mandatory evidence or a gate result is unknown, stale or unresolved.
- REJECTED: a mandatory gate fails or the proposal violates a non-negotiable constraint.
- DRAFT: proposal is incomplete and not rankable.

A weighted score never changes these states.

## 3. Multi-objective model

Keep objective dimensions separate and report units, scope, time horizon and uncertainty:
- verified beneficial impact (maximize);
- strategic alignment (maximize, after evidence adjustment);
- service/reliability contribution (maximize);
- lifecycle cost and resource consumption (minimize);
- delivery and operational risk (minimize);
- time-to-benefit (minimize, where appropriate);
- reversibility and learning value (maximize);
- adverse environmental/social impact (minimize);
- concentration and dependency exposure (minimize).

Do not combine unlike units without a disclosed, approved normalization method. Do not double-count correlated benefits. Report absolute outcomes as well as intensity ratios.

## 4. Portfolio balancing constraints

Explore scenarios only under explicit constraints:
- total budget and per-period cash-flow ceilings;
- skill/capacity availability by role and time window;
- mandatory operational, security and maintenance reserve;
- maximum concentration by project, domain, geography or critical dependency;
- dependency precedence and mutually exclusive choices;
- minimum service and resilience levels;
- sustainability and rights safeguards;
- bounded pilot count, duration and compute usage.

Each constraint needs an owner, unit, source, effective date, expiry and approval record. Unknown capacity or budget is HOLD, not available capacity.

## 5. Decision procedure

1. Validate schemas, units, source freshness, lineage and candidate uniqueness.
2. Apply hard gates; exclude failed candidates from the feasible set.
3. Hold candidates with unknown mandatory evidence and generate a minimum safe evidence request.
4. Build a dependency graph; detect cycles, single points of failure and prerequisite gaps.
5. Calculate objective vectors with uncertainty intervals and explicit assumptions.
6. Generate a Pareto frontier; retain distinct trade-off profiles.
7. Run bounded baseline, constrained-capacity, cost-shock, delay, demand-shift and downside scenarios.
8. Check concentration, reserve capacity and distribution of impacts.
9. Rank only when the decision owner has approved weights and normalization; show sensitivity to weight changes.
10. Recommend pilot, sequence, defer, stop or gather evidence; explain what would change the recommendation.
11. Record the human decision, rationale, conditions, owner, expiry and review date.
12. Compare actual outcomes to the frozen forecast and learn only from verified results.

## 6. Balancing and fairness checks

- No project receives priority solely because it has more data, higher model confidence or a larger budget.
- Protect essential maintenance, security, resilience and statutory obligations from discretionary projects.
- Show who benefits, who bears costs, geographic distribution and possible burden shifting.
- Run scenario and sensitivity analysis for uncertain estimates and weights.
- Report minority and low-probability/high-impact risks separately; expected value alone is insufficient.
- Treat correlation as correlation, not causal proof.
- Include a no-action option and identify opportunity cost.
- Use sensitive attributes only when a lawful, reviewed and necessary purpose is established.

## 7. Engine contracts and outputs

The deterministic library in src/formula-engine.js provides:
- traceability coverage with zero-denominator and unknown handling;
- mean absolute error with explicit unit/dimension compatibility;
- evidence-adjusted alignment with normalized weights and mandatory-gate checks;
- Pareto-front screening across declared maximize/minimize dimensions.

These are bounded calculation helpers, not a complete portfolio solver. They do not access networks, databases, credentials or production systems and do not allocate funds or execute projects.

Each future optimization run should emit an immutable decision packet: input snapshot and hashes, candidate set, rejected/held reasons, constraint set, objective definitions, normalization/weights, scenario assumptions, Pareto frontier, sensitivity results, resource plan, model/code version, reviewer, decision and expiry.

## 8. New deterministic intelligence functions

The formula library additionally provides two bounded analysis functions:

- `evaluateEvidenceIndependence`: checks evidence record structure, freshness relative to an explicit as-of time, verification state, duplicate IDs and distinct source-family corroboration. It returns accepted source families and explicit rejection reasons. It is a gate report, not a probability that a claim is true. Source-family classification itself requires documented human governance.
- `analyzeWeightSensitivity`: evaluates candidate rankings across a supplied set of approved weight scenarios. Metrics must already be normalized to [0,1], where higher is better; every scenario must sum to one. Candidates with failed or unknown mandatory gates are not ranked. The output reports ranking per scenario and top-rank frequency so decision-makers can see whether a result is fragile to weighting assumptions. It does not select or approve weights.

Both functions have fixed input-size limits and deterministic outputs. Sensitivity frequency is not a confidence probability and cannot replace domain judgment or independent review.

## 9. Acceptance tests

- unknown values propagate to HOLD;
- invalid units/dimensions reject;
- non-finite values reject;
- empty denominators hold;
- weights are finite, nonnegative and sum to one within a declared tolerance;
- mandatory gate FAIL or UNKNOWN prevents scoring;
- Pareto dominance handles maximize and minimize directions;
- missing objective metrics hold rather than being imputed;
- no hard-gate failure can be offset by another objective;
- deterministic inputs and versions produce reproducible outputs.

## 10. Automation and authority

The engine may validate inputs, calculate approved metrics, generate Pareto candidates, run bounded offline scenarios and produce draft reports. It may not approve weights, change constraints, allocate budget, initiate procurement, alter permissions, contact external parties, create projects, merge code or deploy.

Live use requires approved owners and reviewers, schema-level validation, independently reviewed domain assumptions, reproducible test evidence, security review, staging acceptance, rollback and explicit release authorization.

**Current disposition:** deterministic calculation library and tests are repository changes only. No optimizer service, scheduler, portfolio data integration, autonomous resource allocation or production operation is deployed. Production remains HOLD.
