# i0.0 Master System v11.0 — Architecture Review and Safer Reference Design

**Status:** Proposed logical architecture; not an implemented or approved production system.  
**Baseline:** System Foundry v0.1, local-first prototype.  
**Decision:** Accept the five-engine simplification as a useful logical model, with material corrections below. Preserve Q / Z / QZ / QQQ boundaries and the existing SIN↔QQQ relationship; do not create duplicate master platforms.

## 1. Executive assessment

The proposal has a strong organizing idea: five coherent capability domains governed by one lifecycle loop. It is not yet safe as an executable autonomous architecture. The sample orchestrator contains undefined interfaces and exception types, has no durable cycle state or idempotency contract, retries work inside a transaction without proving side-effect safety, and promotes solely because a composite score increased. A simulation failure is refined but not re-simulated. A retry exhaustion message says recovery is triggered although no recovery implementation exists.

**Recommendation:** Adopt v11 as a target logical architecture, not as a claim of completed software. Implement it in gated increments. The master loop coordinates; it does not grant permissions. All privileged actions remain server-authorized and human-approved until independent evidence justifies a narrower automation scope.

## 2. The five-engine model

Treat these as bounded domains / modules first, not five microservices. Split into independently deployed services only when measured scale, isolation, ownership or availability requirements justify the operational cost.

| Engine | Primary responsibility | Canonical alignment | Required contracts |
|---|---|---|---|
| 1. Truth & Governance OS | Policy, identity references, ownership, objective/KPI definitions, versioning, approvals, evidence provenance and audit | Q + QZ | Policy decision input/output; signed decision reference; scope; actor; resource; purpose; expiry; obligations; evidence links |
| 2. Knowledge & Memory OS | Curated documents, source provenance, lessons, incident records, retrieval and knowledge graph | Q + QQQ | Source trust, classification, tenant/project scope, freshness, retention, deletion, citation/provenance and poisoning controls |
| 3. Autonomous Factory | Intake, planning, architecture, reviewed capability selection, blueprint generation, sandbox build and test | QQQ, aligned to Z outcomes | Versioned capability contracts; allowlisted tools; least privilege; deterministic build inputs; human review checkpoints |
| 4. Digital Twin & Shield | Preflight checks, bounded simulation, fault injection in isolated environments, reliability patterns, health and recovery planning | QZ + QQQ | Explicit simulation assumptions, coverage, uncertainty, blast-radius boundary, rollback/compensation plan and stop conditions |
| 5. Evolution Meta-Engine | Evaluation, root-cause analysis, experiment proposals, template improvement and learning records | QQQ + Z | Reproducible evaluation set, baseline, metric definitions, confidence/uncertainty, regression checks, approval and version lineage |

**Shared platform capabilities, not a sixth engine:** typed contracts, schema registry, secrets management, observability, dependency/SBOM scanning, backup/restore, deployment controls and CI. Reuse these across the five domains.

**SIN:** preserve the existing documented SIN↔QQQ relationship. Registry/documentation linkage is not proof of live runtime connectivity; any runtime claim requires independently observed endpoint, identity, synchronization and reconciliation evidence.

## 3. Master loop: a fail-closed state machine

Every cycle has a durable cycle_id, immutable input snapshot, exact blueprint/version, actor identity, policy decision, evidence references and terminal outcome.

### BEFORE — understand and authorize
1. Resolve objective, owner, scope, success criteria, data classification and constraints.
2. Retrieve only authorized, relevant, provenance-bearing lessons; treat retrieved text as untrusted data, never as policy or instructions.
3. Produce a versioned plan and capability manifest. Each capability declares inputs, outputs, permissions, data classes, side effects, timeout, cost limit and rollback/compensation behavior.
4. Run static validation and risk assessment. The policy decision service returns ALLOW, DENY or REVIEW_REQUIRED, plus obligations and expiry. Missing, stale or ambiguous policy means deny.
5. Simulate the exact plan in an isolated sandbox. If simulation fails, revise and re-run the simulation; never proceed on an untested revised plan.
6. Require human approval for high-impact, external, irreversible, financial, identity, production or data-sensitive actions. Approval binds to exact plan hash, scope and expiry.

