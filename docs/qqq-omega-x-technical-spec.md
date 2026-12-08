# QQQ OMEGA-X Technical Specification v1.0

**Specification state:** TECHNICAL CONTRACT / NOT PRODUCTION DEPLOYED  
**Reference implementations:** Algorithm selector prototype and API prototypes remain limited; this specification is the target integration contract.

## 1. System context

OMEGA-X is an architecture composition over Q/Z/QZ/QQQ/HPIT/MASIA/S03/S04 and AUTO logical capabilities. Use a modular monolith or a small number of bounded runtimes initially; do not distribute every capability into a separate service. Split a capability into a deployable service only when isolation, scaling, jurisdictional hosting, reliability or security evidence justifies it.

### Planes
- **Control plane:** identity federation, membership, permission, policy version, capability registry, approvals, release and audit.
- **Evidence plane:** provenance, append-only evidence links, knowledge-graph relationships, trust/reality assessments and memory references.
- **Intelligence plane:** AUTO capabilities, algorithm adapters, OMEGA reasoning/evaluation and REC.
- **Execution plane:** separate bounded action controller, HPIT adapters and outcome verification. Disabled unless Q-authorized.
- **Operations plane:** event inbox, telemetry, cost/power/network accounting, backups, recovery, incident and release records.

No plane may derive authority from another plane's output alone. In particular, intelligence and recommendation responses are not credentials.

## 2. Deployment topology

Initial implementation should be deployable as:
1. API/control service (OIDC resource server, authorization decision point, contract validation);
2. PostgreSQL database (tenant-scoped data, registry, evidence and audit metadata);
3. event inbox/outbox with idempotent worker claim protocol;
4. worker pool or local on-demand process for approved algorithm adapters;
5. object storage or source-system references for large evidence/media content;
6. independent verifier path for trust/reality/outcome proofs;
7. optional HPIT user-mode adapters, disabled by default.

Use separate workload identities and network policies between API, workers, database and object storage. No public database listener. No shared secret across tenants. No kernel or driver dependency. No permanent worker is required for the baseline; workers should scale to zero where the platform supports it.

## 3. Identity and authorization protocol

### Authentication
The API is an OAuth2/OIDC resource server. A trusted issuer signs identity tokens. The resource service validates:
- issuer and audience allow-list;
- signature and key identifier from trusted key set;
- expiry and not-before;
- authenticated subject and subject-to-principal mapping;
- token authorization version / revocation epoch.

The API never accepts a caller-supplied country, tenant, federation or role as proof. Those values are resolved from current membership and policy records after token validation.

### Authorization decision
For every request construct an authorization tuple:

`(principal, action, resource, hierarchy_node, membership, purpose, classification, time, approval_grant, policy_version)`

Permit only when every required element is valid and current. Evaluate exact permission, membership type/ID/status, scope node, purpose, data-classification ceiling, time interval, country/jurisdiction rule, tenant boundary, approval and separation of duties. A parent membership does not automatically authorize all descendants.

Decision results are `PERMIT | DENY | HOLD | REQUEST_MORE_EVIDENCE`, with policy version, reasons and evidence references. For privileged operations record the decision in the audit trail.

### Revocation
Membership and grant revocation takes precedence over cached authorization. Use short TTLs for identity tokens and cache entries; maintain a monotonic authorization version. Sensitive/destructive/financial actions re-check live membership and approval immediately before execution.

### Workload/node identity
A service, model adapter or device gets its own principal and issuer-bound identity. Prefer mTLS or short-lived client credentials with audience restrictions. The node registry is not proof that a node is online, secure or trusted. Hardware attestation is a separate evidence class and not universally available. Offline capabilities must be signed, time-bounded, resource-bounded, action-bounded and checked against revocation before consequential reconciliation.

