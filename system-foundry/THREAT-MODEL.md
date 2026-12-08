# System Foundry v0.1 — Lightweight Threat Model

**Status:** Draft engineering review; not an independent security assessment.  
**Scope:** Single-user, offline browser prototype using localStorage and synthetic records only.

## Assets
- Project briefs and outcome definitions.
- Evidence metadata and user-entered status labels.
- Draft proposals and review notes.
- Local event history and exported/imported JSON snapshots.
- Integrity of the prototype's fail-closed scope.

## Trust boundaries
1. Browser UI ↔ browser localStorage: local user can inspect, alter or delete all stored data.
2. JSON import ↔ application state: imported bytes are untrusted and must pass size, schema, record-count, reference and allowed-value checks.
3. User-entered text ↔ rendered UI: text must be inserted as text, never interpreted as HTML.
4. Prototype ↔ external systems: no network/API/connector boundary is implemented; adding one is a new security review and authorization scope.
5. Draft proposal ↔ human decision: a queue entry or local review note is not a trusted approval.

## Threat scenarios and controls
| Threat | Prototype control | Residual risk / required next control |
|---|---|---|
| Confidential data entered accidentally | Warning; classification restricted to PUBLIC_SYNTHETIC | Browser UI cannot prevent a user pasting secrets into free text; operational instruction and later server-side DLP/classification needed |
| Malicious or malformed import | 1 MB limit, schema/record caps, reference checks and allowlisted status values | Browser storage remains user-controlled; add fuzz/property tests and server-side schema validation before multi-user use |
| Stored script injection | Render user values with textContent; no dynamic HTML rendering | Re-test every future UI change; add browser-based XSS regression tests |
| Forged evidence verification | No VERIFIED_BY_REVIEWER selectable status; status labels are explicitly user-entered | No reviewer identity or cryptographic attestation exists; production needs trusted identity and server-side review records |
| Unauthorized release | No release controls or external-action execution; production HOLD | Future release API must enforce identity, scope, quorum and exact commit server-side |
| Audit alteration/deletion | Event history and JSON export available | Local event history is not immutable, authenticated or tamper-evident; never use as production audit evidence |
| Dependency/supply-chain compromise | No runtime dependencies in prototype | Pin and scan dependencies/actions when introducing them; generate SBOM for deployable builds |
| Availability/data loss | JSON export/import | No automatic backup or restore guarantee; verify backups before any cloud persistence |

## Explicit non-goals
No authentication, authorization, multi-user access, cloud storage, external connectors, automated code generation, model execution, production deployment, payment or external messaging.

## Required controls before expanding scope
- Independent security and privacy review.
- Browser-level tests for normal workflows, import abuse cases and injection regression.
- Server-side identity and deny-by-default authorization before multi-user/cloud operation.
- Immutable, access-controlled audit storage before audit evidence is relied upon.
- Data-retention, deletion, backup and restore policies.
- Exact-head CI, staging acceptance, rollback evidence and explicit release approval.

**Decision:** Prototype may be evaluated with synthetic data only. Any move beyond local sandbox scope remains HOLD.
