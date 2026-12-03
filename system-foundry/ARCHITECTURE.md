# System Foundry — Architecture v0.1

## System boundary
A browser-only, single-user, local prototype. All records are synthetic. The application has no network/API layer and cannot execute specialist modules or external actions.

## Logical components
| Component | Responsibility | Current implementation |
|---|---|---|
| Intake | Capture problem, owner, scope, success measure and classification | HTML form + client validation |
| Evidence Registry (Q) | Record provenance metadata and evidence status | Local record list |
| Outcome Map (Z) | Link project to measurable result | Goal + success measure fields |
| Assurance (QZ) | Validate required fields and control workflow transitions | Client-side rules |
| Capability Registry (QQQ) | Describe reusable specialist module contracts | Static local registry |
| Relationship Register | Record existing SIN↔QQQ relationship without asserting runtime connectivity | Documentation metadata |
| Audit | Record user-visible state changes | Browser-local event list |
| Approval Queue | Surface proposals needing a qualified reviewer | Derived local view |

## Data model
- Project: id, title, goal, owner, domain, classification, successMeasure, priority, autonomy, status, createdAt, updatedAt, version.
- Evidence: id, projectId, title, source, sourceDate, owner, trust, status, notes, createdAt.
- Proposal: id, projectId, summary, expectedOutcome, risk, requiredEvidence, status, reviewer, decisionNote, version, createdAt, updatedAt.
- AuditEvent: id, timestamp, actorLabel, action, entityType, entityId, details.
- Capability: id, name, purpose, inputContract, outputContract, allowedScope, autonomyLevel, evaluationStatus.

## State and authorization
Workflow order is explicit. This prototype can record a proposal and queue it for review, but cannot record a release approval or perform a release. A browser-side flag is not an authorization boundary. The local event history is user-editable and is not a trusted audit ledger. A production implementation must enforce every permission server-side using authenticated identity, role and scope checks.

## Trust and threat assumptions
- Local storage can be modified or deleted by the browser user.
- Imported JSON is untrusted; the UI validates basic shape and size before accepting it.
- Text is rendered as text, not interpreted as HTML.
- No secrets, personal data or external content should be entered.
- A future connector must be separately allowlisted, scoped, logged and independently reviewed.
- Any external content used by future AI features must be treated as untrusted input; it cannot grant permissions or override policy.

## Non-goals
Multi-user collaboration, cloud sync, production authorization, automated deployment, payment, external messaging, autonomous account changes, live SIN integration, model training, or self-modifying policy.

## Acceptance gates
See `acceptance-tests.md`. A prototype pass is not production readiness.
