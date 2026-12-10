# QQQ Ω∞ Evidence-First Operating Charter v1.0

**Status:** implementation proposal on a feature branch; pilot not yet executed.  
**Scope:** existing Q / Z / QZ / QQQ / SIN↔QQQ / SAADA / OMEGA architecture. This charter creates no new master platform.  
**Default authority:** read-only observation and proposal generation. Production authorization remains false.

## 1. Master objective

Maximize verified truth, useful value and validated learning while minimizing complexity, risk, cost and avoidable human attention.

No composite score may conceal a failed legal, security, privacy, safety, authorization or recovery gate. Report component measures and denominators.

## 2. Five dimensions

1. Truth: current, traceable and appropriately verified claims.
2. Value: independently supported benefits relative to full lifecycle cost.
3. Learning: improvement demonstrated against a documented baseline and regression-tested.
4. Governance: policy compliance, audit completeness, separation of duties and independent review.
5. Simplicity: equivalent verified outcomes with less unnecessary complexity and maintenance.

Core measures:
- TR = verified in-scope claims / total in-scope claims.
- PFR = evidence-verified capabilities / specified capabilities.
- VR = verified benefit / total lifecycle cost, only where benefit and cost boundaries are explicit and comparable.
- LE = verified performance improvement / learning-cycle cost.
- AC = audited in-scope events / total in-scope events.
- RCv = independently reviewed decisions / decisions requiring review.
- NSS = verified value preserved / normalized complexity cost.

A zero denominator yields N/A, never an invented zero or infinity. Unknown evidence is not a pass.

## 3. Attention preservation (Ω-A22.1 specialization)

Treat attention preservation as a specialization within Ω-A22, not a new master engine.

- Deduplicate repeated alerts and reports without suppressing distinct incidents.
- Rank approvals by risk, urgency, reversibility and decision deadline.
- Batch low-risk informational updates.
- Preserve high-severity security, safety, privacy, integrity and authorization alerts.
- Measure interruption frequency, handling time, context-switch cost, review latency and missed-critical-alert rate.

AttentionCost = Σ(frequency × minutes per event × context-switch multiplier)

AttentionEfficiency = weighted verified findings / human attention hours.

Any alert suppression policy requires an auditable rule, owner, expiry and test. Improving attention metrics must never hide critical events.

## 4. Ω-A22 pruning

Score Value, Usage, Learning, Complexity and Maintenance on a documented 0–5 rubric.

KeepScore = ((Value + Usage + Learning) / 3) / (1 + (Complexity + Maintenance) / 10)

Provisional screening only:
- >= 3: retain candidate; periodically revalidate.
- >= 2 and < 3: review and optimize.
- >= 1 and < 2: investigate consolidation or replacement.
- < 1: retirement candidate only.

A score never performs retirement. Before retirement, verify dependency impact, mandatory purpose, owner, replacement, data retention, reversibility and rollback. Security, governance, legal, recovery and critical dependency controls are protected from score-only retirement. Unknown impact means HOLD.

## 5. Progress and health semantics

Metric identifiers:
- PFR: Proof Ratio.
- PRG: Progression Ratio.
- SPR: Stage Progression Ratio.
- MPR: Milestone Progression Ratio.
- CPR: Composite Progression Ratio.

PRG = actual progress / planned progress; if planned progress is zero, return N/A.

Weighted progress:
P = Σ(weight × completion) / Σ(weight), where completion is 1 only for evidence-backed PASS. FAIL and UNKNOWN are not complete. Publish unknown weight separately.

Quantitative health:
Hq = Σ(weight × indicator) / Σ(weight), with each indicator in [0,1].

Effective health:
H = 0 if any mandatory safety, security or authorization gate fails; otherwise H = Hq.

Quality ratios must be stratified by functional, security, integration, performance, recovery, regression and governance tests. Test volume cannot compensate for a failed mandatory control.

## 6. Seven milestone stages

| Stage | Milestone | Minimum acceptance evidence |
|---|---|---|
| S0 Define | M0 Scope | objective, scope, owner, acceptance criteria, risks and constraints |
| S1 Plan | M1 Plan | dependencies, resource envelope, schedule, budget and critical path |
| S2 Build | M2 Build | exact artifact/version, reproducible build and scoped tests |
| S3 Verify | M3 QA | test evidence, defect disposition and independent verification where required |
| S4 Harden | M4 Resilience | security controls, monitoring, recovery and restore evidence |
| S5 Release | M5 Release | exact-head staging acceptance, rollback proof and explicit approval |
| S6 Close | M6 Handover | accountable owner, runbooks, residual risks, audit and retention |

Weighted progress is descriptive only. Completion requires every mandatory gate PASS, zero critical blockers, accepted evidence and the appropriate accountable sign-off. No average can override a failed gate.

## 7. Fail-closed auto-healing

OBSERVE → CLASSIFY → ASSESS IMPACT → CHECK AUTHORIZATION → CONTAIN → SAFE RETRY (bounded) → VERIFY → RESTORE/ROLLBACK → INDEPENDENT CHECK → CLOSE/ESCALATE.

- Preserve evidence before repair.
- Retry only known transient, reversible and authorized operations.
- Enforce attempt, time, concurrency and resource budgets.
- Stop on worsening impact, repeated failure, unknown risk or missing permission.
- Never disable a kill switch, change policy, expand autonomy or self-approve.
- Recovery is not proven until post-repair tests and data-integrity checks pass.

## 8. D01 90-day pilot

One domain, one pilot, one evidence store, one audit trail, one recovery drill and one independent review.

Days 1–30 — Truth and proof:
- Freeze D01 scope and acceptance baseline.
- Register ten cells and their owners/contracts.
- Verify source provenance, freshness, units and permissions.
- Capture reproducible input/output and audit evidence.

Days 31–60 — Operational reality:
- Exercise approved FI-1 through FI-5 scenarios in an isolated test environment.
- Run controlled fault-detection and recovery drills.
- Measure false alarms, recovery time, root cause and regressions.
- Record learning proposals and verify effects before accepting them.

Days 61–90 — Independent assurance:
- Repeat frozen tests against the exact artifact digest.
- Verify audit integrity, authorization boundaries, rollback and restore.
- Calculate lifecycle cost and human attention cost.
- Obtain independent review and record residual risks.

Targets are set only after baseline and test design are approved. No target is represented as achieved.

## 9. Release and authority gates

The metrics library in src/evidence-first-metrics.js is a deterministic calculation helper. It is not a policy enforcement point, identity provider, audit store, scheduler, healing agent or deployment mechanism.

A passing local test suite means only that the covered helper behavior passed. It does not establish live integrations, production controls, pilot success or operational readiness.

The release-gate helper can only return HUMAN_RELEASE_REVIEW_REQUIRED or HOLD; it always returns productionAuthorized: false. Production release remains subject to exact-head CI, trusted identity, independent review, staging acceptance, rollback/restore proof and explicit human approval.

## 10. Current evidence state

- Charter: documented on this feature branch.
- Metric helper: implemented on this feature branch; CI/local execution still required.
- Automated tests: added on this feature branch; not yet run by this action.
- D01 pilot: not started; baseline and owners not established here.
- Independent review: pending.
- Staging acceptance: pending.
- Production: HOLD.

Next evidence-producing action: run the repository's exact-head Node.js 24 CI on this branch, inspect every job and artifact, then request independent review.
