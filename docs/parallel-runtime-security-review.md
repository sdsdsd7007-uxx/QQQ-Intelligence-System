# Parallel Runtime and Sovereign Airlock — Technical Review

**Review state:** STATIC REVIEW OF USER-SUPPLIED EXAMPLES  
**Runtime state:** NOT IMPLEMENTED / NOT RUN  
**Deployment state:** NONE  
**Production authorization:** FALSE / HOLD

## 1. Executive decision

The proposed architecture contains useful patterns: separate control and data lanes, bounded queues, per-destination concurrency limits, CPU-bound sanitization in a separate worker pool, read-only telemetry, a durable dead-letter path, and disposable VM isolation for untrusted connectors.

The supplied Python is **not production-ready**. Both snippets contain correctness, concurrency, cryptographic, lifecycle and isolation defects. They must not be deployed as written. The defensible next step is a bounded reference runtime and tests, followed by infrastructure implementation and adversarial validation in a disposable staging environment.

The parallel runtime belongs inside the previously defined connector/egress-gateway architecture. It does not replace the network boundary: threads, processes, asyncio, queues, HMAC, Unix sockets and container flags do not themselves isolate network access.

## 2. Findings in the first dual-plane implementation

| Severity | Finding | Consequence | Required correction |
|---|---|---|---|
| Critical | The same ThreadPoolExecutor dispatches `_execute_single_or_dual` and the I/O tasks it submits, then waits synchronously on those nested futures. | All workers can block waiting for work queued behind themselves: thread-pool starvation/deadlock. | Use an asyncio dispatcher for orchestration and a separate bounded I/O pool, or never submit nested work to the same pool. |
| Critical | Queue items are marked `task_done()` immediately after executor submission. | `Queue.join()` can return while tasks are still executing; shutdown may close pools early. | Acknowledge only after the task has reached a terminal state; drain and cancel with a defined deadline. |
| High | The process worker reads a process-global random `EPHEMERAL_KEY`. | Spawned workers generate a different key; fork behavior is platform-dependent and unsafe to rely on. | Do not use mutable process globals for security keys. Prefer parent-side verification or a narrowly scoped secret-manager/KMS operation. |
| High | The HMAC signs a locally known target string, not the remote response. | It authenticates a local envelope at best; it does not prove a remote response is authentic or untampered. | Authenticate the remote peer through validated TLS/mTLS and verify provider signatures where available. Bind signed envelopes to canonical metadata and replay controls. |
| High | The I/O function is a `sleep()` simulation, not a TLS client. | No evidence exists for TLS, destination validation, redirect policy, timeouts or network restrictions. | Keep the stub explicitly test-only; production adapters must use the controlled gateway and enforce the network policy independently. |
| Medium | No bounded queue capacity, per-host semaphore, response-size bound or true rate limiter exists. | Backlog, memory and connection exhaustion are possible. | Bound every queue and in-flight set; add per-origin concurrency/rate controls and backpressure. |
| Medium | Dual I/O calls are compared as if independent replicas must return identical data. | A live source can change between calls; the duplicate request can itself consume quota or have side effects. | Duplicate only explicitly safe, read-only calls with an approved request budget; otherwise compare deterministic local transformations over one captured response. |

## 3. Findings in the “Sovereign Hyper Airlock” example

### Cryptography

- The class is not a Double Ratchet protocol and the derivation is not HKDF-SHA3-256. It is a single HMAC-based chain step with per-task HMAC derivation.
- There is no DH ratchet, no authenticated peer state, no key-confirmation protocol and no demonstrated post-compromise recovery. Forward secrecy claims also depend on secure deletion and state handling that the snippet does not implement.
- `derive_task_key(task_id, epoch)` derives from the *current* chain key, not a retained key for that historical epoch. A queued task can become unverifiable after an epoch rotation.
- Passing raw task keys to a process pool expands the secret boundary and process-memory exposure.
- Use well-reviewed TLS 1.3/mTLS and a maintained cryptographic protocol/library. Use a KMS/HSM-backed signing or key-agreement interface where needed. Do not invent a production ratchet from this snippet.

### Integrity ledger

- The implementation is a sequential hash chain, not a Merkle tree. A hash chain can detect changes when a trusted head is retained, but it does not provide Merkle inclusion proofs.
- SQLite triggers block ordinary UPDATE/DELETE statements through that database connection; they do not make a database WORM. A privileged process can alter the database file, drop triggers, replace the file or reset the in-memory head.
- The configured database is `:memory:`, so evidence disappears at process exit.
- There is no full-chain verifier, external root anchoring, key separation, recovery protocol or independent audit administrator.
- Use a durable append-only audit service or object-lock/WORM storage, hash canonical records including sequence and previous digest, periodically anchor signed roots outside the writer's trust domain, and implement independent verification.

### Runtime and lifecycle defects

- The pasted code has syntax errors in tuple unpacking and a malformed/misindented UDS loop.
- `self.isolated_airlock_io` is called, but the method is named `_isolated_airlock_io`.
- `type(err).name` is invalid; Python exceptions expose `type(err).__name__`.
- `if name == "main"` must be the standard module guard `if __name__ == "__main__"`.
- Each plane's event loop can create an unbounded number of tasks; there is no in-flight semaphore or bounded scheduling window.
- Retries are sent to the data queue even for control-plane tasks; retry placement and fairness are not governed.
- A retry may use an already-rotated epoch key and fail despite a valid original envelope.
- There is no durable idempotency store, explicit task state machine, cancellation protocol, deadline propagation or safe crash recovery.

### Telemetry socket

