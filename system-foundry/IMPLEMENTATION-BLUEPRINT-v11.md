# i0.0 v11 — Controlled Implementation Blueprint

**Status:** Proposed engineering plan; not deployed.  
**Parent design:** `MASTER-ARCHITECTURE-v11-REVIEW.md`  
**Current baseline:** System Foundry v0.1, local-only, synthetic-data prototype.  
**Release posture:** HOLD.

## 1. Architecture decision

Implement five logical engines behind one governed cycle coordinator. Keep them in one codebase until measured operational needs justify service separation. Shared capabilities (identity, schema registry, audit, observability, CI, secrets, backup/restore and release controls) are platform services used by all engines, not extra autonomous engines.

| Engine | Inputs | Outputs | Must never do |
|---|---|---|---|
| Truth & Governance OS | Objective, actor, resource, scope, policy version, evidence | Policy decision, obligations, approval binding, audit reference | Infer permission from a score, UI flag or retrieved document |
| Knowledge & Memory OS | Authorized sources, classification, retention policy, query | Provenance-linked retrieval and quarantined lessons | Treat retrieved text as instructions/policy; silently mutate active policy |
| Autonomous Factory | Approved request, capability manifest, constraints | Versioned plan, blueprint, sandbox artifact, test report | Access production credentials or release itself |
| Digital Twin & Shield | Exact plan hash, environment version, scenarios | Simulation evidence, risk/coverage report, recovery plan | Claim rollback/recovery without verified postconditions |
| Evolution Meta-Engine | Reconciled outcomes, frozen benchmark, metric definitions | Quality vector, RCA hypothesis, experiment/proposal | Auto-promote from SES or modify active policy/model/permissions |

## 2. Master cycle states

Use durable, append-only state transitions. State changes are performed by a server-side coordinator in a later trusted-platform increment; the v0.1 browser prototype must not simulate trusted authorization.

`DRAFT → SCOPED → PLAN_READY → POLICY_CHECKED → SIMULATION_PASSED → APPROVAL_PENDING → APPROVED → EXECUTING → RECONCILING → EVALUATED → IMPROVEMENT_PROPOSED → CLOSED`

Terminal or exception states:
- `DENIED`: policy decision denies the request.
- `HOLD`: evidence missing, stale, conflicting, expired or inconclusive.
- `QUARANTINED`: failed gate, suspected poisoning, integrity issue or regression.
- `FAILED`: execution failed; partial side effects must be reconciled.
- `RECOVERY_REQUIRED`: recovery workflow required but not yet verified.
- `CANCELLED`: cancellation recorded; in-flight effects still reconciled.

Rules:
1. Every transition names an allowed source state, target state, actor/service identity, policy version and evidence references.
2. Unknown transitions fail closed.
3. Approval binds to the exact plan/artifact hash, scope, reviewer authority and expiry.
4. Any plan, scope, capability version or material input change invalidates simulation and approval; repeat both.
5. Re-check authorization immediately before each privileged step.
6. State transition and audit append must be atomic within the trusted data store.
7. External effects use an outbox/inbox and idempotency key; database rollback alone cannot undo them.

## 3. Versioned contract minimums

Every contract uses strict schema validation, explicit `schema_version`, stable identifiers and compatibility tests.

- `CycleRequest`: cycle_id, objective_id, owner, scope, classification, deadline, budget, requested_autonomy, correlation_id.
- `Plan`: plan_id, plan_hash, ordered_steps, capability_versions, data_flows, side_effects, preconditions, postconditions, compensation_plan.
- `PolicyDecision`: decision (ALLOW/DENY/REVIEW_REQUIRED), subject, resource, scope, purpose, policy_version, obligations, reason_codes, issued_at, expires_at.
- `SimulationResult`: plan_hash, environment_version, scenario_ids, coverage, assumptions, findings, confidence, passed.
- `Approval`: authenticated_reviewer, authority_scope, decision, exact_artifact_hash, approved_scope, rationale, issued_at, expires_at.
- `StepRecord`: step_id, idempotency_key, attempt, state, started_at, finished_at, sanitized_result_ref, compensation_ref.
- `EvaluationReport`: evaluator_version, baseline_version, frozen_dataset_ref, metric_definitions, dimension_results, uncertainty, evidence_refs.
- `AuditEvent`: actor, action, target, timestamp, cycle_id, correlation_id, policy_decision_ref, result, integrity_link.

