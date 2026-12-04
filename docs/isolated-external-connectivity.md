# QQQ Isolated External Connectivity and Communications Boundary

**Policy:** `QQQ-EXT-CONNECTIVITY-BASELINE v1.0.0`  
**State:** PROPOSED / NOT ENFORCED  
**External write authority:** FALSE  
**Production authorization:** FALSE  
**Release decision:** HOLD

## 1. Required outcome

Every connection crossing the Q / Z / QZ / QQQ / SIN trust boundary must originate from, terminate at, or be brokered through a dedicated isolated connectivity environment. No application, agent, scheduler, dashboard, database function, or connector may open a direct external connection.

The existing SIN↔QQQ relationship is preserved as an existing relationship to verify. This policy does not create a duplicate SIN integration, infer that it is live, or grant it new authority.

This is a security target architecture and repository policy contract. It is not evidence that a virtual network, hypervisor, gateway, firewall, proxy, identity service, or deployed connector cell currently exists.

## 2. Target architecture

Separate the environment into independently governed planes:

1. **Core plane:** QQQ services and authoritative Q / Z / QZ / SIN data. No direct internet route.
2. **Connector plane:** one dedicated VM or microVM per external system or trust domain. Treat third-party content and connector code as untrusted. Do not rely on a shared container alone as the complete isolation boundary.
3. **Policy enforcement plane:** workload identity, policy decision point, policy enforcement point, destination registry, request validation, DLP/redaction, rate limits and approval checks.
4. **Egress gateway plane:** the only permitted outbound route. It enforces destination, protocol, port, operation, certificate and response limits, then records each decision.
5. **Ingress/DMZ plane:** no connector listener and no unsolicited inbound route. Any future webhook must terminate at a separately reviewed ingress gateway, validate sender identity/signature and replay window, sanitize the payload, and enqueue it for an isolated consumer. It must not connect directly to a core service.
6. **Audit plane:** append-only evidence sink separated from connector credentials and workloads. Loss of audit delivery places new external requests on HOLD.

Core and connector planes must use separate network segments, security identities and security policies. Connector-to-connector traffic is denied. Administrative access is separate, strongly authenticated, time-bound and audited.

## 3. Network rules — deny by default

- Deny all inbound connections to connector cells.
- Deny all egress from core services and connector cells except the explicit path through the central egress gateway.
- Deny direct DNS, direct internet, arbitrary proxies, peer-to-peer routes, tunnels and alternate IPv4/IPv6 paths from connector cells.
- Permit gateway connections only after the destination is registered with an accountable owner, exact API origin, purpose, data classification, allowed operation, credential scope, expiry and reviewer.
- Start with an empty destination allowlist. No destination is approved by this baseline alone.
- Permit only TLS-protected HTTPS to approved destinations, with certificate verification and tightly controlled ports.
- Resolve DNS through a controlled private resolver. Revalidate the resolved address at connect time and every redirect hop. Reject IP-literal destinations and loopback, private, link-local, multicast and cloud metadata ranges. IPv6 must enforce equivalent controls.
- Do not trust a DNS name, redirect, response header or payload supplied by an external party as authorization.
- No connector may expose a listening port. Disable webhooks until an isolated ingress design and separate approval exist.

The network firewall or virtual network policy must enforce this boundary independently of application code. Proxy settings alone are not an isolation control.

## 4. External operations — read-only

All external connections start in READ_ONLY mode. The default allowed HTTP methods are GET and HEAD only. State-changing operations, writes, administrative operations, remote shell, file upload, arbitrary callback and control-plane commands are denied. There are no exceptions in the initial policy.\n\nAn HTTP verb is not proof of harmless semantics: a poorly designed GET endpoint can still mutate remote state. Before onboarding a destination, independently verify the exact endpoint and parameter contract, confirm that the operation is read-only, idempotent and side-effect-free, and record the API-contract and semantic-review references in its time-limited approval record. Reject endpoints whose effects cannot be established.

Some vendors expose read queries through POST. Those are still blocked by this baseline. A future exception would require a separate versioned contract proving that the exact endpoint is non-mutating, narrow credentials, independent security review and explicit approval. No implicit exception is allowed.

External payloads are untrusted input: validate content type, size, schema and encoding; reject malformed or oversized content; quarantine suspicious payloads; sanitize before passing data to core services. Never execute downloaded code, scripts, macros, commands or configuration automatically.

## 5. Virtualization and workload hardening

