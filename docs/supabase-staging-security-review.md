# Supabase staging security review

**Project:** QQQ OMEGA X - STAGING  
**Project ref:** `zwtgjmlfojeapihwkkvt`  
**Observed:** 2026-12-02  
**Disposition:** staging only; no production authorization.

## Confirmed controls

| Control | Observation | Assessment |
|---|---|---|
| Project health | ACTIVE_HEALTHY, PostgreSQL 17.11 | Operational platform health only |
| RLS | 112 of 112 tables have RLS enabled and FORCE RLS | Positive baseline |
| No-policy tables | 14 tables; none has direct SELECT privilege for anon, authenticated or service_role; custom schemas have no USAGE for those roles | Deny-by-default currently; document intended access |
| SECURITY DEFINER RPC grants | `qqq_read_resource`, `qqq_submit_action_proposal`, `qqq_list_action_proposals` are executable by service_role only; anon/authenticated EXECUTE is false | Preserve this boundary |
| Edge Functions | `qqq-read-api` v7 and `qqq-autopilot-proposals` v3; both verify JWT | Deployment metadata verified |
| Proposal intake | Code restricts proposals to candidate/needs_evidence/proposed; rejects pre-approved cards; execution_enabled false in list response | Proposal-only design visible in code; runtime acceptance still not run |
| Health advisor | No lints at inspection time | Not equivalent to full application acceptance |

## No-policy tables

The 14 tables flagged by the RLS advisor are:
- `omega.omii_component_catalog`
- `omega.principal`
- `omega.relationship_type`
- `omega.system_scope`
- `omega_ref.component_catalog`
- `omega_ref.country`
- `omega_ref.crypto_standard`
- `omega_ref.domain_catalog`
- `omega_ref.entity_type`
- `omega_ref.global_indicator`
- `omega_ref.global_topic`
- `omega_ref.sector`
- `omega_ref.source_reference`
- `omega_ref.value_principle`

Do not add generic tenant policies to these tables simply to silence an informational advisor. First establish whether each is intentionally private reference/control data and whether any service path requires access.

## RPC and identity boundary

The three privileged RPCs live in the `public` schema and are SECURITY DEFINER with fixed search paths. Their EXECUTE grants are restricted to `service_role`; direct anon/authenticated execution was verified false.

The read RPC checks:
- mapped active principal for the authenticated Supabase subject;
- active tenant and system scope;
- active tenant membership and time validity;
- active per-system access record;
- fixed resource allowlist and tenant predicate.

The Edge Function validates the bearer token using Supabase Auth before forwarding the verified user ID to the service-role RPC. Do not broaden RPC EXECUTE grants or expose the service-role key.

The tenant helper `omega.current_tenant_id()` reads the transaction setting `app.tenant_id`. Any future use of this helper in authorization must prove that the setting is established only by trusted server-side code and cannot be user-controlled.

## Outstanding advisor findings

- Anonymous-role policy warnings exist because tenant-isolation policies are declared for role `public`. Direct table/schema grants for anon/authenticated are absent in the inspected custom schemas; nevertheless, test anonymous JWT behavior and tenant context before clearing the warning.
- Leaked password protection is disabled. Review Auth compatibility and enable through a controlled settings change only after owner confirmation and test plan.
- 194 unindexed foreign keys. Prioritize using query plans, cardinality and workload, then add indexes in reviewed migrations.
- 53 unused indexes. Do not drop without workload observation over a suitable period and dependency checks.
- No health advisor lints at inspection time.

## Integration boundary

The two inspected Edge Functions and three privileged RPCs accept only `Q`, `Z`, `QZ`, `QQQ`. SIN is not accepted by these paths. This is an explicit observed API boundary, not proof that no other SIN integration exists. Preserve the reported SIN↔QQQ relationship while locating and verifying its actual source and contract. Do not add SIN to the allowlist without owner, scope, identity, permission, data-contract and acceptance evidence.

## Staging test plan (NOT RUN)

1. No bearer token -> 401.
2. Anonymous user token -> rejected.
3. Malformed token -> rejected.
4. Valid user with no mapped principal -> 403.
5. Inactive or expired tenant membership -> 403.
6. Wrong tenant / wrong system scope -> 403.
7. Unsupported system code (including SIN on these current routes) -> 400.
8. Unsupported resource -> 400.
9. Malformed JSON -> 400; oversized body -> 413.
10. Unapproved Origin -> 403.
11. Valid mapped user with correct tenant/system role -> only the requested resource, tenant-filtered and capped.
12. Proposal intake with high/critical or A4 risk -> remains pending approval.
13. Pre-approved action card -> rejected.
14. Verify proposal intake does not create execution runs or execute external effects.
15. Direct RPC invocation as anon/authenticated -> permission denied.
16. Cross-tenant read/write attempt -> denied.

These tests require controlled staging test identities and credentials. Do not invent test accounts or place secrets in source control.

## Decision and owners

- Security remediation owner: to be assigned.
- Integration acceptance owner: to be assigned.
- Independent reviewer: to be assigned.
- All runtime tests: NOT RUN.
- Production authorization: FALSE.
- Release decision: HOLD.

Track remediation and acceptance in [Issue #4](../issues/4).