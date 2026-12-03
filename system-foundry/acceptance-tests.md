# System Foundry v0.1 — Acceptance Tests

## Local prototype checks
- [ ] App opens offline with no network dependency.
- [ ] Empty title, goal, owner or success measure is rejected.
- [ ] Project classification defaults to the least permissive option.
- [ ] Unknown assumptions can be explicitly recorded as UNKNOWN.
- [ ] Evidence records require source, date, owner and status metadata.
- [ ] Unverified evidence is not displayed as verified.
- [ ] Proposal creation adds a pending item to the approval queue.
- [ ] Proposal workflow cannot jump over required states.
- [ ] RELEASE_APPROVED and RELEASED are blocked in the prototype.
- [ ] Audit events are generated for create/update/import/export actions.
- [ ] Export produces JSON; import rejects malformed or oversized payloads.
- [ ] Imported strings are rendered as text and do not execute as markup.
- [ ] Clearing local data requires a deliberate confirmation.
- [ ] No personal data, secrets or production credentials are used.

## Automated prototype checks
`node --test tests/system-foundry/*.test.js` checks document structure, required intake fields, inline JavaScript syntax, local-only execution boundaries, safe text rendering, synthetic-data restrictions, import limits and release HOLD. The dedicated workflow runs this suite against the exact pull-request event commit.

## Manual browser acceptance still required
- [ ] Open the HTML file in a supported browser and navigate all five sections.
- [ ] Create a synthetic project; confirm it appears in the register and counters.
- [ ] Attempt confidential classification and external-action autonomy; confirm both are blocked.
- [ ] Add evidence; confirm it remains unverified unless reviewed outside this prototype.
- [ ] Create a proposal; confirm it enters the human review queue.
- [ ] Export and re-import a valid synthetic snapshot.
- [ ] Try malformed JSON, oversized JSON, invalid project references and a forged verified-evidence status; confirm rejection.
- [ ] Confirm no network requests occur during normal use.

These checks are not claimed complete until run and recorded. Static tests do not replace browser, security or independent review.

## Production gate (HOLD)
Required before any production consideration:
1. Exact commit SHA and reproducible build.
2. Server-side identity, least-privilege authorization and deny-by-default tests.
3. Threat model, privacy review and data-retention policy.
4. Unit, integration, browser, dependency, secret and security tests.
5. Independent review by an authorized reviewer.
6. Isolated staging acceptance using synthetic data.
7. Verified backup and restore plus rollback runbook.
8. Owner approval for each external connector and data scope.
9. Explicit release approval recorded against the exact commit.

Any missing evidence, failed check, unresolved critical risk or absent approval means HOLD.
