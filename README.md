# QQQ Intelligence System

**Repository status:** foundation work in progress; not production-ready.

QQQ is the governed orchestration, intelligence, learning and recommendation layer within the wider Q / Z / QZ / QQQ / SIN ecosystem. The repository currently establishes architecture, evidence and governance contracts plus a small automated test foundation. It does not yet contain a production QQQ application or prove live integration with external projects.

## Start here

- [Architecture](docs/architecture.md): system boundaries, operating layers, evidence model and improvement loop.
- [Parallel runtime security review](docs/parallel-runtime-security-review.md): production-readiness review of the dual-plane, process/thread pools, ratchet, ledger, telemetry socket and Firecracker launcher.
- [Isolated external connectivity](docs/isolated-external-connectivity.md): deny-by-default VM/microVM connector cells, gateway-only egress, read-only external operations and acceptance evidence.
- [External egress policy contract](policies/external-egress-baseline.json): proposed machine-readable isolation baseline; not enforced infrastructure.
- [Governance and release policy](docs/governance.md): evidence states, separation of duties and release gates.
- [Evidence record schema](schemas/evidence-record.schema.json): initial versioned evidence metadata contract.
- [Governance tests](tests/governance.test.js) and [isolation-boundary tests](tests/isolation-boundary.test.js): dependency-free repository contract checks.


## Autonomous intelligence and learning

- [Bounded self-intelligence and learning](docs/bounded-self-intelligence-and-learning.md) — governed metacognition, offline learning, candidate evaluation and no-self-promotion rules.
- [Governed cognitive orchestration](docs/governed-cognitive-orchestration.md) — evidence-grounded reasoning stages, bounded jobs, metacognitive review and human authorization.
- [Autonomous self-intelligence security operating model](docs/autonomous-self-intelligence-security-operating-model.md) — trust planes, zero-trust controls, security gates, scheduler limits, incident response and maturity evidence.


## Modular intelligence architecture

- [Modular intelligence architecture](docs/modular-intelligence-architecture.md) — bounded modules, contract-first interfaces, dependency governance, automated quality gates and safe self-improvement.
- [Design-only module catalogue](catalogues/qqq-module-catalogue.json) — 26 logical capability modules, all explicitly non-production and without network access.
- [Module manifest schema](schemas/module-manifest.schema.json) — machine-readable contract for capability metadata.


## Mathematical intelligence, sustainability and proactive pilots

- [Portfolio balancing and optimization](docs/portfolio-balancing-and-optimization.md) — hard-gated multi-objective planning, Pareto analysis, resource constraints, sensitivity and accountable decisions.
- [Deterministic formula engine](src/formula-engine.js) and [formula engine tests](tests/formula-engine.test.js) — bounded calculations, independent-evidence checks and weight-sensitivity analysis with explicit HOLD/invalid-input outcomes.

- [Mathematical, sustainability and proactive pilot framework](docs/mathematical-sustainability-proactive-pilot-framework.md) — dimensional correctness, uncertainty, optimization, lifecycle impact, proactive pilot loops and governed child-subproject composition.
- [Proactive pilot catalogue](catalogues/qqq-proactive-pilot-catalogue.json) — eight design-only pilot templates and bounded child-project generation rules.
- [Pilot proposal schema](schemas/proactive-pilot-proposal.schema.json) — machine-readable contract for complete, measurable, owner-assigned pilot proposals.
- [Governed KPI dictionary](catalogues/qqq-kpi-dictionary.json) and [KPI schema](schemas/kpi-definition.schema.json) — versioned numerator/denominator, units, scope, uncertainty and approval contracts.
- [Formula registry](catalogues/qqq-formula-registry.json) and [formula schema](schemas/formula-definition.schema.json) — typed variables, dimensional constraints, assumptions, null handling and test vectors.
- [QQQ Algorithm Intelligence](docs/qqq-algorithm-intelligence.md) — governed algorithm registry overview.
- [Expanded algorithm registry](catalogues/qqq-algorithm-registry.json) — 538 candidate algorithm/method records across 48 families; all remain design-only.
- [Expanded algorithm taxonomy](docs/qqq-algorithm-taxonomy-expansion.md) — family inventory, evaluation requirements, limitations and references.
- [Algorithm registry schema](schemas/algorithm-registry.schema.json) and [registry tests](tests/qqq-algorithm-registry.test.js) — provenance, maturity, evaluation and fail-closed status contracts.

## Run the checks

Requires Node.js 24.

```bash
npm test
```

## Evidence and release discipline

- Design is not implementation; implementation is not execution.
- A successful repository check is not operational acceptance.
- Evidence status and action state are separate fields.
- Independent review must be performed by someone other than the author.
- Production remains HOLD until exact-head CI, application and integration acceptance, independent review, staging validation, rollback evidence, trusted authorization and explicit release approval are recorded.

## Current limitations

This is a foundation baseline, not an application implementation. External connectors, SIN↔QQQ live linkage, data stores, identity enforcement, policy enforcement, staging, production deployment and rollback have not been verified by this repository. The isolated external connectivity files describe a deny-by-default target and testable policy contract only; no VM/microVM, firewall, route, DNS control or egress gateway is deployed or claimed active.


## V50 enterprise self-management and intelligence architecture

- [Strategic Theory V31–V50](docs/strategic-theory-v31-v50.md) — refined concepts, corrected executive scorecard method, governance principles and implementation phases.
- [V50 reference implementation](architecture/v50/README.md) — local executable API and control plane, relational SQL model, event contracts, graph projection, KPI catalogue and dashboard specifications.
- [V50 relational model](architecture/v50/model/enterprise-v50.sql) is proposed DDL only; it has not been applied to staging or production.
- [V50 KPI extension](architecture/v50/catalogues/v50-kpi-catalogue.json) adds 20 proposed V31–V50 definitions without duplicating the existing QQQ KPI master catalogue.

The local V50 API binds to loopback only, stores job proposals in process memory and never executes privileged actions. All targets remain unset and the V50 specification is not production-enabled.


## Strategic autopilot suite (V50)

- [Executive autopilot dashboard](architecture/v50/autopilots/autopilot-dashboard.html) — ten strategic copilots with unassessed status and six-level maturity roadmap.
- [Strategic autopilot profiles](architecture/v50/autopilots/strategic-autopilot-layer.json) — mission, monitors, outputs, KPI proposals, stop conditions and speaker notes.
- [Presenter speaker notes](architecture/v50/autopilots/strategic-autopilot-speaker-notes.md) — notes for each of the ten autopilots.
- [Autopilot maturity roadmap](architecture/v50/autopilots/autopilot-maturity-roadmap.json) — M0–M5 acceptance-based maturity, not calendar deadlines.
- [Dependency-aware planner](architecture/v50/control-plane/autopilot-planner.js) — validates supplied context and local role policy, then creates proposal-only plans; evidence references are not source-verified.

The ten strategic profiles reuse the ten logical operational autopilot workflows. They do not add ten independently deployed agents, separate data stores or autonomous production authority.
