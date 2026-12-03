# System Foundry — Quality Gates and Build Sequence

## Gate A — Prototype integrity (partially evidenced)
- [x] Local-only design and synthetic-data boundary documented.
- [x] Project, evidence, proposal and capability registers implemented.
- [x] Release execution absent from the UI.
- [x] Import limits and allowlisted values implemented.
- [x] Text-only rendering and no network API in the prototype script.
- [x] Dedicated Node.js static/safety contract test suite.
- [x] Exact-head GitHub Actions run passed for the recorded head.
- [ ] Manual browser acceptance executed and recorded.
- [ ] Independent reviewer approval recorded.

## Gate B — Security and privacy
- [x] Lightweight threat model documented.
- [ ] Independent security review.
- [ ] Privacy/data-classification review.
- [ ] Browser injection and import-fuzz regression tests.
- [ ] Keyboard/screen-reader and responsive accessibility review.

## Gate C — Trusted platform foundation
Only after Gate A and B acceptance:
- Server-side identity with least privilege and scoped roles.
- Server-side schema validation and state transition enforcement.
- Immutable, access-controlled audit events with retention rules.
- Database migrations, backup/restore tests and disaster recovery runbook.
- Secrets management, dependency/action pinning, SBOM and vulnerability scanning.
- Staging environment with synthetic data and rollback rehearsal.

## Gate D — Specialized-system generation
Do not enable code generation or autonomous execution until Gates A–C are approved.
The first generator should produce **versioned system blueprints**, not deployable applications:
1. Normalize the problem brief and measurable outcome.
2. Select only reviewed capability contracts.
3. Generate architecture, data contracts, trust boundaries and test plan.
4. Link every requirement to evidence and owner.
5. Produce a draft implementation plan and risk register.
6. Run deterministic schema, policy and completeness checks.
7. Submit the blueprint to a human approval queue.
8. Preserve exact version, provenance and evaluation results.

Any later code generation remains sandbox-only, must pass tests and independent review, and cannot release or deploy itself.

## Gate E — Reusable system factory
Only approved blueprints become templates. Track reuse rate, defect escape, evidence coverage, change failure rate, reviewer findings and time-to-validated-blueprint. Do not optimize throughput at the expense of critical safety/security gates.
