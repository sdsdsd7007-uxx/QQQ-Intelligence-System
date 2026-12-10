# Strategic Autopilot Operating Runbook

**State:** reference operating procedure / proposal-only / not deployed.  
**Default trigger:** manual proposal request. No cron, scheduler or background worker is configured.

## 1. Strategic autopilots

| Strategic copilot | Reuses operational workflows | Primary output |
|---|---|---|
| Truth | Evidence Sentinel, Relationship Reconciler, KPI Steward, Learning Loop Auditor | Evidence gap and contradiction report |
| Knowledge | Memory Curator, Evidence Sentinel, Relationship Reconciler | Knowledge gap, freshness and reuse proposals |
| Principles | Learning Loop Auditor, Memory Curator, Policy Guardian | Candidate principles with counter-examples |
| Contradictions | Relationship Reconciler, KPI Steward, Policy Guardian, Portfolio Navigator | Contradiction register and owner escalations |
| Wisdom | Portfolio Navigator, Scenario Lab, Resilience Watch, Learning Loop Auditor | Decision trade-off packet |
| Governance | Policy Guardian, Evidence Sentinel, Resilience Watch | Control and approval gap register |
| Future Readiness | Portfolio Navigator, Scenario Lab, KPI Steward, Memory Curator | Capability readiness vector and roadmap |
| Risk | Resilience Watch, Policy Guardian, Evidence Sentinel, Relationship Reconciler | Evidence-linked risk proposals |
| Decision Quality | Learning Loop Auditor, KPI Steward, Value Stream Analyst, Memory Curator | Expected-versus-actual decision review |
| Continuous Improvement | KPI Steward, Policy Guardian, Portfolio Navigator, Learning Loop Auditor, Value Stream Analyst | Evidence-based improvement backlog proposal |

The strategic profiles compose the existing logical workflows. They are not ten new deployed agents or separate services.

## 2. Request contract

Submit a proposal to `POST /v1/autopilots/plan`:

- `strategic_autopilot_id`: one of the ten registered strategic profile IDs.
- `actor`: requester reference. Authentication is not implemented in this local prototype.
- `tenant_id` and `correlation_id`: valid UUIDs.
- `network`: must be boolean `false`.
- `context_by_autopilot`: one context object for every operational unit in the resolved dependency closure, not just the strategic profile's direct root units.
- `idempotency_key`: unique request key. Reuse with identical payload replays the proposal; reuse with different payload returns HOLD.

Every unit context must use precisely the fields listed in that operational autopilot's `required_inputs`. All contexts need `evidence_refs`, `scope_ref`, and `as_of`; other fields such as `snapshot_refs`, `kpi_ids`, `decision_refs`, `outcome_refs`, `portfolio_ref`, `service_refs`, `process_refs`, `memory_refs`, `policy_refs` or `scenario_inputs` are unit-specific.

References are identifiers only. The planner checks shape and policy but does not fetch or verify the referenced evidence.

## 3. Example: Truth Autopilot

This is a structural example using placeholder reference IDs, not real source evidence. For the Truth profile, the dependency closure includes:
- `AP01_EVIDENCE_SENTINEL`
- `AP02_RELATIONSHIP_RECONCILER`
- `AP03_KPI_STEWARD`
- `AP08_LEARNING_LOOP_AUDITOR`

The full request example is in `examples/truth-autopilot-plan.request.json`.

## 4. Plan lifecycle

1. Validate request shape, tenant and correlation identifiers, allowed context-unit IDs and idempotency.
2. Expand the operational dependency graph; unknown nodes and cycles cause HOLD.
3. Validate each unit's required context fields.
4. Evaluate each unit against the registered role, capability, environment and autonomy policy.
5. Hold downstream work when a dependency is held.
6. Record a plan as `PROPOSED_NOT_EXECUTED` only when all tasks pass structural and local policy preflight; otherwise record `HOLD`.
7. Keep all tasks with `execution_authorized=false`, `worker_started=false` and `network_enabled=false`.

A plan marked `PROPOSED_NOT_EXECUTED` means only that the request is structurally complete and passed this local policy preflight. Every task still has `evidence_status=NOT_VERIFIED`; evidence content has not been retrieved, checked or independently reviewed.

## 5. Output and review

Every plan contains:
- strategic and operational autopilot IDs;
- dependency order and task references;
- input fingerprints;
- required input list and policy decision;
- blockers and HOLD reasons;
- evidence state and preflight scope;
- expiry, requester, tenant and correlation IDs;
- explicit absence of execution, workers and network.

A human owner reviews output relevance and evidence. An independent reviewer is required where the materiality or control policy demands it. Changes to approved systems, policies, budgets, resources, external destinations or production require separately authenticated authorization and release controls.

## 6. Stop conditions

Return HOLD and preserve the reason for:
- missing or invalid input fields;
- unknown, cyclic or blocked dependencies;
- tenant/scope ambiguity;
- network being anything other than false;
- capability/role mismatch or autonomy above the registered ceiling;
- stale, contradictory, unverified or out-of-purpose evidence once an evidence checker is connected;
- idempotency key reuse with a changed payload.

Never convert missing data to zero, treat a placeholder reference as verified, or allow an agent to approve its own output.

## 7. Executive dashboard status

The dashboard at `/autopilots` is definition-only. Each profile starts at `UNASSESSED`. It must remain so until sources are connected under approved access, evidence and KPI definitions are validated, owners and reviewers are assigned, and a maturity assessment is independently accepted.

The roadmap M0–M5 is acceptance-based, not date-based. An autopilot does not advance merely because code exists or CI passes.

## 8. Existing limitations

- Plans are held in process memory and disappear on server restart.
- No durable queue, scheduler, worker, database, source connector or external action adapter exists.
- API role identifiers are not authenticated by a trusted identity provider.
- Proposed autopilot metrics are not automatically registered or approved in the canonical QQQ KPI dictionary.
- No live source evidence, operational maturity level, or health colour is inferred.
