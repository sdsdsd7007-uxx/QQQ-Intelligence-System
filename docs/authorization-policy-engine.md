# QQQ Authorization Policy Engine

**Version:** 1.0.0  
**Status:** executable policy reference; not yet a deployed authorization service  
**Production decision:** HOLD

## Purpose

Provide a small, dependency-free, fail-closed policy module for QQQ callers. It adds deterministic identity, role, tenant and system-scope checks; reviewer separation-of-duties checks; and signed approval quorum validation for a production-deployment decision.

This is a policy decision point, not an identity provider, credential store, deployment runner or production release system.

## Permission model

| Role | Allowed policy actions |
|---|---|
| reader | READ |
| contributor | READ, PROPOSE |
| reviewer | READ, PROPOSE, REVIEW |
| release_approver | READ, PROPOSE; separate signed production authorization |
| deployment_operator | READ, DEPLOY |
| auditor | READ |
| service_executor | EXECUTE_PROPOSAL only as a verified service identity |

Unknown actions, missing identity claims, inactive identities, and missing tenant/system scope fail closed. There is no universal admin bypass.

Identity must be validated by trusted server middleware. The caller must not derive authorization roles from user-editable profile metadata or accept a `verified` boolean from an untrusted client.

## Production approval quorum

A production deployment decision requires all of the following:
1. A distinct change author.
2. A verified deployment operator.
3. Two different reviewers, each with an active trusted Ed25519 public key.
4. One separate release approver with an active trusted Ed25519 public key.
5. Every reviewer and the release approver must use a different trusted public signing key. The server-side registry must not assign one key to multiple principal identities, and each key must be bound to a separately attested human identity.
6. All signatures bind the same change ID, exact 40-character commit SHA, tenant, system code, production environment and SHA-256 digest of the release evidence package.
6. Approval signatures are valid, unexpired and no more than 24 hours old.
7. The release evidence package was observed within the prior 24 hours and matches the exact commit.
8. Trusted release evidence reports PASS for exact-head CI, application tests, integration acceptance, staging acceptance, rollback verification and security review.

The key registry and release evidence must be obtained server-side from trusted sources. Never accept key material, approver roles, evidence records or approval-verification booleans from a browser request.

The engine returns a policy decision only. Even an allowed result does not execute a deployment.

## Signed approval envelope

See `schemas/approval-record.schema.json`. Sign the canonical JSON representation of `payload` using Ed25519. Canonicalization recursively sorts object keys and preserves array order. Keep private keys in a managed KMS/HSM or equivalent secret-management boundary; only public keys belong in the server-side verification registry.

Approval records are bound to an evidence digest so changes to the evidence package invalidate the previous approval envelope. Approval validity is capped at 24 hours. Release evidence must also be fresh within 24 hours (with a small clock-skew allowance). Re-issue approvals when the commit or evidence changes.

## Integration requirements before production use

- Authenticate users and service identities with a trusted issuer and validate issuer, audience, signature, expiry and session state before calling the policy module.
- Resolve active roles and tenant/system memberships from an authoritative server-side source. Do not trust client-provided role arrays.
- Fetch evidence and the key registry from protected stores, not request payloads.
- Persist every authorization decision and its inputs/versions in an append-only audit system.
- Rate-limit sensitive decisions and alert on repeated denials.
- Test policy behavior in staging with controlled identities and negative tenant-isolation tests.
- Use a deployment adapter that independently checks GitHub Environment approval and deployment restrictions.
- Do not expose service-role credentials or private signing keys to clients or CI jobs that do not need them.

## Test coverage

`npm test` discovers `tests/authorization.test.js` and checks:
- missing/unverified/anonymous identity denial;
- tenant and system scope denial;
- role and action boundaries;
- reviewer/author separation;
- service-only low-risk proposal gate;
- two distinct signed reviewers plus a separate release approver;
- exact commit/evidence digest matching and freshness;
- tampered and expired signature rejection;
- missing release-gate evidence;
- decision-versus-execution separation.

These tests validate this module only. They do not prove that any external identity provider, API gateway, Supabase RLS policy, GitHub ruleset, KMS, deployment system or production integration is correctly configured.

## Current rollout state

- Code and automated tests: implementation candidate; latest exact-head CI status is tracked by PR #8.
- Runtime identity integration: NOT_CONNECTED / NOT_VERIFIED.
- Authoritative key registry: NOT_CONFIGURED.
- Persistent decision audit: NOT_CONNECTED.
- GitHub branch protection and required checks: NOT_CONFIGURED.
- Production Environment reviewers: NOT_CONFIGURED.
- Production deployment: NOT_AUTHORIZED.