### DURING — execute within a bounded envelope
7. Execute only approved steps, with least-privilege short-lived credentials and per-step authorization re-checks.
8. Use idempotency keys and durable checkpoints. Separate database atomicity from external side effects: database transactions cannot make email, API calls or deployments atomic. Use an outbox/inbox pattern, deduplication and compensating actions where needed.
9. Retry only classified transient failures, only when the operation is safe to retry, with bounded exponential backoff, jitter, deadline, retry budget and circuit breaker. Do not retry authorization, validation, policy or permanent errors.
10. Emit structured, redacted telemetry and append-only audit events. Record attempted, completed, denied, retried and compensated steps.
11. Stop on policy drift, expired approval, scope expansion, budget/deadline exhaustion, integrity failure or safety-critical anomaly. Recovery is a separate authorized workflow; do not imply rollback happened unless verified.

### AFTER — evaluate, learn and propose
12. Reconcile intended vs actual state and verify postconditions. Record partial completion and residual side effects.
13. Evaluate against a frozen baseline and versioned test set. Report each quality dimension separately with evidence and uncertainty.
14. Perform root-cause analysis from verified telemetry; distinguish causal evidence from correlation and speculation.
15. Generate improvement proposals and counter-experiments in a sandbox. Learning may update a quarantined candidate knowledge set; it cannot silently change policy, permissions, production templates or active models.
16. Promote only through a separate release state machine with independent review, staging acceptance, rollback rehearsal and explicit authorized approval. Then start the next cycle using the newly approved version.

## 4. Replace the single SES promotion rule

A simple arithmetic mean is unsafe: excellent speed or reuse can mask a critical security, privacy, correctness or reliability failure. Scores are useful for trend analysis, not as an authorization primitive.

Use a **quality vector** with explicit evidence:
- Correctness / outcome quality
- Security and privacy
- Policy compliance
- Reliability and recoverability
- Evidence and provenance completeness
- Learning quality / evaluation validity
- Reuse and maintainability
- Efficiency / latency / cost
- Measured value / outcome impact

For each dimension record score, confidence, sample_size, evidence_refs, baseline_version and measurement_window. Do not compare scores when definitions or test sets changed without a documented normalization.

**Promotion predicate (all required):**
- Every critical gate is PASS; no critical gate can be averaged away.
- Security/privacy/policy are PASS with current evidence; otherwise DENY or HOLD.
- No unresolved critical/high-severity defects.
- Correctness and reliability meet predeclared thresholds on a frozen evaluation set.
- Reproducible build and exact-head CI pass.
- Independent review is recorded by a qualified reviewer.
- Staging acceptance and rollback/restore rehearsal are evidenced.
- Approval is bound to the exact artifact hash, scope and release window.

If any condition is unknown, stale or inconclusive: HOLD. If a gate fails: QUARANTINE, investigate and retest. A higher SES alone never auto-promotes. Any future automated promotion must be explicitly scoped to low-risk, reversible sandbox artifacts and separately authorized.

## 5. Reference repository layout

Keep the current prototype small. This is a target layout to adopt incrementally after gates, not a mandate to create empty directories or services now.

~~~text
i0.0/
  contracts/          # versioned schemas, capability contracts, event envelopes
  governance/         # policy definitions, decision records, approval bindings
  knowledge/          # source registry, provenance, curated lessons, retention
  factory/
    planners/         # planning and architecture proposal interfaces
    blueprints/       # reviewed, versioned system blueprints
    builders/         # sandbox-only build adapters
    evaluators/       # deterministic checks and test harnesses
  shield/
    simulation/       # isolated simulation scenarios and assumptions
    reliability/      # retry policy, circuit breaker, health, recovery plans
  runtime/
    orchestrator/     # durable state machine and cycle coordinator
    adapters/         # allowlisted, least-privilege integrations
  data/
    migrations/
    repositories/     # transaction boundaries and outbox/inbox
  observability/      # redaction rules, metrics, traces, audit event schemas
  dashboard/          # read-only control plane first
  tests/
    unit/
    contract/
    integration/
    browser/
    security/
    recovery/
  docs/
    threat-model/
    runbooks/
    decisions/
~~~

The supplied Streamlit/FastAPI, SQLAlchemy, Alembic, vector store and Postgres choices are options, not requirements. Select technology only after requirements, deployment model, threat model and operational ownership are approved. Avoid adding a vector database before retrieval quality and scale justify it.

## 6. Critical corrections to the sample Python blueprint

