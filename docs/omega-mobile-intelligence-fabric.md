# OMEGA META-KERNEL V6 — Mobile Intelligence Fabric

**Document ID:** OMEGA-MOB-ARCH-001  
**Version:** 0.1.0  
**Status:** PROPOSED / REFERENCE CONTRACTS — NOT A DEPLOYED MOBILE AGENT  
**Scope:** Android, iOS, iPadOS, tablets, wearables and virtual mobile devices.

## 1. Purpose and architecture boundary

The Mobile Intelligence Fabric models enrolled mobile devices as governed infrastructure entities. It reuses Q / Z / QZ / QQQ / OMEGA contracts and does not create another master platform.

- **Q:** device and installation identity, evidence, purpose, consent references, permissions and audit.
- **Z:** strategic objectives and impact definitions.
- **QZ:** mobile contracts, telemetry reconciliation, versioning and assurance.
- **QQQ:** event analysis, routing, recommendations and replay proposals.
- **OMEGA:** policy evaluation, risk governance and independent assurance.
- **META-KERNEL:** constitutional rules and common identity, event, provenance and lifecycle contracts.
- **Mobile adapters:** native Android and Apple implementations. They are platform-specific clients, not privileged universal agents.

The current deliverables are reference schemas, catalogue, policy, SQL migration, Alembic revision, OpenAPI contract, deterministic local validators and tests. No mobile application, MDM enrollment, device connector, cloud service, worker, scheduler or production permission is created by this change.

## 2. Device support model

Supported families are Android phones/tablets/foldables/rugged devices, iPhone, iPad, Wear OS, watchOS, Android Emulator and iOS Simulator. Actual coverage must be recorded against tested model + OS + app version combinations.

The platform capability registry is authoritative for capability status. It differentiates SUPPORTED, SUPPORTED_WITH_PLATFORM_LIMITS, USER_CONSENT_REQUIRED, OS_SCHEDULED, RESTRICTED, NOT_GENERALLY_AVAILABLE and NOT_SUPPORTED. Unknown capability status is never converted to PASS.

### 2.1 Android adapter

Recommended native stack:

- Kotlin and Android SDK; Jetpack Compose for UI.
- Room/SQLite for a local journal and metadata.
- Android Keystore for app-scoped cryptographic keys.
- WorkManager for deferrable durable work.
- Foreground services only for qualifying, user-visible work.
- MediaProjection for user-authorized screen capture.
- CameraX/Camera2 and MediaRecorder/MediaCodec where the feature requires them.
- ConnectivityManager and BatteryManager for supported observations.
- Core ML has no Android role; use a separately evaluated on-device runtime where needed.

Important restrictions: package visibility is filtered; background execution and foreground-service use are restricted; screen capture requires user consent and OS-controlled sessions. No general arbitrary third-party app automation is assumed.

Official references:
- https://developer.android.com/develop/background-work/background-tasks
- https://developer.android.com/develop/background-work/services/foreground-services
- https://developer.android.com/media/grow/media-projection
- https://developer.android.com/privacy-and-security/keystore
- https://developer.android.com/training/package-visibility

### 2.2 Apple iOS / iPadOS adapter

Recommended native stack:

- Swift and SwiftUI.
- Core Data or SQLite for local metadata and queue state.
- Keychain Services for secrets and key references.
- URLSession background transfers for supported transfers.
- BGTaskScheduler for OS-scheduled refresh/processing.
- ReplayKit for supported user-initiated screen/broadcast capture.
- AVFoundation for media capture and transformation.
- Core Motion for supported motion signals.
- Core ML for supported on-device inference.

Important restrictions: iOS does not provide unrestricted continuous background execution or general remote control of other apps. Background tasks are opportunistic and OS-scheduled. ReplayKit and related APIs have platform-specific user and lifecycle requirements.

Official references:
- https://developer.apple.com/documentation/backgroundtasks
- https://developer.apple.com/documentation/replaykit
- https://developer.apple.com/documentation/security/keychain-services
- https://developer.apple.com/documentation/foundation/urlsession
- https://developer.apple.com/documentation/coreml

## 3. Identity, enrollment and revocation

Each device uses a server-issued random device UUID within a tenant. Each app installation gets a separate random installation UUID. Do not use IMEI, serial number, MAC address or advertising ID as a universal permanent identifier.

Enrollment lifecycle:

`DISCOVERED → ENROLLMENT_PENDING → IDENTITY_CHECKED → APPROVED → ENROLLED`

