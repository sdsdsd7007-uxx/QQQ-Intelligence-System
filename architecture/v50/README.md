# QQQ V50 reference implementation

**State:** local executable prototype / DESIGN-ONLY / not connected to Supabase or external services.

## What is included

- `model/enterprise-v50.sql`: tenant-scoped PostgreSQL model for strategic nodes/edges, evidence, event records, decisions, approvals, policy versions, agent-job proposals, KPI definitions/observations and scenarios.
- `model/graph-model.json`: six logical graph views projected from the authoritative relational model.
- `events/event-envelope.schema.json` and `events/event-types.json`: versioned event contract and event taxonomy.
- `openapi/v50-control-plane.openapi.json`: API contract served at `/openapi.json`.
- `control-plane/`: local Node.js API, default-deny policy evaluator and proposal-only agent job registry.
- `catalogues/v50-kpi-catalogue.json`: 20 proposed KPI definitions covering V31–V50.
- `catalogues/operating-fitness-scorecard.json`: 11 hard gates and 14 separate KPI dimensions; no default composite score.
- `dashboards/v50-dashboard-spec.json`: seven read-only dashboard specifications.

## Run locally

Requires Node.js 24. From the repository root:

```bash
node architecture/v50/control-plane/server.js
```

The API binds only to `127.0.0.1:8787`.

```bash
curl http://127.0.0.1:8787/autopilots
curl http://127.0.0.1:8787/v1/autopilots
curl http://127.0.0.1:8787/v1/autopilot-maturity
curl http://127.0.0.1:8787/dashboard
curl http://127.0.0.1:8787/health
curl http://127.0.0.1:8787/v1/architecture
curl http://127.0.0.1:8787/v1/roles
curl http://127.0.0.1:8787/v1/scorecard
curl http://127.0.0.1:8787/v1/kpis
curl http://127.0.0.1:8787/v1/dashboards
curl http://127.0.0.1:8787/openapi.json
```

Example recommendation preflight:

```bash
curl -X POST http://127.0.0.1:8787/v1/control/evaluate \
  -H 'content-type: application/json' \
  -d '{
    "action":"recommend",
    "capability":"analysis",
    "actor":"local-reviewer",
    "role_id":"analysis",
    "requested_autonomy":"A1",
    "environment":"local_offline",
    "network":false,
    "tenant_id":"123e4567-e89b-12d3-a456-426614174000",
    "correlation_id":"123e4567-e89b-12d3-a456-426614174001",
    "purpose":"Prepare a recommendation from supplied evidence"
  }'
```

A job request creates a proposal record only. It does not start a worker:

```bash
curl -X POST http://127.0.0.1:8787/v1/agent-jobs \
  -H 'content-type: application/json' \
  -d '{
    "capability":"analysis",
    "purpose":"Review supplied evidence and draft options",
    "actor":"local-reviewer",
    "role_id":"analysis",
    "tenant_id":"123e4567-e89b-12d3-a456-426614174000",
    "correlation_id":"123e4567-e89b-12d3-a456-426614174001",
    "requested_autonomy":"A1",
    "environment":"local_offline",
    "network":false,
    "input_refs":["local-evidence-reference"],
    "idempotency_key":"example-proposal-001"
  }'
```

## Explicit limits

- The local API has no authentication provider. The role ID is checked against the logical agent constitution, but the caller's identity and role claim are not cryptographically authenticated. Loopback binding limits exposure but is not a substitute for identity, authorization or hardened deployment.
- Job proposals are process-memory-only and disappear when the server restarts. No queue, scheduler, worker, tool adapter or external action runner exists.
- The control plane always returns `execution_authorized: false`. It can permit local analysis/recommendation or a bounded isolated-simulation proposal; it cannot authorize A4/A5, production, writes, merges, synchronization, purchases, communications, policy changes or permission changes.
- No database connection exists in this API server. The SQL model is not applied to the connected QQQ staging project.
- KPI baselines, targets and measurements are unset/not connected. The APIs serve definitions, not fabricated dashboard values.
- JSON Schema files are contracts. The dependency-free test suite checks structural invariants; full standards-compliant schema validation should be added to a separately reviewed build before production.
- A passing test suite validates only this local reference implementation, not deployment, identity, RLS policy adequacy, integration acceptance, rollback or production readiness.

## Applying the SQL

Do not apply `model/enterprise-v50.sql` to a shared or production database directly. First validate it on a disposable PostgreSQL 17 database, obtain a SQL/security review, test tenant isolation and migration rollback, then prepare a separate migration with the actual Q identity provider and reviewed least-privilege policies. This reference DDL intentionally creates no API-role grants or RLS policies.

## Strategic autopilots

- `autopilots/autopilot-catalogue.json`: ten operational workflows such as evidence sentinel, KPI steward and scenario lab.
- `autopilots/strategic-autopilot-layer.json`: ten executive-facing copilots: Truth, Knowledge, Principles, Contradictions, Wisdom, Governance, Future Readiness, Risk, Decision Quality and Continuous Improvement. Each reuses the existing operational units; no duplicate services or root systems are created.
- `autopilots/strategic-autopilot-speaker-notes.md`: presenter notes and control explanations for each strategic copilot.
- `autopilots/autopilot-maturity-roadmap.json`: six acceptance-based maturity levels (M0–M5); no calendar dates or achieved levels are assumed.
- `autopilots/autopilot-dashboard.html`: executive autopilot dashboard. Every autopilot starts UNASSESSED; no green status is fabricated.
- `control-plane/autopilot-planner.js`: resolves transitive dependencies, validates unit-specific contexts and policy/role limits, then records a proposal-only plan.

Local API routes include `/autopilots`, `/v1/autopilots`, `/v1/autopilot-maturity`, `/v1/autopilot-speaker-notes`, `/v1/autopilots/plan`, and `/v1/autopilot-plans`.

A plan request must include scoped context for each operational unit in the resolved dependency graph, with evidence references and a unique idempotency key. Missing inputs, blocked dependencies or policy failures produce HOLD. A complete plan is still a proposal; this API has no scheduler or worker.


Example Truth Autopilot request: `autopilots/examples/truth-autopilot-plan.request.json`. The request illustrates the transitive operational dependency closure and uses placeholder IDs only. The planner checks context shape and registered role policy; it does not fetch or verify evidence content. A completed plan is always `PROPOSED_NOT_EXECUTED`, not an executed workflow.