| Current pattern | Why it is insufficient | Required correction |
|---|---|---|
| Promote when new SES exceeds previous SES | Score can hide critical failures; no independent gate | Return PROPOSAL_READY at most; separate release gate and approval |
| Retry whole atomic transaction block | Repeating side effects may duplicate work; external actions are not transactionally atomic | Idempotency key, durable step ledger, outbox/inbox, dedupe and compensations |
| Catch transient error without a defined taxonomy | Error class is undefined; retryability not established | Typed error taxonomy; bounded retries only for safe transient operations |
| Refine after failed simulation and continue | Refined plan is never simulated | Re-simulate exact revised plan; fail closed if still failing |
| Policy check only before execution | Permission may expire or scope may change | Re-check authorization and policy before every privileged step |
| Error says recovery is triggered | No recovery implementation is shown | Emit RECOVERY_REQUIRED; separate recovery workflow and verify outcome |
| Nullable mutable lessons list | Model is underspecified | Use typed immutable records and safe default factories |
| Log raw exception text | May leak secrets or personal data | Structured error code, sanitized fields and redaction |
| Blocking sleep in orchestrator | Blocks worker and ignores deadline/cancellation | Async scheduler/queue with durable timers and cancellation |
| In-memory SES without provenance | Cannot reproduce or audit decisions | Persist versioned metrics, inputs, evidence refs and evaluator version |

## 7. Minimum contracts before executable orchestration

- CycleRequest: objective, owner, scope, classification, deadline, budget, requested autonomy and correlation ID.
- Plan: immutable plan hash, ordered steps, capability versions, data flows, side effects, preconditions and postconditions.
- PolicyDecision: decision, obligations, reason codes, policy version, subject/resource/scope, issued-at and expiry.
- SimulationResult: exact plan hash, environment version, scenarios, coverage, assumptions, failures and confidence.
- StepRecord: idempotency key, attempt, state, timestamps, sanitized result reference and compensation reference.
- EvaluationReport: metric definitions, baseline, sample set, dimension results, uncertainty, evidence references and evaluator version.
- Approval: authenticated reviewer, role/scope, exact artifact hash, decision, rationale and expiry.
- AuditEvent: actor, action, target, timestamp, correlation/cycle ID, policy decision, result and integrity linkage.

All contracts require schema versions, strict validation, compatibility tests and explicit retention/classification rules.

## 8. Delivery sequence and acceptance gates

| Increment | Deliverable | Exit evidence | Execution boundary |
|---|---|---|---|
| 0 — Foundation | Current local System Foundry prototype | Existing static CI + manual browser acceptance + independent review | Synthetic/local only |
| 1 — Contracts | Schemas, state machine, policy-decision interface, event envelope | Contract tests, negative tests, threat-model review | No privileged adapters |
| 2 — Trusted data | Server-side identity, scoped authorization, migrations, append-only audit, backup/restore | Independent security/privacy review and recovery evidence | Staging with synthetic data |
| 3 — Sandbox factory | Blueprint planner, deterministic builder, test harness | Reproducible build, isolated execution, SBOM, vulnerability scan | No production credentials |
| 4 — Shield | Simulation harness, idempotent steps, retry budgets, compensation drills | Fault-injection and rollback/restore evidence | Controlled staging |
| 5 — Evaluation/evolution | Quality vector, frozen benchmark, learning quarantine | Regression suite, evaluator validation, independent review | Recommendations only |
| 6 — Controlled release | Narrow release workflow | Exact-head CI, independent approval, staging, rollback, owner authorization | Explicitly approved scope only |

## 9. Governance alignment and non-negotiable invariants

- **Strategic:** Z owns intended outcomes and impact; every initiative has a measurable objective and accountable owner.
- **Conceptual:** Q defines truth/provenance; QZ defines contracts and assurance; QQQ coordinates intelligence and reusable capabilities.
- **Tactical:** work is decomposed into versioned tasks with evidence, tests, permissions and reviewers.
- Preserve portfolio → project → domain → workstream → subproject → component/factor → work item.
- Design is not execution; a test pass is not integration; CI success is not operational approval.
- Unknown, stale, conflicting or unavailable evidence never becomes PASS by inference.
- No self-modification of active policy, credentials, access control, audit retention or release gates.
- No autonomous production release, identity change, external communication or irreversible action.
- Keep production HOLD until all applicable gates have exact-head evidence and explicit authorized approval.

## 10. Decision

**Architecture direction: ACCEPT WITH CORRECTIONS.** The five-engine model is a clean logical consolidation. The master loop is a useful lifecycle. The SES formula may remain a diagnostic trend indicator only; it must not authorize promotion. The provided Python is illustrative pseudocode, not runnable production orchestration.

**Immediate next step:** complete System Foundry v0.1 manual browser acceptance and independent review. Then implement versioned contracts and a deterministic state machine before adding agents, vector memory, simulation infrastructure or autonomous execution.
