# QQQ V50 Performance Acceleration

**Status:** Prototype optimization; not a production performance claim.

## Implemented

- Reuse the prebuilt operational-autopilot lookup for the canonical catalogue.
- Cache resolved dependency compositions for the immutable, module-loaded canonical catalogue.
- Bound the cache to 128 entries with oldest-entry eviction.
- Return a fresh array container on cache hits so callers cannot mutate the cached sequence.
- Bypass the cache for caller-supplied catalogues so custom graph tests and cycle detection remain accurate.
- Expose aggregate cache hit/miss/entry counters for local diagnostics.

This removes repeated map construction and dependency traversal for recurring plans against the canonical catalogue. It does not change dependency ordering, policy evaluation, evidence requirements, proposal-only behavior, or release gates.

## Next measured optimization sequence

1. Capture baseline timings for planner resolution, policy preflight, API route latency, and startup.
2. Profile representative workloads before changing additional code.
3. Add request-level limits and bounded pagination before increasing concurrency.
4. Consider immutable catalogue precompilation and validated-input reuse only where profiling shows material cost.
5. Add performance budgets only after stable CI runners and repeatable baselines exist.
6. Re-run functional, security, tenant-boundary, idempotency, and exact-head CI tests after each optimization.

## Safety and correctness constraints

- No network access, workers, schedulers, or execution adapters are introduced.
- No policy checks or evidence checks may be skipped to improve speed.
- Unknown or stale evidence remains UNKNOWN/HOLD, never silently treated as valid.
- Do not parallelize side-effecting work. Any future concurrency must preserve dependency ordering, tenant isolation, idempotency, cancellation, and audit provenance.
- Performance improvements are accepted only when correctness tests remain green and benchmark evidence is reproducible.

## Measurement

Run node scripts/benchmark-v50-planner.js from the repository root. The script reports local dependency-resolution throughput and cache counters. Results are diagnostic only: they are not a CI guarantee and must not be represented as production latency or capacity.
