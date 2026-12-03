# i0.0 System Foundry v0.1

A local-first, single-user prototype for turning a bounded problem statement into a versioned, evidence-linked proposal and a human approval queue.

## What is implemented
- Project intake with required goal, owner, domain, data classification, measurable success condition and autonomy boundary.
- Local-only persistence using browser `localStorage`; synthetic/example data only.
- Evidence register with source, date, owner, trust label and status.
- Specialist capability registry with explicit input/output contracts and allowed scope.
- Proposal workflow: IDEA → SCOPED → DESIGN_REVIEW → SANDBOX_BUILD → TESTED → INDEPENDENT_REVIEW → STAGING_ACCEPTED → ROLLBACK_VERIFIED → RELEASE_APPROVED → RELEASED.
- Fail-closed guard: a proposal cannot be advanced to RELEASE_APPROVED or RELEASED in this prototype. These states are displayed as controlled future gates only.
- Browser-local event history (bounded to 500 entries), JSON export/import and a visible approval queue.
- No network requests, external connectors, model calls, credentials, production writes or deployment functions.

## Run
Open `index.html` in a modern browser. No install, server, account or internet connection is required. Data stays in that browser profile until exported or cleared. The local event history is not tamper-proof or immutable.

## Safety and limitations
This is a learning prototype, not a production system, identity provider, authorization service, evidence-verification service or secure multi-user application. Browser storage is editable by the local user and is not tamper-proof. The UI's approval labels do not confer real permissions. Do not enter personal, confidential, regulated or secret data.

## Architecture alignment
- **Q:** evidence metadata, provenance fields and audit history.
- **Z:** outcome, success measure and priority framing.
- **QZ:** workflow states, validation, assurance checklist and release gates.
- **QQQ:** capability registry, routing-ready contracts and evaluation notes.
- **SIN:** preserve the documented SIN↔QQQ relationship as an external relationship reference only; no live SIN connection is asserted or invoked.

## Next engineering gates
1. Replace browser-only storage with a reviewed persistence layer only after data classification, identity and threat model are approved.
2. Add schema-versioned migrations and server-side validation.
3. Implement authentication/authorization server-side; deny by default.
4. Add automated unit, integration and browser tests plus exact-head CI.
5. Add independent security/privacy review, staging acceptance, backup/restore and rollback evidence.
6. Keep production HOLD until authorized owners explicitly approve all release gates.