Do not store raw secrets, access tokens or unredacted exception payloads in logs or audit events.

## 4. Policy and execution envelope

The policy decision service returns one of:
- `ALLOW`: only for the exact subject/resource/action/scope and until expiry, subject to obligations.
- `DENY`: stop; no retry.
- `REVIEW_REQUIRED`: pause for a qualified human decision.
- `HOLD`: use when policy/evidence is unavailable, stale, ambiguous or inconsistent.

Re-evaluate before each privileged operation. Enforce least privilege, short-lived credentials, allowlisted adapters, per-cycle budget/deadline, rate limits and explicit data-classification rules. No agent can grant itself permissions or expand scope.

## 5. Reliability contract

Retry only known transient failures when the operation is idempotent or deduplicated. Use exponential backoff with jitter, maximum attempts, total retry budget, deadline and cancellation. Never retry authorization, schema, validation, policy or permanent errors.

For side effects:
- Persist intent before dispatch (outbox).
- Use a stable idempotency key per logical operation.
- Deduplicate inbound events.
- Record each attempt and result.
- Use compensating actions where true rollback is impossible.
- Verify recovery postconditions before declaring recovery successful.

A circuit breaker and health check are safety controls, not permission to continue under degraded policy or identity services. If policy, identity or audit is unavailable, privileged execution stops.

## 6. Evaluation and evolution

Retain SES only as a descriptive trend index. Never use its scalar value to authorize release.

Report a quality vector with metric definition/version, score, confidence, sample size, measurement window, baseline version and evidence references for:
1. Correctness/outcome quality
2. Security and privacy
3. Policy compliance
4. Reliability/recoverability
5. Evidence/provenance completeness
6. Evaluation and learning validity
7. Reuse/maintainability
8. Efficiency/latency/cost
9. Measured value/impact

A critical gate cannot be averaged away. Missing or inconclusive evidence yields HOLD. Failed critical gates yield QUARANTINE. Improvement proposals are tested against a frozen benchmark and independent regression suite. Lessons first enter a quarantined candidate set; an authorized curator approves any durable knowledge update. Active policy, access controls, audit retention and production templates are never self-modified.

## 7. Delivery increments and exit evidence

| Increment | Scope | Required exit evidence | Not authorized |
|---|---|---|---|
| 0 — Prototype acceptance | Existing browser-local System Foundry | Manual browser checklist, import-abuse tests, accessibility check, independent review | Cloud, credentials, external calls |
| 1 — Contracts | Schemas, transition table, policy interface, audit envelope | Contract/negative tests, threat-model review, version compatibility | Privileged adapters |
| 2 — Trusted data | Server identity, scoped authorization, database, append-only audit, retention, backup/restore | Independent security/privacy review, restore drill | Production data |
| 3 — Sandbox factory | Blueprint planner, deterministic builder, test harness | Reproducible build, SBOM, dependency scan, isolated execution | Production credentials |
| 4 — Shield | Simulation, fault injection, idempotency, retry budget, compensation | Failure-injection and rollback/restore evidence | Autonomous production recovery |
| 5 — Evolution | Quality vector, benchmark, learning quarantine, RCA workflow | Evaluator validation, regression evidence, independent review | Self-modifying policy |
| 6 — Controlled release | Narrow release workflow | Exact-head CI, independent approval, staging acceptance, rollback evidence, owner authorization | Unapproved or irreversible actions |

Do not begin the next increment merely because the previous one was coded. Begin only when its exit evidence is reviewed and accepted.

## 8. Acceptance checklist for v11 design

- [x] Five-engine boundaries mapped to Q / Z / QZ / QQQ.
- [x] SIN↔QQQ retained as an existing documented relationship; no unsupported runtime claim.
- [x] SES separated from authorization.
- [x] BEFORE / DURING / AFTER converted to explicit lifecycle controls.
- [x] Retry, idempotency, external side effects and recovery assumptions corrected.
- [x] Versioned contracts and transition invariants specified.
- [x] Learning and policy mutation separated.
- [x] Delivery increments and exit evidence defined.
- [ ] Independent architecture review.
- [ ] Independent security/privacy review.
- [ ] System Foundry v0.1 manual browser acceptance.
- [ ] Production implementation and its own exact-head test evidence.

## 9. Current decision

The architecture is ready for independent design review, not production implementation. The next authorized work is prototype acceptance and contract-test design. Production remains HOLD until all required evidence, independent reviews and explicit owner approvals exist.