Revocation lifecycle:

`ACTIVE → SUSPENDED → REVOKED`

Revocation blocks new token issuance and future synchronization. It cannot guarantee remote erasure of an offline device; locally queued data must expire and be cryptographically inaccessible under the designed key lifecycle when the device reconnects or app storage is removed.

Device attestation is evidence, not absolute proof of a trustworthy device. Root/jailbreak signals are risk indicators, not definitive authorization decisions.

## 4. Event fabric

Use `schemas/omega-mobile-event.schema.json` as the versioned mobile profile over the existing CloudEvents-compatible event architecture.

The envelope contains:
- event identity, source, type and timestamps;
- tenant, device, installation and platform references;
- environment and correlation/causation identifiers;
- actor, device context, event category and classification;
- payload, provenance and authorization context.

Large audio/video/image/document bytes never belong inside the event envelope. Store the original in authorized local/object storage and put a content reference plus SHA-256 digest in the event or recording registry.

Separate event occurrence time, device observation time, server ingestion time and monotonic device time. Device wall clocks may drift or be reset. Monotonic clocks are meaningful only inside their boot session.

Events are evidence records. The event schema fixes `execution_authorized=false`; a mobile event cannot grant execution.

## 5. Mobile Digital Twin

Use `schemas/omega-mobile-device-twin.schema.json`.

The twin separates:
- **Observed state:** what a supported OS API reported.
- **Desired state:** the approved target or user setting.
- **Inferred state:** a model hypothesis.
- **Verified state:** a state supported by independently reviewed evidence.

Freshness states are FRESH, AGING, STALE and UNKNOWN. A stale observation cannot describe current reality without an explicit age qualification. Missing data remains UNKNOWN, not zero.

Reality gap is property-specific. Compare only compatible dimensions and units. Do not combine a battery percentage, network state and app version into a mathematically meaningless distance score.

Every snapshot is immutable and versioned. A new snapshot supersedes rather than overwrites the historical record.

## 6. Offline-first operating model

Supported states:
- ONLINE: approved online/local processing.
- DEGRADED: smaller transfers and resumable processing where safe.
- OFFLINE: locally available, deterministic and explicitly permitted work; queue eligible sync.
- LOW_POWER: suspend optional inference/rendering and preserve checkpoints.
- DORMANT: no computation by a device with no power.

Offline queue requirements:
1. Encrypt sensitive local journal data.
2. Assign a unique operation and idempotency key before processing.
3. Persist checkpoints atomically.
4. Bound retries, timeouts, queue depth and storage usage.
5. Preserve original assets and completed outputs.
6. Re-authenticate destination and policy before network egress.
7. Reconcile conflicting versions before a remote mutation.
8. Report completed, failed, pending and unverified items separately.

A powered-off device performs no computation. “Offline capable” means it can persist work and resume after power/network returns, not that it runs without power.

## 7. Replay-XN mobile subsystem

Modes:
- MEDIA_XN — repeat a user-selected media segment.
- FILE_XN — produce a bounded batch of file variants.
- APP_XN — replay a workflow inside an owned/test application.
- TEST_XN — repeat a controlled test in a simulator or isolated device lab.
- SYNC_XN — repeat idempotent synchronization/reconciliation steps.
- SIMULATION_XN — simulate without production side effects.

The database caps a single proposed request at 10,000 attempts pending resource and abuse testing. This is a design ceiling, not a throughput guarantee.

Every attempt has a unique attempt ID, attempt number, idempotency key, input hash, output hash, timestamps and outcome. A retry is a new attempt; it must not hide the original failure. Checkpoints and verification records are append-only.

The current OpenAPI contract exposes replay proposal creation only. It deliberately has no production execution endpoint. An authorized execution pathway requires separate identity binding, current scope grants, risk approval, environment binding, short expiry, idempotency, cancellation and independent verification.

Arbitrary third-party app automation is not a universal mobile capability. Accessibility APIs, MDM and test frameworks have narrowly scoped use cases and separate platform/store rules.

## 8. Privacy and security baseline

Default decision is DENY; default permissions are READ / ANALYZE / RECOMMEND.

Just-in-time user permission is required where the platform requires it. App permission does not itself prove organizational authority or legal basis. Screen, camera, microphone, location and motion data are restricted by default.