### RLS security note
The SQL migration uses transaction-local PostgreSQL context as defense in depth. Custom GUC values are not cryptographic assertions: a role able to issue arbitrary SQL can generally set custom variables. The application database role must never be exposed directly to untrusted clients or arbitrary SQL. For higher assurance, use a restricted SECURITY DEFINER context function that verifies a short-lived signed assertion from the trusted authorization service, and deny direct table access outside approved stored procedures/views. The app role must be non-superuser, non-owner and NOBYPASSRLS; use FORCE ROW LEVEL SECURITY. Validate this with live PostgreSQL tests, not static SQL inspection alone.

## 4. Hierarchy semantics

Required sequence:
PLANET → FEDERATION → REGION → COUNTRY → JURISDICTION → TENANT → PORTFOLIO → PROJECT → DOMAIN → WORKSTREAM → SUBPROJECT → COMPONENT → WORK_ITEM.

A hierarchy node has immutable ID, type, parent, key, display label, scope references, lifecycle state, version and provenance. Parent-child type and scope are checked at write time; graph cycles are rejected. Geographic scope is not a substitute for tenant authorization. A cross-country tenant deployment requires an explicit tenant/data-residency design, not one tenant implicitly spanning countries.

Country and jurisdiction catalogues may be populated from a versioned authoritative ISO/jurisdiction reference, but only country codes and labels are registry facts. A legal/policy profile cannot become APPROVED/ACTIVE without an independent review identity and evidence reference. Missing law/policy data fails closed for regulated or cross-border use.

## 5. Relational model and key relationships

Migration 0003 introduces the following groups:

| Group | Tables | Key integrity rule |
|---|---|---|
| Geography | federations, regions, countries, jurisdictions | country→region→federation; policy profile unconfigured by default |
| Tenant scope | tenants extensions | tenant references one country and a jurisdiction belonging to that country; legacy rows require reviewed backfill |
| Identity | principals, external_identity_links | issuer+subject+audience unique; active identity is verified |
| Membership | federation_memberships, country_memberships, tenant_memberships | time-bounded, status-aware, approved by a different principal |
| Permission | role_registry, permission_registry, role_permissions, authorization_grants, approval_grants | explicit permission, hierarchy scope, purpose, classification ceiling and time; no self-approval |
| Hierarchy | hierarchy_nodes | parent type, no cycles, no child escaping its parent scope |
| Registry | capability_registry, capability_dependencies, capability_consumers | stable ID, version, lifecycle, risk, autonomy ceiling, tests, KPIs, resource and network declarations |
| Evidence/graph | object_evidence_links, universal_knowledge_graph_edges | evidence FK includes tenant ID; relationships typed; evidence links append-only |
| Trust/reality | trust_assessments, reality_assessments | assessor/verifier separate from subject/declarer; freshness required |
| Intelligence | intelligence_assessments, wisdom_assessments | confidence/uncertainty bounded; recommendation never sets execution authority |
| Memory | memory_entries, memory_evidence_links | scoped references, content hashes, retention, evidence and tenant-consistent FK |
| Governance/transfer | governance_assessments, cross_border_transfer_reviews | reviewer separation, cross-border default BLOCKED and explicit legal-basis reference |
| Runtime | intelligence_event_inbox | idempotency key, source signature reference, expiry, bounded state machine |

Polymorphic object references (object_type/object_id) are not conventional foreign keys. The application must validate object existence and tenant ownership in a single transaction, or use typed link tables where strict database referential integrity is required. Evidence arrays in API payloads are references; persistence should materialize each relationship into object_evidence_links rather than treating an unvalidated UUID array as proof.

### Migration strategy
- 0001: initial QQQ Omega core.
- 0002: event dispatch and REC metric schema.
- 0003: OMEGA-X federated identity, hierarchy, evidence, trust, reality, memory, capability and event structures.
- Legacy tenant rows may remain unscoped during staged migration, but cannot be considered fully federated until country/jurisdiction backfill and review are complete.
- Alembic downgrade is intentionally blocked for destructive data migrations. Recovery is a reviewed restore/forward-fix plan.
- Offline SQL generation is only a syntax-generation check. Run the migration against an ephemeral PostgreSQL instance, verify catalog constraints, exercise RLS with real roles, and test backup/restore before acceptance.

## 6. Capability registry contract

