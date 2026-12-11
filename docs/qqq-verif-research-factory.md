# QQQ-VERIF: Verification-First Research Factory

**Protocol:** QQQ-OMEGA 11.0.0-DUAL-OMEGA  
**Version:** 1.0.0  
**Status:** DESIGN CONTRACT / REPOSITORY PROTOTYPE / NOT DEPLOYED  
**Default mode:** `cloud_read_only`  
**Maximum autonomous level:** A3, isolated and bounded  
**Production:** HOLD  
**Background jobs:** DISABLED  
**Timezone:** `Africa/Kampala` for local reporting; UTC for canonical event timestamps.

## 1. Purpose and boundary

QQQ-VERIF is a governed research, evaluation and learning capability inside the existing QQQ domain. It is not a new master platform, cloud project, autonomous production service, or source of approval authority.

It turns the improvement loop into a verifiable sequence:

`SCAN → GROUND → FRAME → PROPOSE → SPECIFY → CALIBRATE → EXECUTE → ADVERSARIAL_AUDIT → BLIND_REPLAY → HELDOUT_TRANSFER → CLAIM_AUDIT → SELECT → LEARN → REVALIDATE`

This repository change provides design contracts and a deterministic metadata gate. It does not implement a research agent, run experiments, access Google Cloud, connect Odoo, schedule background work, or prove that any external system is integrated.

## 2. Ownership and federation

| Domain | Owns | QQQ-VERIF relationship |
|---|---|---|
| Q | Identity, permissions, policy, provenance, approvals and audit foundations | Supplies trusted identity and evidence contracts; retains approval authority. |
| Z | Strategic objectives, outcomes, priorities and impact | Supplies mission relevance and accepted outcome definitions. |
| QZ | Interfaces, telemetry, reconciliation and assurance | Supplies contracts, telemetry and cross-system assurance. |
| QQQ | Orchestration, intelligence, learning, analysis and recommendations | Owns research workflow and candidate selection recommendations. |
| SIN (س) | Existing strategic reporting workstream | Preserve the relationship; live connectivity remains NOT_VERIFIED until independently evidenced. |
| SAADA | Bounded execution context | May host an isolated A3 cell only after deployment, identity and isolation evidence exists. |

Reuse logical capabilities. Do not create a second master system or separate engine for each role. Roles in this design are interfaces and duties, not a requirement to deploy autonomous services.

## 3. Separated research duties

| Role | Required duty | Prohibited authority |
|---|---|---|
| Research scout | Identify questions, opportunity gaps and evidence needed to decide whether a question matters. | Cannot set mission priorities, approve spend or expand scope. |
| Candidate proposer | Produce a candidate hypothesis, method, algorithm or harness change. | Cannot write the only verifier or approve its result. |
| Verifier writer | Specify an oracle, score, acceptance criteria and negative controls. | Cannot use the candidate's self-reported score as the sole reference. |
| Kernel calibrator | Test the verifier against known-good, known-bad, boundary and adversarial cases; enforce cost limits. | Cannot waive failed calibration. |
| Sandbox executor | Execute a pinned candidate in a disposable environment and emit raw results. | No production credentials, external writes or unrestricted egress. |
| Adversarial auditor | Search for specification gaming, reward hacking, leakage, prompt injection and evaluator exploits. | Cannot suppress or rewrite failure evidence. |
| Blind re-checker | Re-run the candidate without access to the verifier-writer's conclusions. | Cannot rely on the proposer narrative as proof. |
| Claim auditor | Link each material claim to source evidence, code, run output and reproduction evidence. | Cannot mark an unsupported claim verified. |
| Selector | Compare eligible candidates across quality, cost, safety, robustness and transfer. | Cannot override hard gates or authorize release. |
| Human approver | Accept a specified next-stage or release decision under their authority. | Must be distinct from the author and reviewers; approval is scoped and expiring. |

Distinct role identifiers are a necessary metadata check, not proof of organizational independence. Independent review must also examine reporting lines, information access, tool access and conflicts of interest.

## 4. Mandatory evaluation gates

All ten gates are mandatory for a candidate to become eligible for human review:

