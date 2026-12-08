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

## Run the checks

Requires Node.js 24.

```bash
npm test
```

## Continuous exploration and innovation

- [Continuous exploration and innovation plan](docs/continuous-exploration-and-innovation-plan.md) — evidence-led discovery, technology and social-impact research, standards evaluation, partnership due diligence, triage and gated roadmap.
- [QQQ innovation backlog](catalogues/qqq-innovation-backlog.json) — 22 prioritized opportunities with dependencies, acceptance criteria and governance constraints.
- [Innovation portfolio engine](src/innovation-portfolio-engine.js) and [engine tests](tests/innovation-portfolio-engine.test.js) — deterministic weighted scoring, fail-closed hard gates, catalogue validation and module-alignment checks.
- [Technology and standards radar](catalogues/qqq-technology-standards-radar.json) — 12 tracked protocols, projects and engineering practices with source links, fit, risks and adoption dispositions.
- [Technology radar tests](tests/technology-radar.test.js) and [workflow security tests](tests/workflow-security.test.js) — validate source linkage, governance invariants, pinned actions and minimal workflow permissions.
- [Capability coverage map](catalogues/qqq-capability-coverage.json) and [coverage review](docs/qqq-capability-coverage-review.md) — static crosswalk identifying mapped, partial and missing capabilities.
- [Innovation backlog schema](schemas/innovation-backlog.schema.json) — machine-readable validation contract for scoring, ownership, opportunity records and fail-closed governance.
- [Innovation portfolio engine specification](docs/innovation-portfolio-engine.md) — function contracts, decision bands and sandbox-only safety boundaries.
- [Capability reuse and gap analysis](docs/capability-reuse-and-gap-analysis.md) — maps proposed opportunities to the 26-module catalogue and prevents unnecessary new engines.
- [Capability reuse map](catalogues/qqq-capability-reuse-map.json) — machine-readable opportunity-to-module mapping.

## Distributed resource wisdom and S03-S04 intelligence

- [Distributed resource wisdom and S03-S04 architecture](docs/distributed-resource-and-s03-s04-intelligence.md) — federated node allocation, S03 global intelligence language, S04 sleep-by-default, evidence transfer and strategic wisdom.
- [S03 signal language schema](schemas/s03-signal-language.schema.json) — typed signals, semantic kinds, relations, evidence and confidence.
- [Distributed resource wisdom policy](policies/qqq-distributed-resource-wisdom.json) — event-driven allocation, all-to-all contract semantics, connectivity and measurement.
- [AUTO-1 to AUTO-15 catalogue](catalogues/qqq-auto-1-to-15.json) — governed logical responsibilities, not always-on agents.
- [S03-S04 bridge](src/s03_s04_bridge.py) and [SQLite schema](db/s03_s04_bridge_v1.sql) — local, offline, idempotent evidence transfer queue; it does not run S04.
- [S03-S04 bridge tests](tests/test_s03_s04_bridge.py) — threshold, idempotency, conflict and semantic-preservation tests.

## Evidence and release discipline

- Design is not implementation; implementation is not execution.
- A successful repository check is not operational acceptance.
- Evidence status and action state are separate fields.
- Independent review must be performed by someone other than the author.
- Production remains HOLD until exact-head CI, application and integration acceptance, independent review, staging validation, rollback evidence, trusted authorization and explicit release approval are recorded.

## Current limitations

This is a foundation baseline, not an application implementation. External connectors, SIN↔QQQ live linkage, data stores, identity enforcement, policy enforcement, staging, production deployment and rollback have not been verified by this repository. The isolated external connectivity files describe a deny-by-default target and testable policy contract only; no VM/microVM, firewall, route, DNS control or egress gateway is deployed or claimed active.


## QQQ Omega API prototype

- [OpenAPI 3.1 contract](openapi/qqq-omega.openapi.yaml) — objectives, KPIs, evidence, AUTO-11–15 advisory routes, wisdom, governance and proposed decisions.
- [FastAPI prototype](omega_api/main.py) — short-lived JWT bearer authentication, role checks and tenant-scoped in-memory resource routes.
- [PostgreSQL schema](db/migrations/0001_qqq_omega_core.sql) — relational constraints, tenant row-level security and audit events.
- [Alembic migration](alembic/versions/0001_qqq_omega_core.py) and [migration configuration](alembic.ini).
- [pytest coverage](tests/test_omega_api.py) and [Python assurance workflow](.github/workflows/qqq-omega-python.yml).

The API currently uses ephemeral in-memory storage and demonstration identities; it is not connected to PostgreSQL or a production identity provider. The SQL migration is a separate database foundation. Execution remains disabled and Production HOLD.


## QQQ Omega Algorithm Mesh and REC

