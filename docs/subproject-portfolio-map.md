# Q / QZ / QQQ Subproject Portfolio Map

**Catalogue ID:** `QZ-QQQ-SUBPROJECT-PORTFOLIO`  
**Version:** 0.1.0  
**Observed:** 2026-12-07  
**Disposition:** DESIGN_ONLY / PROPOSED  
**Scope:** 20 governed subproject proposals: 8 for Q, 6 for QZ (Q&Z), and 6 for QQQ.

## 1. Purpose and architecture boundary

This catalogue decomposes the existing governed ecosystem into accountable subproject workstreams. It is an overlay on the existing architecture and module catalogue, not a proposal for new master platforms.

- **Q** owns knowledge, evidence provenance, identity, policy, permissions, approvals, privacy and audit foundations.
- **Z** owns strategic pillars, objectives, outcomes and impact. QQQ consumes approved strategic direction; it does not replace Z.
- **QZ / Q&Z** owns interface contracts, integration assurance, telemetry, reconciliation and operational controls.
- **QQQ** owns orchestration, intelligence, learning, analysis and recommendations.
- **SIN (س)** remains an existing strategic-intelligence workstream associated with QQQ. Preserve the documented relationship; do not create a duplicate SIN platform or infer a live runtime connection from architecture records alone.

The 20 entries below are **subproject proposals**, not 20 production services, autonomous agents, deployed projects or approved actions.

## 2. Canonical hierarchy

`Portfolio → Project → Domain → Workstream → Subproject → Work package → Task → Deliverable → Evidence record`

Use one shared identity, evidence, policy and audit foundation. Each subproject receives a stable ID and parent reference; a subproject must not create its own competing master registry, identity provider, policy engine, scheduler or data platform.

## 3. Q — Knowledge, evidence and governance (8 proposals)

| ID | Subproject | Scope and intended outcome | Existing module alignment | Dependencies |
|---|---|---|---|---|
| Q-01 | Knowledge & Reference Library | Governed knowledge assets, reference documents, versioned concepts, search metadata and reusable knowledge links. Outcome: discoverable knowledge with source lineage. | `knowledge.context`, `knowledge.lifecycle` | Q-02, Q-03 |
| Q-02 | Source Registry & Provenance | Source identity, owner, permitted use, capture metadata, freshness, content fingerprint and source-family independence. Outcome: every material claim can be traced to its origin. | `evidence.sources`, `evidence.ingestion`, `governance.audit` | Q-01 |
| Q-03 | Data Catalogue, Ontology & Taxonomy | Canonical entities, domain vocabulary, definitions, units, geographic identifiers, classifications and semantic mappings. Outcome: consistent interpretation across Q, QZ and QQQ. | `knowledge.context`, `quality.integrity` | Q-01, Q-02 |
| Q-04 | Identity, Access & Permissions | Human/service/agent identity mapping, tenant membership, least privilege, role-to-system grants and access review. Outcome: every operation is attributable and scoped. | `governance.identity` | None (foundation) |
| Q-05 | Policy, Law, Standards & Compliance | Versioned policy obligations, standards mapping, data-use conditions, retention rules and approval requirements. Legal interpretations require qualified review. Outcome: policy requirements become testable constraints. | `governance.policy`, `governance.approvals` | Q-04 |
| Q-06 | Evidence Verification, Approval & Audit | Evidence quality review, verification results, decision records, reviewer separation and append-only audit references. Outcome: evidence status is distinct from action status and approval. | `governance.audit`, `governance.approvals`, `evidence.ingestion` | Q-02, Q-05 |
| Q-07 | Research, Lessons & Memory Lifecycle | Research records, findings, lessons learned, reusable patterns, memory expiry and correction workflows. Outcome: learning is attributable, reviewable and reversible. | `knowledge.lifecycle`, `learning.registry`, `knowledge.context` | Q-01, Q-02, Q-06 |
| Q-08 | Privacy, Classification & Retention | Data classification, purpose limitation, minimization, redaction, retention schedules, deletion evidence and privacy review. Outcome: data handling follows approved purpose and retention boundaries. | `governance.policy`, `governance.audit`, `governance.identity` | Q-04, Q-05, Q-06 |

### Q work-package pattern

- **Strategic:** define the trusted-knowledge, evidence-integrity and accountability outcomes.
- **Conceptual:** maintain source, ontology, identity, policy, evidence and retention contracts.
- **Tactical:** implement reviewed registries, verification workflows, access tests, audit references and controlled retention operations.

## 4. QZ / Q&Z — Contracts, integrations and assurance (6 proposals)

