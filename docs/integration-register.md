# QQQ Federated Integration and Evidence Register

**Register version:** 0.1.0  
**Observed:** 2026-12-02  
**Scope:** Connected GitHub, Supabase, Vercel, Notion and Dropbox surfaces inspected through the available authenticated connectors.  
**Decision:** Development may continue in bounded, non-production scope. Production remains **HOLD**.

## 1. Governing rules

- A discovered repository, project, endpoint, schema, function, or document is not by itself proof of a live integration.
- A documented relationship is not a verified connection. A connection is VERIFIED only when both endpoints, identity/authorization, contract, data flow, freshness, error handling, and audit evidence have been tested.
- Never copy secrets, service-role keys, access tokens, or credentials into this register or source control.
- Read-only discovery is not production acceptance.
- Preserve Q / Z / QZ / QQQ / SIN boundaries: Q owns evidence, identity, policy, permissions and audit; Z owns strategic pillars and impact; QZ owns contracts, telemetry, reconciliation and assurance; QQQ owns orchestration, intelligence, learning and recommendations; SIN provides consolidated strategic intelligence.
- Existing SIN↔QQQ relationship is treated as a claimed existing relationship to preserve and reconcile, not as a newly approved integration.

## 2. Evidence vocabulary

- **VERIFIED:** tested against the exact live endpoints with reproducible evidence.
- **REPORTED:** stated in project records or prior discussion but not independently tested.
- **ESTIMATED:** inferred from incomplete observations.
- **STALE:** evidence is older than the agreed freshness window.
- **UNKNOWN:** insufficient evidence.
- **NOT_CONNECTED:** an explicit test confirms no connection.
- Action states: PROPOSED / NOT_RUN / PASS / FAIL / HOLD / BLOCKED / ADOPTED.

## 3. Discovered source inventory

| ID | System / resource | Observed facts | Evidence status | Next verification |
|---|---|---|---|---|
| GH-QQQ-01 | `sdsdsd7007-uxx/QQQ-Intelligence-System` | Public repository; connected GitHub identity reports admin, maintain, push, pull and triage. PR #1 and PR #2 merged. PR #2 received an independent APPROVED review; merge commit `228f866874b37f2e75af668f6c42fa009ebec44c` passed exact-main push CI and emitted a machine-readable evidence artifact. | VERIFIED for repository access and reported CI runs; NOT_VERIFIED for production | Independent review; merge only after review; verify merge-SHA CI and artifact. |
| GH-QQQ-02 | `sdsdsd-7007-gmail-com/Chat-gptX` | Separate legacy repository. Many open PRs, including #67; do not conflate with GH-QQQ-01. | VERIFIED for repository discovery; NOT_VERIFIED for current production integration | Reconcile PR stack, exact branch heads, CI and source ownership before any merge. |
| GH-QQQ-03 | `sdsdsd7007-uxx/QQQ-Intelligence-` | Public repository discovered in installed-repository search; no branches, PRs, issues or root files returned by the current inspection. | UNKNOWN / likely empty or unavailable through current API response | Confirm repository contents and intended role before use. |
| GH-QQQ-04 | `sdsdsd7007-uxx/QQQ-Intelligence-Systems` | Private repository discovered; connected identity reports admin-level repository permissions; no branches, PRs, issues or root files returned by current inspection. | UNKNOWN / likely empty or unavailable through current API response | Confirm contents and intended role; do not assume it is a production system. |
| SB-QQQ-01 | Supabase project `QQQ OMEGA X - STAGING` (`zwtgjmlfojeapihwkkvt`) | ACTIVE_HEALTHY, PostgreSQL 17.11, region ap-south-1. Custom schemas include omega, omega_ref and omega_audit. 24 migrations; two active JWT-protected Edge Functions. Audit confirmed 112/112 tables across omega/omega_ref/omega_audit have RLS and FORCE RLS. Fourteen no-policy tables have no direct SELECT grants for anon/authenticated/service_role and no custom-schema USAGE for those roles; this is deny-by-default, not an instruction to add broad policies. Three public SECURITY DEFINER RPCs are EXECUTE-granted to service_role only; anon/authenticated EXECUTE is false. | VERIFIED for project existence, health, schema inventory and function deployment metadata | Complete security remediation and non-production integration acceptance. |
| SB-QQQ-02 | Supabase data-plane integration records | Counts observed: source_registry 0; system_integration 0; integration_run 0; sync_endpoint 0; sync_channel 0; evidence_item 0; verification_result 0; human_approval 0; omega_audit.change_event 14; qqq_autopilot_health_check 15. | VERIFIED for observed counts at inspection time | Populate only through authorized, validated workflows; do not infer links from empty tables. |
| SB-QQQ-03 | Supabase Edge Function `qqq-read-api` | ACTIVE v7, verify_jwt=true. Code authenticates a user token and calls a tenant/system/resource-scoped RPC. Its accepted system codes are Q, Z, QZ and QQQ; SIN is not in this function's allowlist. | VERIFIED for deployed metadata and code inspection; end-to-end request not run | Test authorized and unauthorized paths with test identities in staging; verify whether SIN is intentionally served through another governed route before extending this API. |
| SB-QQQ-04 | Supabase Edge Function `qqq-autopilot-proposals` | ACTIVE v3, verify_jwt=true. Code validates proposal structure and routes to proposal RPC; visible response states execution is disabled and proposal is stored for review. Its accepted system codes are Q, Z, QZ and QQQ; SIN is not in this function's allowlist. | VERIFIED for deployed metadata and inspected code; end-to-end request not run | Test tenant isolation, role checks, malformed input, replay/idempotency and no-execution guarantee; document the SIN routing boundary. |
| VC-QQQ-01 | Vercel team scope `team_C8dMVjysjhPmqR5VjxCeT7H1` | Deployment listing denied because this connection lacks team authorization. A single-use consent link was generated; user approval is required. | BLOCKED pending user action | User opens and approves the Vercel consent link; then retry project/deployment/domain inventory. |
| NT-QQQ-01 | Notion workspace search | Searches for QQQ/SIN/QZ integration records returned no matches. | UNKNOWN; search did not establish absence of a connection | Ask for exact page/database or search more targeted named records if available. |
| DB-QQQ-01 | Dropbox search | Searches for QQQ/SIN/QZ and integration register material returned zero results. | UNKNOWN; search did not establish absence of a connection | Confirm intended Dropbox folder or exact source filenames. |

