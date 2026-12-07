# QQQ Operations Toolkit — Read-only MVP

This package is an offline, local prototype for governed QQQ assistance. It adds reusable tool definitions and safety checks without creating another master platform.

## Included capabilities

- Tool registry for research, project planning, integration-health review, evidence audit, strategic scenarios, continuous improvement and approval control.
- Policy evaluator that permits local read-only analysis and simulation only.
- Evidence-record validator for the repository's initial evidence vocabulary.
- Small command-line interface for listing tools, checking an action request and validating evidence JSON.

## Run

Requires Node.js 24; no third-party packages or network access are needed.

```bash
node tools/qqq-ops-toolkit/cli.js list
node tools/qqq-ops-toolkit/cli.js policy-check '{"operation":"analyze","mode":"read_only","network":false}'
node tools/qqq-ops-toolkit/cli.js validate-evidence ./evidence-sample.json
```

## Safety boundary

- Default-deny for writes, deletes, deployments, permission changes, external messages, purchases, transfers, merges and external network access.
- The prototype does not connect to GitHub, Google Cloud, Supabase or other services.
- A policy PASS means only that a request fits this local prototype's read-only/simulation policy. It is not authentication, authorization to an external system, operational acceptance or release approval.
- No secrets, credentials or personal data should be placed in sample files or logs.

## Status

Prototype only: LOCAL / OFFLINE / READ_ONLY / NOT_CONNECTED. Production use is prohibited until security review, identity integration, policy enforcement, tests, staging acceptance, rollback evidence and explicit release approval are complete.


The CI workflow checks the pull-request head SHA (not the synthetic merge ref) and records production readiness as HOLD until the independent gates are satisfied.