| ID | Subproject | Scope and intended outcome | Existing module alignment | Dependencies |
|---|---|---|---|---|
| QZ-01 | API & Interface Contract Registry | Versioned interface specifications, schemas, compatibility rules, ownership, error semantics and contract tests. Outcome: integrations are explicit and change-controlled. | `runtime.gateway`, `quality.integrity` | Q-03, Q-05 |
| QZ-02 | Integration & Synchronization Control | Connector inventory, approved endpoint metadata, sync direction, checkpoints, retry/idempotency rules and failure quarantine. Outcome: controlled and observable data exchange. | `runtime.gateway`, `runtime.scheduler` | Q-04, QZ-01 |
| QZ-03 | Data Lineage & Reconciliation | End-to-end lineage, record matching, duplicate detection, reconciliation rules, conflict queues and provenance links. Outcome: differences are visible and explainable. | `quality.integrity`, `evidence.sources` | Q-02, Q-03, QZ-01, QZ-02 |
| QZ-04 | Telemetry, KPIs & Observability | Service-level objectives, freshness, latency, completeness, failure rates, trace correlation and KPI measurement contracts. Outcome: operational status is evidence-backed. | `operations.telemetry`, `learning.drift` | Q-06, QZ-02, QZ-03 |
| QZ-05 | Integration Security & Acceptance | Identity propagation, authorization checks, tenant isolation, data minimization, semantic read-only validation and positive/negative acceptance tests. Outcome: a connection is not called VERIFIED until both sides pass. | `governance.identity`, `governance.policy`, `runtime.gateway`, `quality.integrity` | Q-04, Q-05, QZ-01, QZ-02 |
| QZ-06 | Release, Incident & Assurance | Change impact, independent review, staging acceptance, incident response, rollback evidence, recovery tests and release decision records. Outcome: controlled transitions between lifecycle gates. | `runtime.release`, `operations.recovery`, `operations.telemetry`, `governance.approvals` | Q-06, QZ-04, QZ-05 |

### QZ work-package pattern

- **Strategic:** define trusted interoperability, service reliability and assurance outcomes.
- **Conceptual:** define contracts, trust boundaries, lineage semantics, telemetry and recovery policies.
- **Tactical:** validate each connector in an isolated environment, execute positive and negative contract tests, reconcile results and retain reviewer evidence.

## 5. QQQ — Intelligence, orchestration and improvement (6 proposals)

| ID | Subproject | Scope and intended outcome | Existing module alignment | Dependencies |
|---|---|---|---|---|
| QQQ-01 | AI Models, Agents & Evaluation | Model/agent inventory, intended-use boundaries, prompt and model evaluation, candidate comparison, safety tests and lifecycle records. Outcome: model use is bounded and measurable. | `intelligence.specialists`, `learning.evaluation`, `runtime.sandbox`, `operations.capacity` | Q-04, Q-05, Q-08, QZ-05 |
| QQQ-02 | Intelligent Orchestration & Automation | Task routing, workflow planning, specialist coordination, queue limits, idempotency, scheduling proposals and human approval handoffs. Outcome: work is coordinated without bypassing policy. | `intelligence.router`, `intelligence.coordinator`, `runtime.scheduler` | Q-04, Q-05, QZ-01, QZ-05 |
| QQQ-03 | Multisource Research & Domain Intelligence | Approved-source discovery, evidence synthesis, domain assessments, contradiction analysis, knowledge graphs and confidence labels. Outcome: reproducible intelligence products with traceable claims. | `intelligence.hypothesis`, `evidence.sources`, `knowledge.context`, `evidence.ingestion` | Q-01, Q-02, Q-03, Q-06, QZ-03 |
| QQQ-04 | Scenario, Risk, Forecasting & Foresight | Assumption registers, scenario design, forecast calibration, risk/opportunity assessment, sensitivity analysis and early-warning candidates. Outcome: decision-makers see ranges, assumptions and uncertainty. | `intelligence.forecast`, `intelligence.hypothesis`, `learning.drift` | Q-02, Q-03, QZ-03, QZ-04 |
| QQQ-05 | Decision & Recommendation Intelligence | Alternatives, decision evidence, expected outcomes, value-of-information analysis, recommendation rationale, dissent and expiry/review triggers. Outcome: advisory recommendations are transparent and challengeable. | `intelligence.decision`, `governance.approvals`, `learning.meta` | Q-05, Q-06, QZ-04, QZ-05 |
| QQQ-06 | Continuous Learning, Simulation, Optimization & Value | Offline simulations, bounded formula evaluation, sensitivity/Pareto analysis, outcome tracking, model drift response and lessons-to-improvement loops. Outcome: improvement is measured before any proposal is promoted. | `learning.meta`, `learning.drift`, `learning.evaluation`, `operations.capacity`, `runtime.sandbox` | Q-06, Q-07, Q-08, QZ-03, QZ-04, QZ-06 |

### QQQ work-package pattern

- **Strategic:** consume approved Z outcomes and portfolio constraints; report expected value, risk and learning.
- **Conceptual:** maintain model, agent, workflow, formula, scenario and decision contracts with explicit uncertainty.
- **Tactical:** run offline or isolated tests, generate proposals, measure results and route material decisions to authorized humans.