1. **Problem validity:** a bounded, relevant problem with measurable outcomes and explicit assumptions.
2. **Evidence quality:** lawful use, lineage, freshness, completeness, independence and data-quality assessment.
3. **Correctness:** reference-oracle, formal or independent correctness checks appropriate to the problem.
4. **Verifier calibration:** known-positive, known-negative, boundary and adversarial test cases.
5. **Adversarial robustness:** documented attempts to game the candidate, verifier, metric or process.
6. **Blind reproduction:** an independent execution path reproduces the material result.
7. **Held-out transfer:** evaluation on a frozen, uncontaminated set not disclosed to the proposer.
8. **Transfer and regression:** checks for capability loss outside the target task.
9. **Cost and safety:** declared budgets, observed usage, isolation, resource ceilings and safety gates.
10. **Claim audit:** material claims are supported by traceable evidence and exact artifacts.

Gate states are `PASS`, `FAIL`, `UNKNOWN` or `NOT_RUN`. Missing, unknown and not-run gates return HOLD. Any failed mandatory gate rejects the candidate for the current evaluation cycle. A rejected candidate may be revised and resubmitted as a new, linked run; the failed record is never overwritten.

A successful metadata gate returns only `READY_FOR_HUMAN_REVIEW`. It does not mean the result is scientifically valid, independently reviewed, approved, deployable or production-ready.

## 5. Run and claim evidence

The machine-readable contracts are:

- [Research run schema](../schemas/qqq-verif-research-run.schema.json)
- [Claim evidence schema](../schemas/qqq-verif-claim-evidence.schema.json)
- [Capability charter](../catalogues/qqq-verif-capability-charter.json)
- [Deterministic gate implementation](../src/qqq-verif-gates.js)
- [Gate tests](../tests/qqq-verif-gates.test.js)

Each run must preserve exact commit, environment, dataset, evaluator and verifier versions; artifact digests; role identifiers; gate results; resource limits and observations; and evidence references.

Each material claim must link to its source evidence, source timestamps, scope, relevant code and run, dataset fingerprint, evaluator, verifier, result artifact, adversarial result, blind reproduction and independent review record.

A SHA-256 digest detects byte-level differences only when the reference digest is protected. A hash chain alone is not tamper-proof against an actor able to rewrite the entire chain. Production CSC-02 must additionally use signed checkpoints, separately controlled signing keys, independent retention and periodic external anchoring. Those operational controls are not implemented by this change.

## 6. Learning without self-confirmation

Preserve six logical stores, reusing the existing platform rather than creating six new services:

1. **Raw evidence vault:** source snapshots, lawful-use metadata, timestamps, access controls and fingerprints.
2. **Derived knowledge and retrieval:** transformations, relationships, corrections, expiry and lineage to source records.
3. **Research run ledger:** every attempt, including failed, rejected, inconclusive and repeated runs.
4. **Harness Gene Bank:** versioned prompts, tools, workflows and evaluator configurations, with measured performance and known failure modes.
5. **Candidate registry:** quarantined algorithms, models and harness candidates with explicit maturity and evaluation status.
6. **Approved baseline registry:** signed, versioned artifacts accepted by authorized human reviewers after required gates.

Do not promote agent-generated claims to ground truth by repetition. Quarantine suspected poisoning, leakage, prompt injection, unlicensed inputs and conflicting labels. Preserve negative results, corrections and superseded baselines. Candidate learning remains offline and isolated; approved baselines change only through a separately authorized release process.

## 7. Autonomy and execution controls

| Level | Allowed capability | Default |
|---|---|---|
| A0 | Observe approved, read-only evidence | Allowed within existing scope |
| A1 | Analyze, classify, correlate and explain | Allowed |
| A2 | Generate hypotheses, plans and recommendations | Allowed |
| A3 | Run bounded, disposable, credential-free experiments | Allowed only in an evidenced isolated sandbox |
| A4 | Prepare or operate staging | Explicit human authorization required |
| A5 | Production writes, policy changes, deployment, external commitments or spending | Explicit scoped authorization and independent release approval required |

QQQ-VERIF cannot increase its autonomy level, budget, permissions, destinations, retention period or approval authority. It cannot self-approve, self-merge, self-deploy, create cloud identities, change IAM, contact new destinations or perform external writes.

The repository prototype has no scheduler or background runner. Continuous operation must not be claimed until an explicitly authorized deployment, scheduler, monitoring and incident-response evidence package exists.

## 8. Portfolio and pilot alignment