Controls:
- purpose-bound, minimized collection;
- transparent user-visible recording;
- encrypted local storage and transport;
- hardware-backed keys when available;
- short-lived scoped credentials and revocation;
- destination allowlists and egress logs;
- tenant-scoped database keys and forced RLS;
- dependency inventory, SBOM and release signing;
- retention/deletion controls;
- protection against prompt injection or malicious instructions in media/transcripts;
- no hidden capture, covert recording, keystroke collection, permission bypass or silent enrollment.

PostgreSQL RLS is defense in depth. A custom session variable such as `app.tenant_id` is not a cryptographic identity assertion. A trusted application service must establish tenant context; direct SQL must not be exposed to untrusted clients. Tests must use a non-owner, non-superuser, non-BYPASSRLS role.

## 9. Data architecture

Migration `0004_omega_mobile_fabric` adds:
- `mobile_devices`
- `mobile_installations`
- `mobile_permission_grants`
- `mobile_event_records`
- `mobile_observations`
- `mobile_twin_snapshots`
- `mobile_sync_jobs`
- `mobile_recordings`
- `mobile_replay_jobs`
- `mobile_replay_attempts`
- `mobile_checkpoints`
- `mobile_verifications`

Tenant scope is carried by each tenant-owned row and composite foreign keys prevent cross-tenant device/event/replay references. Append-only triggers protect event records, observations, snapshots, attempts, checkpoints and verification records. The migration does not issue application GRANT statements; grants and trusted tenant context must be separately reviewed and tested.

## 10. Risk and assurance

The initial 15-item risk register is `catalogues/omega-mobile-risk-register.json`. Its likelihood/impact values are planning estimates only. Residual risk is UNKNOWN until evidence supports a re-assessment.

The core test plan includes:
- enrollment and revocation;
- denied/revoked permissions;
- Android Doze and manufacturer background restrictions;
- iOS task deferral and process termination;
- offline queue and reconnect reconciliation;
- low battery and storage exhaustion;
- event tampering and schema rejection;
- duplicate retries and crash-after-commit;
- tenant isolation under a restricted database role;
- stale twin and conflicting observations;
- Replay-XN batch count, checkpoints and verification;
- OS upgrade and app update compatibility.

## 11. Acceptance metrics

Report Android and Apple platforms separately.

| KPI | Definition | Initial target |
|---|---|---|
| Event schema validity | Valid accepted event envelopes / accepted test envelopes | 100% |
| Enrollment authorization | Unauthorized enrollments accepted | 0 |
| Permission enforcement | Unauthorized access tests blocked | 100% |
| Tenant isolation | Cross-tenant access tests blocked | 100% |
| Replay verification | Completed test outputs with verification / completed test outputs | 100% |
| Replay reliability | Successful eligible test attempts / eligible test attempts | ≥95% |
| Recovery | Required recovery scenarios passed / required scenarios | 100% |
| Audit coverage | Critical actions with audit evidence / critical actions | 100% |
| Offline integrity | Queued events preserved and reconciled / eligible events | 100% |

Targets are proposed acceptance thresholds, not measured performance.

## 12. Phase gates

| Gate | Deliverable | Required evidence |
|---|---|---|
| MOB-G0 | Constitution, identity and privacy | Architecture/security review |
| MOB-G1 | Device registry | Enrollment and revocation tests |
| MOB-G2 | Event contracts | Schema, signature and idempotency tests |
| MOB-G3 | Digital Twin | Reconstruction, freshness and provenance tests |
| MOB-G4 | Offline engine | Interruption and reconciliation tests |
| MOB-G5 | Recording registry | Consent, integrity and retention tests |
| MOB-G6 | Replay-XN | Attempt ledger and deterministic simulation tests |
| MOB-G7 | Virtual mobile lab | Android/iOS matrix and isolation report |
| MOB-G8 | Security assurance | Independent security and privacy review |
| MOB-G9 | Controlled pilot | Staging acceptance, rollback, operational owner and explicit authorization |

No gate is complete because files exist or CI passes. Independent acceptance, staging, recovery proof and explicit release approval remain separate. Production remains HOLD.

## 13. Current status

- Architecture and contracts: PROPOSED BASELINE.
- PostgreSQL/Alembic migration: WRITTEN, NOT APPLIED.
- Python validators and tests: WRITTEN, CI PENDING.
- OpenAPI: DESIGN CONTRACT, NOT SERVED.
- Android/iOS applications: NOT IMPLEMENTED.
- Device enrollment and connectors: NOT IMPLEMENTED.
- Cloud egress, jobs and MDM: NOT CONFIGURED.
- Independent review: NOT VERIFIED.
- Production authorization: FALSE / HOLD.