- [Algorithm Mesh and REC architecture](docs/qqq-omega-algorithm-mesh-rec.md) — shared algorithm capability layer for AUTO-1 through AUTO-15, event-driven activation, REC scoring and governance boundaries.
- [AUTO-1 to AUTO-15 algorithm bindings](catalogues/qqq-auto-1-to-15.json) — engine-by-engine algorithm capabilities and shared REC.
- [Algorithm Mesh registry](catalogues/qqq-omega-algorithm-mesh.json) — event types, lifecycle and selector catalogue.
- [Trust and risk indicators](catalogues/qqq-trust-risk-indicators.json) — ten proposed indicators with formulas, targets and thresholds; unmeasured values remain UNKNOWN.
- [Algorithm selector prototype](qqq_omega/algorithm_mesh.py) — deterministic event classification, lazy capability selection and advisory REC scoring; no algorithm workers or execution are started.
- [Algorithm Mesh SQL migration](db/migrations/0002_qqq_algorithm_mesh.sql) — tenant-scoped dispatch, recommendation and trust/risk observation tables with RLS.

API routes: `POST /algorithm-mesh/dispatch`, `GET /algorithm-mesh/engines`, `POST /recommendations/evaluate`, and `GET /trust-risk/indicators`.

The selector is a prototype, not a production algorithm runtime. Listed algorithms are capabilities to be implemented behind separately tested adapters. API persistence remains in-memory until PostgreSQL integration is completed. Execution authorization remains false and Production HOLD.


## QQQ OMEGA-X — Federated Governance, Wisdom and Stewardship

- [OMEGA-X execution architecture](docs/qqq-omega-x-execution-architecture.md) — unified Q/Z/QZ/QQQ/HPIT/MASIA/S03/S04/AUTO/OMEGA boundaries, federated hierarchy, reasoning and pre-execution assurance.
- [OMEGA-X comprehensive roadmap](docs/qqq-omega-x-roadmap.md) — P0-P5 gated delivery sequence, dependencies, workstream ownership and acceptance evidence.
- [OMEGA-X technical specification](docs/qqq-omega-x-technical-spec.md) — identity and authorization protocol, relational model, RLS caveats, event envelope, runtime, APIs, test strategy and release controls.
- [OMEGA-X capability registry](catalogues/qqq-omega-x-capability-registry.json) — OMEGA-Δ/Σ/Ω/Λ/Ψ/Φ/Ξ/∞, AUTO-1..AUTO-40, shared cognitive services and deduplicated algorithm definitions. AUTO-21..25 and AUTO-40 are reserved, not defined or routable.
- [OMEGA-X KPI registry](catalogues/qqq-omega-x-kpi-registry.json) — intelligence calibration, causal validity, unknown detection, independence, reality verification, outcomes, long-horizon benefit and cost metrics. Numeric targets are not set before baselines.
- [OMEGA-X OpenAPI 3.1 contract](openapi/qqq-omega-x.openapi.yaml) — federation, identity context, hierarchy, capability registry, evidence, intelligence, trust, reality, memory, governance, decision assurance and event envelope.
- [OMEGA-X PostgreSQL migration 0003](db/migrations/0003_qqq_omega_x_federated_fabrics.sql) and [Alembic revision](alembic/versions/0003_qqq_omega_x_fabrics.py) — federated identity, membership, hierarchy, capability, evidence, trust, reality, memory and cross-border review tables.
- [OMEGA-X pytest governance tests](tests/test_omega_x_architecture.py) — catalogue, OpenAPI, hierarchy, policy, RLS and migration-contract checks.

The OMEGA-X documents and database/API contracts are an architectural and engineering baseline, not proof of production deployment. PostgreSQL migration 0003 still requires live database execution, RLS validation with non-owner roles, country/jurisdiction backfill and independent review. Production remains HOLD.


## OMEGA META-KERNEL V6 Mobile Intelligence Fabric

- [Mobile Intelligence Fabric specification](docs/omega-mobile-intelligence-fabric.md) — Android/iOS/iPadOS boundaries, mobile identity, universal events, offline queue, Digital Twin, Replay-XN, privacy, risk and acceptance gates.
- [Universal mobile event schema](schemas/omega-mobile-event.schema.json) — CloudEvents-compatible, tenant-scoped mobile event envelope.
- [Mobile Digital Twin schema](schemas/omega-mobile-device-twin.schema.json) — observed, desired, inferred and verified state with freshness and provenance.
- [Mobile capability registry](catalogues/omega-mobile-capability-registry.json) — platform-specific support and OS constraints.
- [Mobile privacy/execution policy](policies/omega-mobile-privacy-execution.json) — default-deny permissions, consent, offline and Replay-XN boundaries.
- [Mobile risk register](catalogues/omega-mobile-risk-register.json) — initial likelihood/impact estimates, owners, mitigations and evidence requirements.
- [Mobile OpenAPI 3.1 contract](openapi/qqq-omega-mobile.openapi.yaml) — tenant-scoped device/event/twin endpoints and proposal-only Replay-XN API.
- [Mobile PostgreSQL migration 0004](db/migrations/0004_omega_mobile_fabric.sql) and [Alembic revision](alembic/versions/0004_omega_mobile_fabric.py) — device, permission, event, observation, twin, sync, recording, replay, checkpoint and verification records.
- [Deterministic mobile contract validators](qqq_omega/mobile_contracts.py) and [mobile fabric tests](tests/test_mobile_fabric.py) — structural and governance checks; no device access or execution.

Mobile deliverables remain reference architecture and test contracts. The migration is not applied, OpenAPI is not served, native Android/iOS apps and device enrollment are not implemented, and production remains HOLD.
