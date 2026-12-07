# QQQ Governance Rules Engine v1.0.1

## Purpose
A deterministic, fail-closed evaluator for the QQQ governance baseline. It converts the rules into 24 individually traceable checks and returns PASS/HOLD findings with a concise decision summary.

## Rule families
- Evidence: completeness, provenance, verification status, freshness, and UNKNOWN handling.
- Governance: owner, version, history, and explicit permissions.
- Separation of duties: author, reviewer and release approver must be three distinct identities; reviewer and release-approver identity verification are explicit requirements.
- Integrity and testing: exact commit SHA and exact-head test evidence.
- Operations and resilience: integration acceptance, staging acceptance, and rollback proof.
- Security and release: trusted identity, scoped authorization, explicit release approval, and production-action guard.
- Architecture: Strategic/Conceptual/Tactical layer, hierarchy path, and no duplicate master platform.
- Change control and autonomy: design/execution separation, no test-to-integration inflation, and no automation self-approval.

## Interface
`const { evaluate, RULES } = require('./src/governance-rules-engine');`
`evaluate(context)` returns:
- `decision`: HOLD or ELIGIBLE_FOR_HUMAN_RELEASE_REVIEW
- per-rule findings with rule ID, group, severity, status, and rationale
- `production_authorized: false` unconditionally

## Fail-closed semantics
Missing, malformed, stale, contradictory, or unverified inputs produce HOLD. Evidence status and action status remain separate. A test pass is not integration acceptance. Design is not execution. A limited test is not full acceptance. Unknown metrics are never silently converted to zero or PASS.

## Safety boundary
This engine is read-only and has no network, database, secrets, identity-provider, merge, deployment, scheduler, or execution capability. It evaluates caller-supplied context; it does not independently authenticate that context. A clean result means eligible for a separate human release review, never production approval.

## Run tests
`npm test`