| Portfolio item | QQQ-VERIF application | Current evidence position |
|---|---|---|
| PRJ-01 OMEGA Addon Forge | Static analysis, addon tests, access-control checks, module test fixtures and reproducible builds | NOT_VERIFIED |
| PRJ-02 SAADA Vault Federation | Backup integrity, object-version verification, dual-destination reconciliation and restore drills | NOT_VERIFIED |
| PRJ-03 MarketX Kampala Corridor | Source-quality checks, time-series validation, model backtesting, scenario and VaR99 sensitivity | NOT_VERIFIED |
| PRJ-04 Odoo Cloud Sentinel | Allowlisted read-only health checks, bounded telemetry and regression tests | NOT_VERIFIED |
| SP-ODOO-01 FIN | Accounting invariants, reconciliation and access tests | NOT_VERIFIED |
| SP-ODOO-02 SCM | Inventory, procurement, MRP and stock-flow invariants | NOT_VERIFIED |
| SP-ODOO-03 REV | CRM, sales and POS workflow checks | NOT_VERIFIED |
| SP-ODOO-04 FLT | Fleet and logistics event consistency | NOT_VERIFIED |
| SP-ODOO-05 WEB | Website, eCommerce and marketing workflow checks | NOT_VERIFIED |
| SP-ODOO-06 HRM | HR access, payroll boundary and attendance invariants | NOT_VERIFIED |
| SP-ODOO-07 OPS | Project, task and timesheet consistency | NOT_VERIFIED |
| SP-ODOO-08 GOV | Access-control, audit and security regression tests | NOT_VERIFIED |
| SP-ODOO-09 ENG | Core engineering, OWL, build and CI tests | NOT_VERIFIED |
| SP-ODOO-10 REV | Migration and OpenUpgrade validation | NOT_VERIFIED |

The SP-ODOO-10 suffix duplicates the REV shorthand used by revenue. Consider a future governed rename to `SP-ODOO-10-MIG`; do not silently change the canonical identifier until the portfolio owner approves the mapping and historical alias.

For Odoo `/json/2/`, HTTP POST alone does not mean read-only. Use an explicit model/method allowlist, deny mutation methods, least-privilege bot identity, record-rule tests and audit evidence. Do not store tokens or private endpoints in this repository.

## 9. Key performance indicators

Use separate, denominator-defined metrics:

- **Verified Improvement Rate:** accepted, independently reproduced improvements divided by completed candidate evaluations.
- **Replication Success Rate:** independently reproduced material claims divided by claims selected for blind reproduction.
- **Verifier False-Pass Rate:** invalid controls accepted divided by all known-invalid controls evaluated.
- **Verifier False-Reject Rate:** valid controls rejected divided by all known-valid controls evaluated.
- **Specification-Gaming Escape Rate:** adversarial exploits not detected by the gate divided by validated exploit attempts.
- **Claim Evidence Completeness:** material claims with every required evidence link divided by all material claims sampled.
- **Claim Evidence Support Rate:** independently supported material claims divided by material claims audited.
- **Cross-Domain Regression Rate:** eligible runs breaching a pre-registered non-target regression threshold divided by runs with transfer tests.
- **Improvement Cost:** total measured compute and execution cost divided by independently accepted improvements.
- **Memory Contamination Rate:** untrusted or invalid records entering approved memory divided by contamination probes.

Every KPI definition must declare numerator, denominator, units, scope, data source, evaluation window, exclusion rules, uncertainty and owner. Do not publish a percentage when its denominator is zero; return NOT_MEASURABLE.

## 10. Release and acceptance boundary

A later implementation can be considered for A4 only after:

- exact-head CI and the relevant application tests pass;
- schema and catalogue checks pass;
- a real isolated sandbox is evidenced, including identity, filesystem, network and secret boundaries;
- frozen evaluation, held-out controls and verifier calibration are demonstrated;
- adversarial tests and blind reproduction are recorded;
- independent human review is completed by a distinct, authorized reviewer;
- resource and cost limits are tested;
- operational monitoring, incident handling and rollback are tested;
- the staging owner records acceptance.

Production stays HOLD until the exact commit, staging acceptance, rollback proof, trusted authorization and explicit release approval are recorded. This contract does not create any approval.

## 11. Current implementation status

This change adds documentation, JSON schemas, a deterministic fail-closed metadata gate and unit tests. It does not implement the research agents, run a benchmark, validate an Odoo deployment, connect SIN or SAADA, configure GCP, create backups, activate CSC-02 signing/anchoring, or enable background execution.

All external integrations and managed projects remain NOT_VERIFIED until the relevant system produces inspectable evidence. The repository's automated gate may report repository checks only; it must never convert design or metadata completeness into operational acceptance.
