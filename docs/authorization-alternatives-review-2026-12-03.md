# QQQ Authorization, Approval and Platform Alternatives Review

**Observed:** 2026-12-03  
**Scope:** GitHub release governance and Supabase staging authorization  
**Disposition:** evidence update only; production remains HOLD  
**Canonical code repository:** `sdsdsd7007-uxx/QQQ-Intelligence-System`

## Executive decision

Do not create another QQQ master repository or a parallel approval platform. Keep the existing QQQ repository and Supabase staging project as the governed baseline. Use GitHub-native repository rules and environment protection for the missing approval boundary. Add human reviewers as least-privilege collaborators before requiring their approvals. Keep all production credentials and production deployment authority outside the current technical CI workflow.

This review does not approve a release, deploy software, or grant any person access.

## 1. Repository identity and consolidation

The connected GitHub account is `sdsdsd7007-uxx`. The inspected repositories include:

| Repository | Observed state | Recommendation |
|---|---|---|
| `sdsdsd7007-uxx/QQQ-Intelligence-System` | Existing QQQ foundation, Node 24 governance tests, active PR work | **Canonical QQQ working repository** |
| `sdsdsd7007-uxx/QQQ-Intelligence-Systems` | Private; no `main` branch, pull requests, release or CI evidence | Do not develop a second master here |
| `sdsdsd7007-uxx/QQQ-Intelligence-` | Public; no `main` branch, PRs, releases or CI evidence | Do not use as a parallel platform |
| `sdsdsd-7007-gmail-com/Chat-gptX` | Separate organization-owned repository with older QQQ/CI work | Preserve as historical/related evidence; do not silently treat it as the canonical QQQ repository |

The canonical repository main branch was observed at `b863d253f51f9ae193367aa069f53714ee5996f3`. Its main branch was not protected and had no required status checks at the time of inspection.

PR #6, `fix(ci): verify exact PR source head and emit valid evidence JSON`, remained open at head `295073c036ca3f7149f24505c86bf1abb4fc1647`. Workflow run `46890318267` completed successfully. The log confirms exact source-head verification, Node.js 24, governance contract tests on the source head and synthetic merge candidate, and evidence artifact upload.

The evidence explicitly records:
- test scope: governance contract tests only;
- application test suite: `NOT_IMPLEMENTED`;
- integration acceptance: `NOT_RUN`;
- independent review: `NOT_VERIFIED`;
- staging acceptance: `NOT_RUN`;
- rollback readiness: `NOT_VERIFIED`;
- production authorization: `false`;
- decision: `HOLD`.

A technical CI PASS must not be relabelled as operational acceptance or release approval.

## 2. Best immediate GitHub approval alternative

### Recommended: native branch protection / repository rules

Use GitHub's native controls on the canonical repository's `main` branch. This is the smallest change that closes the current governance gap without introducing a duplicate platform.

Configure the `main` branch rule or repository ruleset with:

1. Require a pull request before merging.
2. Require **two distinct approving reviewers**. Two review submissions from the same person count as one reviewer, not two independent approvals.
3. Dismiss stale approvals when new commits change the reviewed diff.
4. Require approval of the most recent reviewable push by someone other than the person who pushed it.
5. Require all review conversations to be resolved.
6. Require the exact-head technical CI check and any subsequently implemented application/integration checks.
7. Include administrators in the rule and disallow bypass for routine merges.
8. Disallow force pushes and branch deletion on `main`.

Select the actual check names from GitHub's check list after the relevant workflow has run. Do not guess or type a job name that has not appeared as a check.

GitHub documents that protected branches can enforce review counts, code-owner reviews, required status checks and bypass restrictions. See:
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
- https://docs.github.com/en/rest/branches/branch-protection

### Reviewer eligibility and least privilege

A request to add `s333dA7` as reviewer on PR #6 was attempted and GitHub rejected it: the account is not an eligible collaborator for that repository. The connector's permission lookup showed read-level access, but the actual review-request endpoint refused the request.

The two APPROVED review submissions recorded on PR #2 were both from `s333dA7`; they are not two independent people and must not be counted as two-person separation of duties.

Required owner-side action:
- Invite `s333dA7` as a repository collaborator with **Write** permission, not Admin, only after confirming the person is the intended independent reviewer.
- Add a second distinct reviewer with Write permission for the second approval.
- Confirm each invite has been accepted, then request the reviews again.
- If either person should not receive Write access, use another trusted reviewer who is eligible. Do not bypass the review requirement or count an automated review bot as the independent human approver.

This review did not add collaborators or change repository permissions because the available GitHub connection exposes read operations for repository settings and does not expose collaborator-administration or branch-protection mutation actions.

### Production release approval

Keep PR approval separate from production authorization.

Use a GitHub Environment named `production` with:
- explicitly selected required reviewers;
- deployment restricted to the protected release branch/tag;
- environment-scoped secrets available only to the approved deployment job;
- a separate release-owner authorization record;
- a tested rollback procedure and post-deployment verification.

Do not put production credentials in repository variables, source files, PR workflows or general CI jobs. The current repository has no production application deployment proof, so this environment is a future control boundary, not evidence that production exists or is ready.

### Alternative if team-level governance becomes necessary

If QQQ later needs reviewer teams, organization-wide rulesets and centralized membership lifecycle, consider moving the canonical repository into a managed GitHub Organization. That is a deliberate repository-transfer project: verify ownership, Actions settings, secrets, environments, webhooks, installed apps, collaborator access, release links and integrations before any transfer.