## 4. Supabase staging findings

The project is healthy and contains a substantial designed schema, but the presence of schema objects does not establish a complete operational integration. The following important tables had zero rows at inspection time: source_registry, system_integration, integration_run, sync_endpoint, sync_channel, evidence_item, verification_result and human_approval.

Observed Supabase advisor findings (rechecked 2026-12-02):
- Anonymous-role policy warnings: tenant-scoped policies include role PUBLIC; this requires a specific review of auth identity and tenant context, not an assumption of exploitability.
- Leaked password protection disabled.
- RLS enabled with no policies: 14 tables. All 14 currently have no SELECT privileges for anon/authenticated/service_role, and the custom schemas have no USAGE for those roles.
- Unindexed foreign keys: 194.
- Unused indexes: 53.
- Health advisor: no lints at inspection time.
- All 112 inspected tables have RLS enabled and FORCE RLS.
- Three public SECURITY DEFINER RPCs (`qqq_read_resource`, `qqq_submit_action_proposal`, `qqq_list_action_proposals`) are executable by service_role only; anon/authenticated execution is false.

These are findings to triage, not blanket permission to change production settings. Review affected objects, intended access model, workload and rollback before remediation. In particular, do not add broad RLS policies simply to silence the advisor.

## 5. Current cross-project relationship register

| From | To | Relationship claimed / intended | Status |
|---|---|---|---|
| Q | QQQ | Evidence, identity, policy, permissions, approval and audit foundations consumed by orchestration | REPORTED; live contract test NOT_RUN |
| Z | QQQ | Strategic pillars, objectives and impact context | REPORTED; live contract test NOT_RUN |
| QZ | QQQ | Contracts, telemetry, reconciliation and assurance | REPORTED; live contract test NOT_RUN |
| SIN | QQQ | Existing strategic-intelligence relationship to preserve and reconcile | REPORTED; live data-flow and authorization NOT_VERIFIED. The two inspected Supabase Edge Function allowlists omit SIN. |
| QQQ | Supabase staging | QQQ read API and proposal intake functions | VERIFIED for deployment; end-to-end integration NOT_RUN |
| QQQ | Vercel | Hosting/deployment relationship | UNKNOWN; team consent pending |
| QQQ | Notion | Knowledge/documentation source | UNKNOWN |
| QQQ | Dropbox | File/evidence source | UNKNOWN |
| Legacy Chat-gptX | Current QQQ repository | Historical development relationship | REPORTED; no automatic code synchronization assumed |

## 6. Required acceptance proof for every integration

A connection may move to VERIFIED only when the evidence bundle contains:
1. Source and destination identifiers, owner, environment and version.
2. Interface/data contract and schema version.
3. Authentication principal, least-privilege permissions and authorization test results.
4. Successful test in both directions where bidirectional flow is intended.
5. Correlation/request IDs, timestamps, audit records and data lineage.
6. Freshness, retry, idempotency, duplicate handling, timeout and failure-path tests.
7. Reconciliation result and before/after KPI baseline.
8. Independent reviewer and documented human decision.
9. Rollback or disable procedure tested in staging.

## 7. Next actions

1. Obtain independent review of PR #2; do not self-approve.
2. Approve the Vercel team consent request, then inventory projects, deployments, domains, environment names and Git links. Never export secret values.
3. Investigate Supabase advisor warnings and verify RLS policies and tenant isolation; remediate only with reviewed migrations and tests.
4. Run staging-only contract tests for both Supabase Edge Functions, including negative authorization tests.
5. Reconcile the legacy Chat-gptX PR stack with the current QQQ repository; no bulk merge.
6. Identify the exact SIN source page/repository/service and verify its existing link to QQQ from both endpoints.
7. Populate the integration register from test evidence, not from architecture claims.
8. Keep production authorization false until all gates pass.

## 8. Current release decision

**Repository foundation:** PR #2 merged after independent approval; exact-main CI PASS on merge commit `228f866874b37f2e75af668f6c42fa009ebec44c`; evidence artifact emitted.  
**Supabase staging:** ACTIVE_HEALTHY; 112/112 tables have RLS + FORCE RLS; 14 no-policy tables have no direct anon/authenticated/service_role SELECT grants; SECURITY DEFINER RPCs are service_role-only; end-to-end acceptance NOT_RUN. Security/performance findings tracked in Issue #4.  
**Vercel:** BLOCKED pending team consent.  
**Notion / Dropbox:** UNKNOWN after searches returned no matches.  
**Q/Z/QZ/SIN live links:** NOT_VERIFIED.  
**Independent review:** APPROVED for PR #2 by reviewer `s333dA7` (distinct from PR author).  
**Production:** HOLD.
