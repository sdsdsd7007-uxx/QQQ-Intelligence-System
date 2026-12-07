# QQQ AIOS Reference Runtime — Scheduler, Events, Fitness

**Status: sandbox/reference implementation only. Production: HOLD.**

This isolated Python package implements three deterministic building blocks requested for the AIOS design:

1. **Scheduler core** — selects due jobs through an atomic repository contract, rechecks a policy gate, applies deadline/lease bounds, and writes a stable idempotent dispatch intent to an outbox. It does not execute jobs or call external systems.
2. **Immutable event contracts** — strict, versioned Pydantic envelopes with canonical JSON payloads, idempotency keys, previous-hash chaining and a test-only in-memory append-only ledger.
3. **Architecture fitness evaluator** — nine-dimensional quality vector, weighted descriptive index, evidence metadata and non-averagable critical gates. FAIL → QUARANTINE; UNKNOWN/missing evidence → HOLD. A score never authorizes action.
4. **Wisdom assessment** — bounded 0–100 inputs and capped score; this is a prioritization aid, not an approval rule.

## Run tests

```bash
cd system-foundry/reference-runtime
python -m pip install -e '.[test]'
pytest
```

## Production adapter requirements (not implemented)

- PostgreSQL-backed atomic job claim using row locks / compare-and-swap.
- Transactional outbox written in the same transaction as claim/state transition.
- Separate trusted identity and policy service; short-lived decision binding and recheck before privileged work.
- Durable append-only event storage, unique idempotency constraint, transactional hash-chain append, independent hash anchoring and retention controls.
- Database migrations, backup/restore drills, concurrency tests, dead-letter handling, metrics/traces, deployment manifests and threat-model review.
- A production scheduler must use a shared database clock or bounded clock-skew policy; process-local time is only used in this reference core.

The repository interface is deliberately abstract: a fake or in-memory repository is suitable for unit tests but is not evidence of distributed correctness. The fitness index is descriptive only; no scalar threshold can bypass a failed or unknown critical gate. No SOC 2, ISO 27001, NIST or GDPR compliance claim is made by this code.

This package does not alter the browser-only System Foundry v0.1 prototype, access credentials, connected services, QQQ/SIN live systems, cloud infrastructure or production data.
