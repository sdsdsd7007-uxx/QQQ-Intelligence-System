# Trusted Identity Context and Mobile Execution Guard Runbook

**Status:** IMPLEMENTED AS A MIGRATION CANDIDATE; NOT DEPLOYED OR OPERATIONALLY ACCEPTED  
**Migration:** `0005_trusted_identity_mobile_guards`  
**Default authorization:** DENY / HOLD

## 1. Security boundary

The previous `app.tenant_id` and `app.principal_id` custom PostgreSQL settings are not identity assertions. PostgreSQL custom GUC values can be set by a SQL session and must never be used as the sole source of tenant identity.

Migration 0005 replaces those accessors with a transaction-bound identity context. The trusted identity service must sign the canonical UTF-8 payload:

```text
key_id|audience|tenant_uuid|principal_uuid|expiry_epoch_microseconds|nonce
```

Use HMAC-SHA256. UUIDs are lowercase canonical UUID strings. Expiry is an integer count of microseconds since the Unix epoch in UTC. Nonces are URL-safe alphanumeric, underscore or hyphen strings of 16–200 characters. They are single-use after the assertion transaction commits. A database rollback also rolls back nonce consumption; therefore the trusted issuer must not reissue a nonce, must maintain its own durable token-issuance/revocation record, and must keep assertions short-lived (maximum five minutes). Assertions expire no later than five minutes after issuance.

The database function verifies:
- active, in-window signing key;
- signature and exact payload;
- assertion expiry and maximum lifetime;
- active principal;
- active, in-window tenant membership;
- nonce uniqueness / replay protection.

A successful assertion is bound to both the PostgreSQL backend PID and current transaction ID. Old GUC values cannot switch the identity. The context ceases to be valid outside the establishing transaction or after expiry. Membership is checked through a private projection maintained by a trigger on `tenant_memberships`, avoiding a forced-RLS self-reference before the context exists. The RLS accessor rechecks the private membership projection, principal status and signing-key status on every access, so membership, principal or key revocation invalidates an already-open transaction context.

## 2. Key provisioning

Do not put signing keys in migrations, source control, CI logs or application-readable tables. A DBA provisions a random secret of at least 32 bytes from an approved secret manager/KMS into `qqq_private.identity_signing_keys`, sets a unique `key_id`, and records validity dates. Rotation requires overlapping validity windows, explicit cutover and revocation evidence.

The migration deliberately creates no key and grants no application role access. This prevents a default/test key from silently becoming a production trust root. If the migration principal cannot bypass forced RLS, existing membership rows are not automatically backfilled; a DBA must perform a reviewed, privileged reconciliation into `qqq_private.identity_membership_status` before enabling application access. Subsequent membership inserts, updates and deletes are synchronized by the database trigger.

## 3. Least-privilege role provisioning

A DBA must identify the real trusted application role and the separate trusted replay-worker role after reviewing the deployment topology. Do not grant these privileges to PUBLIC or untrusted end-user SQL roles.

Illustrative grants (replace role names only after approval):

```sql
GRANT EXECUTE ON FUNCTION public.qqq_set_verified_identity_context(
  text, text, uuid, uuid, timestamptz, text, text
) TO <trusted_app_role>;

GRANT EXECUTE ON FUNCTION public.qqq_mobile_assert_replay_execution(uuid)
TO <trusted_replay_worker_role>;
```

Grant table privileges separately and minimally, only for the approved tables and CRUD operations. Both roles must be non-owner, NOSUPERUSER and NOBYPASSRLS. Do not expose a direct SQL connection to untrusted clients. The application establishes the signed context inside each transaction before accessing tenant-scoped rows.

## 4. Mobile replay execution boundary

The database rejects transition into AUTHORIZED, QUEUED, RUNNING, PAUSED, FAILED, COMPLETED, VERIFYING, VERIFIED or RECONCILED unless explicit authorization metadata is present and the following conditions still hold:
- authorization has not expired;
- requester and approver are distinct, active principals;
- both have active tenant membership;
- source recording remains VALIDATED and eligible;
- source has consent and retention references;
- device remains ENROLLED and ATTESTED/VERIFIED;
- a reviewed, active, unexpired `REPLAY_EXECUTION` permission exists.

The trusted worker must establish its own signed tenant/principal context in the same transaction, then call `public.qqq_mobile_assert_replay_execution(replay_id)` immediately before **each side-effecting execution unit**, not merely when dequeuing a job. It rechecks authorization expiry, principal/membership state, recording eligibility, device identity and permission revocation. If the assertion fails, the worker must stop, persist a non-executing failure/hold outcome through its separately reviewed audit path, and not retry until a fresh authorization is obtained.

A database trigger is not a substitute for a trusted worker boundary or for atomic authorization around an external side effect. External side effects must be idempotent and carry the authorization reference.

## 5. Required acceptance evidence

Before staging:
1. Provision keys via approved secret manager; verify rotation and revocation.
2. Verify the real app role cannot read key material or write identity-context tables.
3. Prove the app role cannot forge identity with GUCs, arbitrary tenant/principal IDs, malformed signatures, expired tokens or replayed nonces.
4. Run cross-tenant SELECT/INSERT/UPDATE/DELETE tests on every protected table using non-owner, non-BYPASSRLS roles.
5. Prove the worker stops on expired authorization, revoked membership, revoked permission, changed recording eligibility, invalid consent and revoked device identity.
6. Verify authorization is rechecked before each unit and no external side effect occurs after a failed check.
7. Rehearse key rotation, migration rollback/recovery and incident response in isolated staging.
8. Obtain independent security review and named operational-owner acceptance.

## 6. Non-claims and release gate

The migration and CI tests do not provision real keys, change production roles, establish a trusted identity service, deploy a worker, test an external side effect, or authorize production. The test HMAC key is synthetic and must never be reused outside isolated CI.

Current state remains: implementation candidate only; independent review pending; staging acceptance pending; production **HOLD**; execution authorization **FALSE**.
