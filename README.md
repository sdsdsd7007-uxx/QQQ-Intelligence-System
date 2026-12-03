# QQQ Intelligence System

**Repository status:** foundation work in progress; not production-ready.

QQQ is the governed orchestration, intelligence, learning and recommendation layer within the wider Q / Z / QZ / QQQ / SIN ecosystem. The repository currently establishes architecture, evidence and governance contracts plus a small automated test foundation. It does not yet contain a production QQQ application or prove live integration with external projects.

## Start here

- [Architecture](docs/architecture.md): system boundaries, operating layers, evidence model and improvement loop.
- [Governance and release policy](docs/governance.md): evidence states, separation of duties and release gates.
- [Authorization alternatives review](docs/authorization-alternatives-review-2026-12-03.md): current GitHub/Supabase findings, least-privilege alternatives and release controls.
- [Evidence record schema](schemas/evidence-record.schema.json): initial versioned evidence metadata contract.
- [Governance tests](tests/governance.test.js): dependency-free checks for core repository contracts.

## Run the checks

Requires Node.js 24.

```bash
npm test
```

## Evidence and release discipline

- Design is not implementation; implementation is not execution.
- A successful repository check is not operational acceptance.
- Evidence status and action state are separate fields.
- Independent review must be performed by someone other than the author.
- Production remains HOLD until exact-head CI, application and integration acceptance, independent review, staging validation, rollback evidence, trusted authorization and explicit release approval are recorded.

## Current limitations

This is a foundation baseline, not an application implementation. External connectors, SIN↔QQQ live linkage, data stores, identity enforcement, policy enforcement, staging, production deployment and rollback have not been verified by this repository.
