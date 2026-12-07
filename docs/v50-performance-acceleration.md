# QQQ V50 Performance Acceleration

**Status:** measured prototype optimization; not a production capacity claim.

## Implemented

- Reuse the prebuilt operational-autopilot lookup for the canonical catalogue.
- Deep-freeze module-loaded operational, strategic and maturity catalogues so cached graph definitions cannot be mutated after startup.
- Cache resolved dependency compositions for the immutable canonical catalogue.
- Bound the cache to 128 entries and refresh recency on reads (LRU eviction).
- Return a fresh array container on cache hits.
- Validate dependency roots as an array of no more than 32 non-empty string IDs.
- Bypass the canonical cache for caller-supplied catalogues so custom graph validation and cycle detection remain accurate.
- Expose aggregate cache hit/miss/entry counters for local diagnostics.

The optimization removes repeated map construction and dependency traversal for recurring plans against the canonical catalogue. Dependency order, policy evaluation, evidence requirements, proposal-only behavior and release gates remain unchanged.

## Exact-head benchmark evidence

GitHub Actions run **47827163830**, exact head `6699132e7b88027c3a5b7623f5487f47069da846`, executed 20,000 iterations per mode across eight strategic roots.

| Mode | Elapsed | Throughput |
|---|---:|---:|
| Canonical cached | 11.989 ms | 1,668,214 operations/sec |
| Custom-catalogue uncached comparison | 18.316 ms | 1,091,947 operations/sec |

Observed ratio: **1.53×** for this microbenchmark. All 20,000 cached-mode calls were cache hits; eight entries were used out of 128.

This comparison measures dependency-resolution overhead in one hosted CI run. It is not a controlled multi-run statistical benchmark, end-to-end API latency, application throughput, or production capacity estimate. Repeat on stable runners and representative production-like workloads before setting performance budgets or making capacity claims.

## Regression coverage

The exact-head CI run passed **81/81 tests**, including:
- repeated canonical dependency composition;
- bounded 128-entry cache and LRU recency;
- immutable catalogue and cached graph protection;
- custom catalogue cycle detection;
- invalid and excessive root input rejection;
- existing proposal-only, policy, idempotency and governance contract tests.

## Next measured optimization sequence

1. Repeat benchmark runs and report median, p95 and variance.
2. Profile policy preflight, input validation, API route latency and startup separately.
3. Add request-size limits, bounded pagination and freshness-aware evidence indexes where profiling shows material cost.
4. Consider validated-input reuse only when source/version/scope freshness can be proven.
5. Evaluate concurrency only for independent read-only work; preserve dependency ordering, tenant isolation, idempotency, cancellation and audit provenance.
6. Re-run functional, security, tenant-boundary, idempotency and exact-head CI tests after every optimization.

## Safety and correctness constraints

- No network access, workers, schedulers or execution adapters are introduced.
- No policy or evidence checks may be skipped to improve speed.
- Unknown or stale evidence remains UNKNOWN/HOLD, never silently treated as valid.
- No side-effecting work is parallelized.
- A benchmark improvement does not change release gates or authorize production deployment.