- Use a dedicated VM or microVM for each connector or tightly bounded trust domain, with separate service identity and network policy.
- Use a hardened, pinned, immutable base image and measured build provenance.
- No host networking, privileged mode, host devices, container-runtime socket, shared writable workspace or credentials mounted from another connector.
- Use ephemeral scratch storage. Preserve only approved outputs and audit evidence through controlled, malware-scanned transfer paths.
- Separate control-plane administration from data-plane connector execution.
- Apply CPU, memory, process, disk, response-size, concurrency and request-rate limits.
- Patch and rebuild from approved images. Quarantine a cell after suspected compromise or policy bypass; do not silently restart it with inherited credentials.

## 6. Identity, credentials and approvals

- Give each connector a distinct workload identity; use mutual TLS between internal services.
- Retrieve short-lived, narrowly scoped credentials from an approved secret manager. Never store tokens in code, repository files, images, logs or shared environment variables.
- Never share credentials between Q, Z, QZ, QQQ, SIN or individual vendors.
- Require a registered owner, data classification, purpose, destination, endpoint contract, operation list, expiry and reviewer before allowing a connection.
- Recheck identity and authorization at request time. Expired, missing, ambiguous or revoked authorization means DENY.
- Separate proposal, approval and execution roles. This baseline authorizes no external write or production action.

## 7. Data protection and audit

Minimize data sent externally. Apply classification-aware redaction and DLP before every egress request. Sensitive data is denied unless separately authorized with documented necessity, scope and expiry. Encrypt transport and validate certificates.

For every allow or deny decision, record timestamp, connector identity, destination identity, method/operation, policy version, decision reason, request correlation ID, response size and outcome. Redact secrets and sensitive payloads. Send logs to a separately administered append-only audit sink; never let connector workloads alter or delete the central audit record.

Alert on direct-egress attempts, unknown destinations, policy-engine failure, unusual denial volume, credential anomalies, audit-sink loss and connector isolation violations.

## 8. Fail-closed behavior and emergency controls

- Policy engine or identity provider unavailable: deny new external requests.
- Audit sink unavailable: place new external requests on HOLD.
- Unknown destination, redirect, protocol, method, certificate or schema: deny and record.
- Credential expiry or revocation: deny and quarantine pending review.
- Suspected compromise or boundary bypass: isolate the connector cell, revoke its identity and credentials, preserve forensic evidence and require human review before restoration.
- Maintain a global egress kill switch and a per-connector disable switch. Test both in a non-production environment.
- No autonomous recovery may re-enable external communication without verified evidence and authorized review.

## 9. Acceptance evidence required

The isolation status may be marked VERIFIED only after a real deployment demonstrates all of the following on the exact deployed configuration:

1. Inventory of every external connector, route, credential identity, domain and data flow, including scheduled jobs, callbacks, telemetry and administrative channels.
2. Hypervisor/VM isolation evidence and network-segmentation configuration.
3. Firewall and route evidence proving all default inbound and outbound paths are denied except the egress gateway.
4. Negative tests from every connector cell proving direct external access and cross-connector access are blocked.
5. Gateway tests for unapproved host, port, protocol, method, redirect, DNS change, IP literal, IPv4, IPv6 and oversized response denial.
6. Read-only tests proving no external state-changing operation can be invoked.
7. Credential expiry, revocation, scope and non-sharing tests.
8. DLP, redaction, schema validation, quarantine and secret-free log tests.
9. Append-only audit-delivery verification and alert tests.
10. Global and per-connector kill-switch/quarantine drills.
11. Independent security review, named operational owner, tested rollback and explicit release approval.

Attach exact configuration versions, timestamps, test results, reviewer identity and evidence digests. A design document, passing unit test, successful ping, VPN connection or proxy setting is not proof of full isolation.

## 10. Deployment sequence

1. Discover and inventory all existing external paths without changing them.
2. Build a disposable isolated environment and one test connector cell.
3. Apply deny-all network policy and route all required test egress through the gateway.
4. Run negative tests before adding any destination.
5. Add one read-only destination at a time after owner approval and exact API contract registration.
6. Validate audit, DLP, identity, kill switch and recovery drills.
7. Repeat for every connector and trust domain; reconcile the inventory against network flow logs.
8. Obtain independent review and explicit environment approval before any operational rollout.

Do not bulk-migrate or silently disable existing integrations. Until each route is inventoried and the isolated path is proven, it remains UNKNOWN and production remains HOLD.

## 11. Current implementation state

| Item | State |
|---|---|
| Architecture and policy contract | Added in this branch only |
| Destination allowlist | Empty |
| External operations | Read-only baseline |
| VM/microVM deployment | NOT RUN |
| Network/firewall enforcement | NOT RUN |
| Gateway/proxy deployment | NOT RUN |
| External connector inventory reconciliation | NOT RUN |
| Negative isolation tests against deployed cells | NOT RUN |
| Independent security review | NOT RUN |
| Production authorization | FALSE / HOLD |
