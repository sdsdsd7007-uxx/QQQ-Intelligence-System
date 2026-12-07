# QQQ Operations Toolkit — Read-only MVP

This package is an offline, local prototype for governed QQQ assistance. It adds reusable tool definitions and safety checks without creating another master platform.

## Included capabilities

- Tool registry for research, project planning, integration-health review, relationship reconciliation, evidence audit, strategic scenarios, continuous improvement and approval control.
- Relationship and sync reconciler that compares supplied local/remote snapshots, checks entity and relationship integrity, finds identity/version drift, and produces proposal-only findings.
- Policy evaluator that permits local read-only analysis and simulation only; network access must be explicitly disabled.
- Evidence-record validator for the repository's initial evidence vocabulary.
- Small command-line interface for listing tools, checking an action request, validating evidence JSON and reconciling two supplied snapshots.

## Run

Requires Node.js 24; no third-party packages or network access are needed.

    node tools/qqq-ops-toolkit/cli.js list
    node tools/qqq-ops-toolkit/cli.js policy-check '{"operation":"analyze","mode":"read_only","network":false}'
    node tools/qqq-ops-toolkit/cli.js validate-evidence ./evidence-sample.json
    node tools/qqq-ops-toolkit/cli.js reconcile ./snapshot-comparison.json

The reconciliation input is a JSON object with local and remote snapshots. Each snapshot may contain entities and relationships. Records must carry stable IDs, tenant/scope boundaries, versions, content hashes, timestamps where applicable, evidence status and source references. Test fixtures show the expected structure.

## Safety boundary

- Default-deny for writes, deletes, deployments, permission changes, external messages, purchases, transfers, merges, synchronization and external network access.
- The reconciler only compares supplied snapshots. It does not connect to GitHub, Google Cloud, Supabase or other services and never performs a merge or sync.
- A no-conflict result is not authorization to merge, overwrite or synchronize. Version divergence, ID mismatch, cross-tenant relationships, orphan links and unverified provenance produce HOLD/review findings.
- A policy PASS means only that a request fits this local prototype's read-only/simulation policy. It is not authentication, authorization to an external system, operational acceptance or release approval.
- No secrets, credentials or personal data should be placed in sample files or logs.

## Status

Prototype only: LOCAL / OFFLINE / READ_ONLY / NOT_CONNECTED. Production use is prohibited until security review, identity integration, policy enforcement, tests, staging acceptance, rollback evidence and explicit release approval are complete.

The CI workflow checks the exact event commit and records production readiness as HOLD until the independent gates are satisfied.
