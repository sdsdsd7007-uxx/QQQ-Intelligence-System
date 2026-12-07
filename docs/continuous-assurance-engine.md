# QQQ Continuous Assurance Engine

## Purpose

Run the same read-only technical assurance cycle automatically for every pull request update and every branch push, with an optional manual exact-SHA run.

Workflow: `.github/workflows/qqq-continuous-assurance.yml`

## Trigger policy

- Pull request opened, synchronized, reopened, or marked ready for review.
- Every branch push.
- Manual dispatch with an optional expected commit SHA.

## Execution sequence

1. Check out the exact pull-request head commit or pushed commit.
2. Set up the pinned Node.js major runtime (24).
3. Run the repository's declared `npm test` suite.
4. Run the V50 planner diagnostic when its script exists. Absence is reported as NOT_AVAILABLE, never silently counted as a pass.
5. Verify the checked-out SHA, optional expected SHA, required baseline files and evidence-schema JSON.
6. Emit machine-readable JSON and a human-readable summary, even when a prior check fails.
7. Upload the evidence artifact for 90 days.
8. Fail the technical gate if tests, exact-head verification or an available benchmark fail.

## Security boundaries

- Read-only GitHub token permissions: `contents: read`.
- Third-party actions are pinned to immutable commit SHAs.
- Checkout credentials are not persisted.
- No repository secrets, external credentials, deployment tokens, database writes or network integrations are required by the workflow.
- No merge, deployment, policy change, permission change, or production action is performed.

## Decision semantics

The workflow reports a technical gate independently from release authorization. Production is always recorded as HOLD by this engine. Independent review, integration acceptance, trusted identity, staging, rollback and explicit release approval remain separate human/governed gates.

A green workflow means only that the automated checks present at that exact commit passed. It is not proof of production readiness.

## Activation

This workflow is proposed on a pull request to `main`. GitHub will activate it for repository-wide future events only after the workflow file is accepted and merged into the default branch. Until then, the proposal itself cannot guarantee automatic checks on unrelated branches.