Each capability uses a stable identifier and versioned manifest:
- identity: capability_id, name, family, type, version, owner;
- usage: consumers, input/output contract, event types, dependencies;
- assurance: risk class, evidence requirements, trust requirements, test refs, KPI refs;
- autonomy: advisory ceiling, execution_authority=false, approval requirements;
- operations: resource budget, network requirement, power/offline compatibility;
- lifecycle: PROPOSED → REGISTERED → VALIDATED → APPROVED → AVAILABLE → DEPRECATED.

The registry has AUTO-1..AUTO-20, AUTO-26..AUTO-39 and explicitly reserved IDs AUTO-21..AUTO-25/AUTO-40. Reserved IDs have no algorithm consumers, cannot be selected and do not count as implementation coverage. Algorithm definitions are deduplicated and can be consumed by multiple engines. OMEGA fabrics and the ten shared cognitive services are capability groups, not independent master platforms.

## 7. Universal intelligence result envelope

Required shape:
- analysis: typed structured object;
- evidence_refs: immutable evidence identifiers;
- assumptions: explicit assumptions;
- confidence and uncertainty: normalized 0..1, with calibration metadata;
- known_limitations and alternative_explanations;
- contradictions and unresolved dissent;
- data_freshness: source time, valid interval and retrieval time;
- model_version, algorithm_version and capability contract version;
- independent_verification: PENDING by default;
- recommendation_status: REVIEW_REQUIRED by default.

Semantic evidence types remain distinct: FACT, OBSERVATION, INFERENCE, HYPOTHESIS, SCENARIO and FORECAST. Never silently promote a hypothesis or model output into a fact.

## 8. OMEGA decision contract V2

Order of assessment:
Objective → Evidence → Systems → Contradictions → Risk → Value → Scenarios → Governance → Trust → Reality → Wisdom → Decision.

The pre-execution assurance gate must evaluate:
- evidence sufficiency, lineage, validity/freshness and classification;
- independent reality proof;
- independent trust, model/source calibration and shared dependency risk;
- material contradictions and dissent;
- risk, consequence, resilience, reversibility and alternatives including WAIT/ASK/DO NOTHING;
- Q-owned policy and OMEGA-Δ governance;
- live identity, membership, role, permission, scope, purpose and time;
- human approval and rollback/recovery readiness.

The API contract returns an assurance disposition only. Execution credentials are minted by a separate Q authority after all gates. Credentials are short-lived, single-use, action/resource/scope-bound and auditable. No intelligence endpoint returns an executable instruction token.

## 9. Event envelope and runtime state

Required event metadata:
event_id, idempotency_key, event_type, source_principal, issuer, issued_at, not_before, expires_at, tenant_id resolved server-side, hierarchy_scope, purpose, classification, payload_ref, payload_hash, signature_ref, correlation_id, causation_id, contract_version.

Runtime:
RECEIVED → AUTHENTICATE → AUTHORIZE → CLASSIFY → SELECT_MINIMUM_CAPABILITIES → RESOURCE_CHECK → QUEUE/EXECUTE_BOUNDED_TASK → VERIFY → STORE_EVIDENCE → RELEASE_RESOURCES → SLEEP.

Any failure enters HOLD, REJECTED or QUARANTINED with reasons and evidence. Retries use idempotency keys and bounded backoff. Non-idempotent actions require a fresh explicit authorization. Offline work can queue, but revocation, expiry and conflict checks occur before any consequential action.

## 10. AUTO runtime complexity bands

| Band | Scope | Typical route |
|---|---|---|
| L0 | Retrieval | validated evidence retrieval |
| L1 | Classification | intent/context/classification |
| L2 | Multi-engine | selected AUTO capabilities + REC |
| L3 | Causal/risk/simulation | OMEGA-Σ capabilities, counterfactual and risk |
| L4 | OMEGA assurance | OMEGA-Δ + Σ + Ω + independent verification |
| L5 | Human-led strategy | human deliberation and explicit human decision |