## 6. Shared controls for every subproject

Each subproject package must contain:

1. Stable subproject ID, parent ID, version and lifecycle state.
2. Purpose, problem statement, strategic outcome and scope exclusions.
3. Named domain owner; until assigned, use `UNASSIGNED`.
4. Independent reviewer requirement and separation-of-duties evidence.
5. Source references, provenance, evidence status and freshness.
6. Interface contracts, data classification and least-privilege permissions.
7. Dependencies, assumptions, risks, threat model and failure behaviour.
8. Strategic, Conceptual and Tactical work packages.
9. KPI definitions with numerator, denominator, unit, population, boundary, period, baseline, target and missing-data semantics.
10. Acceptance tests, negative tests, rollback/stop conditions and decision expiry.
11. Audit trail, reviewer decision and evidence links.

### Initial state envelope

All 20 entries begin with:

- `lifecycle_state = DRAFT_PROPOSED`
- `action_state = NOT_RUN`
- `evidence_status = UNKNOWN`
- `owner = UNASSIGNED`
- `independent_reviewer = REQUIRED`
- `execution_authorized = false`
- `autonomy_ceiling = A3`
- `network_requirement = NONE`
- `production_enabled = false`

A proposal does not create permission, budget, external connectivity, procurement, deployment or authority to execute.

## 7. Cross-project dependency and hand-off rules

1. Q publishes trusted sources, identity, policy, classification and evidence references.
2. QZ validates contracts, access paths, data flow, lineage, reconciliation, telemetry and recovery behaviour.
3. QQQ consumes only approved, scoped inputs and returns traceable analysis or proposals.
4. Z retains ownership of strategic pillars, outcome choices and impact direction.
5. Material decisions return through Q governance and QZ assurance before any authorized implementation.
6. SIN remains mapped to the existing QQQ strategic-intelligence relationship. Runtime status must continue to be described as documented/REPORTED until source-to-destination identity, contract and data-flow evidence passes.

## 8. Relationship to existing QQQ catalogues

This proposal deliberately reuses the 26 logical modules in `catalogues/qqq-module-catalogue.json` and the existing proactive-pilot / subproject-composer design. It does not create 20 new engines.

The subproject catalogue is a **portfolio decomposition**, while the module catalogue is a **capability decomposition**. One subproject may use several modules, and a shared module may support multiple subprojects.

Keep the following planning concepts separate:

- The **20 subprojects** here are three-domain proposals (Q: 8, QZ: 6, QQQ: 6).
- QQQ's separate **20 ZP project-record planning envelope** and its 1,000 lifecycle/action slots remain a distinct planning construct, not 20 additional child projects and not deployed actions.
- The existing pilot templates and logical engines remain design assets; they do not imply that pilots, schedulers or autonomous agents are active.

For any future child-project proposal, preserve the existing composer constraints: deterministic IDs, duplicate/overlap checks, bounded decomposition depth and child counts, no permission inheritance expansion, and explicit human activation approval.

## 9. Environment evidence and activation gate

Read-only inspection on 2026-12-07 found:

- The connected Supabase project is labelled **QQQ OMEGA X - STAGING** and the inspected organization record is an **Isolation Test Tenant**.
- The system-scope catalogue contains Q, Z, QZ and QQQ as ACTIVE system codes.
- The inspected tenant has an active ADMIN membership and an active ADMIN grant for QQQ only; Q and QZ access grants were not found in that tenant.
- A planned QQQ portfolio root entity exists, but the corresponding portfolio/program/project/task subtype records were not populated at inspection time.
- The SIN relationship is documented in repository history, but a live authenticated SIN runtime connection is not verified by the inspected staging routes.

Therefore this document does **not** create or activate database entities. Do not instantiate the Q and QZ subprojects in the QQQ isolation-test tenant. Before any environment writes, identify the authoritative Q, QZ and QQQ environments, verify each tenant and owner, confirm least-privilege grants, obtain the appropriate authorization, and run the approved staging acceptance path.

## 10. Acceptance gates

A subproject may move from proposal to an instantiated planning record only when:

1. Parent project and domain ownership are verified.
2. The target environment and tenant are confirmed as authoritative for that subproject.
3. The owner, reviewer, purpose, scope and dependencies are recorded.
4. Required system access and permissions are independently verified.
5. The evidence and KPI contracts are complete.
6. The creation operation is reviewed, idempotent and auditable.

A subproject may move beyond planning only through separate tests, review and approval. Any missing or contradictory mandatory evidence results in HOLD.

**Current decision: PROPOSED / NOT RUN / EXECUTION AUTHORIZATION FALSE / PRODUCTION HOLD.**


## 11. Dependency graph integrity

The machine-readable catalogue uses prerequisite-only dependency edges. The graph is required to be acyclic; shared capabilities are represented through module alignment rather than reverse prerequisite edges. Automated tests include a cycle-detection check.
