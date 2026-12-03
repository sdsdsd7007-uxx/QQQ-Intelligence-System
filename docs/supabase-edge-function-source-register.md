# Supabase Edge Function Source Register

**Project:** QQQ OMEGA X - STAGING  
**Project ref:** `zwtgjmlfojeapihwkkvt`  
**Observed:** 2026-12-03  
**Disposition:** source snapshots only; no deployment performed

## Deployed functions observed

| Function | Deployed version | Status | JWT verification | Deployed bundle fingerprint |
|---|---:|---|---|---|
| qqq-read-api | 7 | ACTIVE | true | `df060570e6fe325defb32408dbb7abc866d2c55769e58e04af1beb7d40dbc8b9` |
| qqq-autopilot-proposals | 3 | ACTIVE | true | `6e8bb8c49c7c1d58cc0b442bc4432c051014e2a3ab413bdc02e1777db81d3a44` |

The source files and Deno import maps in `supabase/functions/` are snapshots retrieved from the active staging deployment. The manifest records the deployed source fingerprint. No function was deployed, modified or restarted by this snapshot operation.

## Observed trust controls

### qqq-read-api v7
- Supabase function-level JWT verification enabled.
- Requires a bearer token and verifies it with `auth.getUser(token)`.
- Rejects anonymous users.
- Uses a server-side service-role environment variable; no key value is stored in this repository.
- Checks tenant UUID, system allowlist and resource allowlist before calling `qqq_read_resource`.
- Uses the database RPC for tenant, identity and system-scope authorization.
- Limits request bodies to 8 KiB.
- Current import is `npm:@supabase/supabase-js@2`, a floating major-version selector. Pin a tested exact version before the next controlled deployment.

### qqq-autopilot-proposals v3
- Supabase function-level JWT verification enabled.
- Verifies bearer tokens with `auth.getUser(token)` and rejects anonymous users.
- Uses the service-role key server-side only; no key value is stored in this repository.
- Reads proposals through `qqq_list_action_proposals` and submits through `qqq_submit_action_proposal`.
- Validates proposal fields, traceability, evidence references, risk tier, permission tier, autonomy mode and decision state.
- Rejects pre-approved action cards. High/critical risk and A4 proposals must remain pending human approval.
- Returns `execution_enabled: false` and states that no action was executed.
- Uses a pinned `npm:@supabase/supabase-js@2.95.0` import.

## Database RPC authorization boundary verified

A live read-only inspection of the current staging database confirmed that these three privileged RPCs are owned by `postgres`, are `SECURITY DEFINER`, set a fixed `search_path = pg_catalog, omega`, and are executable by `service_role` only. Direct EXECUTE for `anon` and `authenticated` was false at the time of inspection:

- `public.qqq_read_resource`
- `public.qqq_list_action_proposals`
- `public.qqq_submit_action_proposal`

The inspected database code enforces active Supabase-subject-to-principal mapping, active and time-valid tenant membership, active system scope and a tenant/system access record. The read RPC has a fixed resource allowlist and tenant filters and caps results at 100. Proposal listing returns only proposals submitted by the mapped principal and caps the requested limit at 50. Proposal intake requires a write-capable role, validates a proposal-only low-autonomy agent policy, rejects pre-approved cards, requires high/critical or A4 items to remain pending human approval, and returns `execution_enabled: false`.

The `omega.tenant_system_access.access_role` CHECK constraint restricts values to OWNER, ADMIN, EDITOR, ANALYST, VIEWER and AUDITOR. This constraint explains why the read RPC's non-null role check is still bounded by the database model.

These observations support the current least-privilege boundary. Preserve fixed search paths and service-role-only EXECUTE. Do not grant direct RPC execution to client roles or expose the service-role key. The new Node authorization policy engine in this PR is not wired into these RPCs; existing database authorization remains the active staging enforcement.

## Important boundaries and next controls

1. These two deployed routes accept only `Q`, `Z`, `QZ`, and `QQQ`. They do not accept `SIN`. Preserve the existing SIN↔QQQ relationship while locating and verifying its actual independent contract; do not infer that this API is the sole integration route.
2. These source snapshots are now version-controlled, but they are not yet Deno-compiled, integration-tested or deployed from this repository.
3. Pin the qqq-read-api Supabase JS dependency to a tested exact version and verify behavior before replacing the deployed function.
4. Add controlled staging tests for missing/invalid/anonymous tokens, tenant mismatch, system mismatch, denied resource, malformed/oversized payloads, unapproved origins, direct RPC denial and no-execution behavior.
5. Keep service-role credentials in Supabase-managed secrets. Never expose them to browser clients or commit them.
6. Align future deployment with GitHub Environment protection, two-person review, release-owner approval, rollback plan and post-deployment acceptance evidence.
7. Any Deno compile or static checks in CI prove only source correctness; only controlled staging runtime tests prove live integration behavior.

## Current status

- Source provenance: VERIFIED against staging deployment metadata at observation time.
- Repository source snapshots: ADDED on the authorization implementation branch.
- Deno compile/test: NOT RUN.
- Live staging integration tests: NOT RUN.
- Runtime policy engine integration: NOT IMPLEMENTED.
- Production deployment: NOT AUTHORIZED.
- Release decision: HOLD.