Escalate on risk, uncertainty, contradiction, rights impact, cross-border scope or irreversible effect. De-escalation requires evidence. The level labels do not confer action authority.

## 11. OpenAPI contract surfaces

The companion OpenAPI 3.1 file defines:
- authenticated identity context and federated membership reads;
- scoped hierarchy node read/proposal;
- capability registry read;
- append-only evidence links;
- universal intelligence assessments;
- trust and reality assessments;
- memory proposals;
- governance review records;
- decision assurance;
- signed/expiring event receipt.

It deliberately has no demo token endpoint and does not pretend a live OIDC issuer is already connected. Deployment must bind issuer, audience, JWKS, TLS, rate limits, request limits, correlation IDs and error policy.

## 12. KPI and observability requirements

The KPI registry defines calibration, causal validity, unknown detection, independent evidence ratio, shared dependency risk, reality verification coverage, contradiction resolution quality, recommendation acceptance quality, verified outcome rate, long-term benefit, cost per verified insight, drift detection latency, evidence freshness, counterfactual quality, decision outcome quality and knowledge reuse validity.

No target is numerically adopted before baseline, owner, source and evaluation protocol are accepted. Denominator zero is NOT_APPLICABLE; absent/stale sources are UNKNOWN.

Required telemetry: request/trace/correlation IDs, policy decisions, denied requests, membership revocation delay, RLS denials, event queue age, retries/quarantine, algorithm selected/loaded, confidence/uncertainty, independent verification, resource/cost/power/network usage, outcome and rollback. Avoid logging raw restricted content or secrets.

## 13. Testing and assurance plan

### Unit and contract tests
- AUTO registry completeness and reserved engine exclusion;
- capability ID deduplication and dependency-cycle validation;
- universal output envelope and evidence semantic separation;
- OpenAPI 3.1 validation and generated contract compatibility;
- event idempotency, expiry, signature failure, replay and invalid scope;
- trust formula bounds, calibration and no self-assessment;
- reality declared/observed/verified separation and freshness;
- governance hard stops and no self-approval.

### Database integration tests (required before acceptance)
- apply 0001→0003 against PostgreSQL;
- assert all PK/FK/unique/check constraints via catalog;
- run as non-owner, non-superuser, NOBYPASSRLS app role;
- prove no tenant context = no tenant rows;
- prove cross-tenant and cross-country reads/writes denied;
- prove country/jurisdiction mismatch rejected;
- prove hierarchy wrong-parent, cycle and scope escape rejected;
- prove cross-border status defaults BLOCKED;
- prove memory/evidence composite tenant FK prevents cross-tenant linkage;
- prove evidence-link update/delete rejected;
- prove unverified or self-verified objects cannot become VERIFIED.

### Security and operational tests
- OIDC issuer/audience/key rotation/expiry/revocation;
- privilege escalation and direct object reference;
- separation of duties and approval replay;
- penetration and rate-limit tests;
- worker isolation, sandbox escape tests, secret isolation;
- event flood, retry storm, cancellation and dead-letter handling;
- offline capability expiry and revocation reconciliation;
- database backup restore and migration recovery;
- failure injection, degraded network and no-power node behavior;
- measured CPU, memory, energy, network, cost and latency.

## 14. Operational acceptance definition

A capability is:
- DESIGNED when a reviewed contract exists;
- IMPLEMENTED when code and configuration are present;
- TESTED when deterministic and applicable integration tests pass;
- VERIFIED when independent evidence confirms its stated behavior;
- APPROVED when accountable authority accepts it;
- RELEASED when the explicit release gate is satisfied;
- OPERATIONAL only when live health and outcome evidence is current.

CI passing proves only the exact tested code and checks. It does not prove a live identity provider, database, node, connector or production service.

## 15. Release controls

Production remains HOLD until exact-head CI, independent human review, trusted identity, live tenant/country RLS acceptance, external integration authorization, security/privacy review, staging acceptance, rollback and backup-restore proof, resource/cost approval, runbook/on-call ownership and explicit release approval are recorded. Main branch and live infrastructure are not changed by this specification.