A user-owned repository can use individual reviewers but does not provide organization-team reviewer selection. Do not transfer repositories just to solve the immediate two-reviewer problem.

### Alternatives not recommended now

- A second QQQ repository: increases duplication and creates competing sources of truth.
- A separate custom approval portal: duplicates identity, audit and approval infrastructure before a real requirement exists.
- Treating CodeRabbit or another automated code-review bot as the independent human reviewer: automation can assist review but cannot provide the required separation of duties.
- Using a manual checklist without branch protection: documents the intended process but does not technically prevent a direct merge or push.

## 3. Supabase staging authorization findings

**Project:** `QQQ OMEGA X - STAGING`  
**Project ref:** `zwtgjmlfojeapihwkkvt`  
**Observed platform:** ACTIVE_HEALTHY, PostgreSQL 17.11, region `ap-south-1`

### pg_cron: correct control is schema reachability

The daily assurance job (job ID 1, schedule `0 5 * * *` UTC) was active. Its latest observed run on 2026-12-03 at 05:00 UTC completed successfully.

The inspected `cron.job` and `cron.job_run_details` tables show Supabase-managed PUBLIC grants. A migration named `revoke_public_client_access_from_cron_metadata_v2` was recorded, but the effective PUBLIC grants remained unchanged.

This is consistent with Supabase's current guidance: pg_cron objects are owned and granted by `supabase_admin`; the `postgres` role cannot revoke those extension-managed grants. The correct boundary is schema `USAGE`. Supabase confirms that PUBLIC has no `USAGE` on `cron` by default.

Live checks on this project confirmed:
- `anon` has no `USAGE` on schema `cron`;
- `authenticated` has no `USAGE` on schema `cron`;
- both roles also have no `USAGE` on the custom `omega`, `omega_audit` and `omega_ref` schemas.

Therefore, do not keep adding ineffective REVOKE migrations against Supabase-managed pg_cron objects. Preserve the no-USAGE boundary and re-check it after relevant platform changes. The existing migration is recorded as history but must not be represented as having removed the managed grants.

Supabase reference:
https://supabase.com/kb/troubleshooting/revoking-privileges-on-storage-pg_cron-vault-and-extension-objects-has-no-effect-916576

### Custom-schema RLS and advisor interpretation

The latest project issues report 98 PUBLIC-role policy warnings. Inspection found:
- 95 tenant-isolation policies in `omega`, using `tenant_id = omega.current_tenant_id()`;
- two service-role-only policies in `omega`;
- two PUBLIC-role policies in `omega_audit`;
- no `USAGE` on these custom schemas for `anon` or `authenticated`;
- no direct SELECT privilege on the custom-schema tables for `anon` or `authenticated`.

The warning is a valid reason to retain a documented review and run negative authorization tests. It is not, by itself, proof that the Data API can expose these tables. Test the actual API/JWT paths and tenant isolation before changing policy roles. Do not replace the tenant policies with generic permissive policies to silence the advisor.

Fourteen tables were reported as RLS-enabled without policies. In the inspected state, custom-schema client access was not granted. Treat these as deny-by-default candidates requiring classification, not as a reason to add broad policies.

### Remaining security work

- Leaked-password protection is disabled. Review compatibility and enable it through the Auth settings after the project owner approves the controlled change.
- Run the documented negative tests with controlled staging identities: no token, anonymous token, malformed token, unmapped identity, inactive membership, wrong tenant, wrong system scope, invalid resource, direct RPC attempt and cross-tenant access.
- Keep privileged RPC execution restricted to `service_role`; never expose its key to clients.
- Prioritize the 194 unindexed foreign-key findings using workload and query-plan evidence.
- Do not drop the 53 reported unused indexes without an observation window, dependency review and rollback plan.
- Verify the daily assurance job and its run history continuously; a successful scheduled query does not prove application acceptance.

## 4. Authorization register

| Control | Current state | Required next evidence |
|---|---|---|
| Canonical repository identified | VERIFIED | Keep one source of truth |
| PR #6 exact-head CI | TECHNICAL PASS | Application and integration tests |
| Two distinct eligible reviewers | NOT ESTABLISHED | Two accepted Write collaborators and separate approvals |
| Main branch protection | NOT CONFIGURED | Verified ruleset/branch-protection response |
| Production Environment approval | NOT CONFIGURED / NOT VERIFIED | Required reviewer and branch restrictions |
| Supabase staging health | VERIFIED | Ongoing monitoring |
| pg_cron schema boundary | VERIFIED for anon/authenticated | Repeat after platform changes |
| Supabase custom-schema client USAGE | ABSENT for anon/authenticated | Retain least privilege and test API paths |
| Leaked-password protection | DISABLED | Owner-approved settings change and test |
| Application/integration acceptance | NOT RUN | Reproducible staging results |
| Rollback readiness | NOT VERIFIED | Exercise and retained evidence |
| Production authorization | FALSE | Explicit trusted release-owner approval |

## 5. Execution boundary

This change is an evidence and policy improvement only. It does not:
- add or elevate collaborators;
- enable branch protection or change repository settings;
- change production credentials or deployment permissions;
- approve PR #6 or merge any PR;
- deploy the application;
- assert SIN↔QQQ live integration from this repository alone.

The existing ecosystem boundary remains in force: Q, Z, QZ and QQQ retain their defined responsibilities; SIN remains an existing relationship to preserve and verify, not a newly invented integration; reuse shared identity, evidence, approval and audit foundations rather than creating duplicate master platforms.

**Release decision: HOLD until all required technical, independent-review, operational, rollback and release-owner gates have evidence.**
