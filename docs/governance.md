# QQQ Governance and Release Policy

## Evidence vocabulary

Evidence status:
- `VERIFIED`: independently checked against a traceable source or reproducible test.
- `REPORTED`: asserted by a person or system but not independently checked.
- `ESTIMATED`: derived estimate with method and assumptions recorded.
- `STALE`: previously valid evidence outside its freshness window.
- `UNKNOWN`: status cannot currently be established.
- `NOT_CONNECTED`: required source or integration is not connected.

Action state:
- `PROPOSED`, `NOT_RUN`, `PASS`, `FAIL`, `HOLD`, `BLOCKED`, `ADOPTED`.

These vocabularies are distinct: a reported action is not a verified result, and a passing technical check is not release approval.

## Mandatory record fields

For every material change: record ID, version, owner, source/provenance, timestamp, permissions, tests, expected result, observed result, reviewer, decision and audit history. Missing values must be explicit; never silently infer success.

## Separation of duties

- Authors may implement and submit changes.
- Reviewers must be distinct from the author for changes requiring independent review.
- Release approvers must be explicitly authorized for the relevant environment.
- Automation may gather evidence and recommend a decision; it cannot fabricate human review or authorize production.

## Release gates

1. Scope and requirements accepted.
2. Exact head SHA checked and CI evidence retained.
3. Automated tests discovered and passing.
4. Integration contracts and acceptance tests passing.
5. Independent review completed by a distinct reviewer.
6. Staging deployment and operational acceptance recorded.
7. Rollback procedure tested and evidence retained.
8. Trusted production authorization and release approval recorded.

Any missing, stale, failed or contradictory gate results in HOLD.

## Safety and change control

Use least privilege, pinned third-party actions, protected branches, reviewed changes, secret-free logs, and explicit environment approvals. Do not store credentials or personal secrets in the repository. Do not trigger production actions from an unreviewed change.

## Current baseline

The repository's initial readiness workflow validates repository integrity and emits a machine-readable evidence artifact. It does not test a production application. Application tests, integration acceptance, staging, rollback, independent review and production authorization remain separate requirements until implementation evidence exists.