- `chmod 0440` is not a reliable definition of a read-only Unix socket API. On Linux, connecting to a pathname Unix stream socket normally requires write permission on the socket; a mode with no write bit may prevent intended clients from connecting.
- A read-only status API is defined by its protocol: it accepts only a status request and never accepts commands. It also needs a private socket directory, peer-credential checks, an explicit client UID/GID allowlist, bounded request handling, lifecycle cleanup and tests.
- A predictable path in a shared `/tmp` directory plus unconditional unlinking creates path-squatting and race risks. Do not unlink arbitrary pre-existing paths.
- The socket must not carry secrets, key material, payloads or control commands.

### Moving-target jitter

Randomized retry backoff is useful for avoiding synchronized retries and thundering-herd load. It is not a defensible guarantee against timing analysis or a substitute for authentication, isolation, rate control or monitoring. Keep it as bounded operational backoff, not as a security control. Never jitter control-plane kill-switch or emergency actions.

## 4. Firecracker launcher review

The shell fragment is a sketch, not a complete secure Firecracker deployment. It does not demonstrate a working tap/network configuration, deny-by-default routes, a controlled egress gateway, cgroups/resource limits, seccomp, jailer configuration, artifact verification, secure API-socket directory ownership, or a constrained host/guest vsock protocol.

A Firecracker API socket is a privileged control interface for the VMM and must be protected as such. A guest can be disposable and kernel-isolated while still having an unsafe host communication path if the host-side vsock receiver accepts arbitrary data or commands.

Do not use the launcher as-is. A deployment must follow the selected Firecracker release's supported jailer, namespace, cgroup, seccomp, kernel/rootfs integrity and socket-permission guidance, with an independent review of the exact host configuration. No boot-time guarantee such as “under 125 ms” is accepted without measurements on the target hardware and image.

## 5. Recommended target topology

Keep control-plane responsiveness independent from data throughput:

1. **Control plane (P0):** a small dedicated service and bounded priority queue for health, policy updates, revocation, kill-switch and shutdown. It must not wait behind network I/O, CPU parsing or a full data queue.
2. **Data plane (P1–P3):** separate bounded queues with weighted fairness and explicit backpressure. Queue admission records a task ID, owner, deadline, idempotency key, data class and policy version.
3. **Egress workers:** asyncio or a dedicated bounded thread pool, but not nested blocking submissions to a shared pool. All sockets are confined by OS network policy to the central egress gateway. Use per-origin semaphores, connection/time budgets, TLS verification, redirect reauthorization and response-size limits.
4. **Sanitization workers:** bounded process pool for CPU-heavy parsing only. Workers receive immutable, size-limited byte buffers and a versioned schema identifier—not reusable signing keys, bearer tokens or privileged clients. Parsing workers have no network route.
5. **Single audit writer:** serializes authoritative append operations to a separately administered durable audit sink. Worker outputs are proposed records; they cannot mutate the ledger directly.
6. **Read-only telemetry:** metrics-only endpoint with peer authentication and a fixed response schema. No control or mutation path is exposed.
7. **Disposable connector VM/microVM:** one trust domain per isolated guest. The guest can reach only the policy enforcement point and egress gateway; the core plane cannot be reached directly.

## 6. Execution invariants

- Global and per-connector queue capacity is bounded. Saturation is visible and returns an explicit admission failure; it never silently drops P0 control messages.
- Control-plane capacity is reserved. Control messages have deadlines and are not subject to data-plane jitter or retries.
- Per-destination concurrency and request rates are bounded. The allowlist is empty until a specific owner, purpose, origin, endpoint contract and approval are recorded.
- Network policy, not Python code, enforces gateway-only egress. Core and sanitizer workers have no external route.
- External operations are READ_ONLY. Start with GET/HEAD only; no write methods, webhooks or remote command execution.
- A fetched response is captured once, identified and bounded. Consensus can compare deterministic sanitization of the same captured bytes. Never assume two live reads must match.
- Task states are explicit: `RECEIVED → ADMITTED → AUTHORIZED → FETCHED → SANITIZED → AUDITED → COMPLETE`; failures move to `QUARANTINED` or a bounded dead-letter state.
- Retries use idempotency controls, capped exponential backoff with jitter, attempt limits and circuit breakers. A retry cannot widen permissions or change the target.
- Shutdown stops admission, signals control, drains in-flight work to a deadline, persists terminal states, then closes pools. It does not wait indefinitely on a queue before telling workers to stop.
- Missing identity, policy, audit sink, endpoint contract or evidence means DENY/HOLD.

## 7. Validation plan

Before any infrastructure rollout, run unit and property tests for queue fairness, boundedness, cancellation, shutdown, duplicate task IDs, replay, stale epochs, malformed UTF-8, Unicode normalization, oversized payloads, schema errors, retry caps, circuit recovery and audit-chain verification.

Then run disposable-environment integration tests for:
- direct egress denied from core, connector and sanitizer processes;
- only approved gateway traffic succeeds;
- cross-connector traffic and host/metadata access fail;
- DNS changes, redirects, IPv4/IPv6 and disallowed IP ranges fail closed;
- credentials are scoped, short-lived and revoked on quarantine;
- control-plane kill switch works while data queues are saturated;
- audit sink loss blocks new requests;
- read-only operations cannot trigger external writes;
- VM/microVM escape-boundary assumptions are independently reviewed.

A green Python test suite proves only the tested software contract. It does not prove hypervisor, firewall, routing, cloud, identity or gateway enforcement.

## 8. Release decision

The parallel design is a useful direction, but the submitted examples are rejected as production implementations. Implement the reference runtime only after the bounded lifecycle and trust boundaries are specified. Deploy no connectors or Firecracker guests as part of this PR.

**Current status: architecture reviewed; runtime implementation NOT RUN; network isolation NOT VERIFIED; independent review NOT RECORDED; PRODUCTION HOLD.**
