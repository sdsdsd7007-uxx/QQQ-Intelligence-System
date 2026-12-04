# AIOS Control Coverage Dashboard

## Included
- `001_control_coverage_schema_and_seed.sql`: PostgreSQL threat, control, mapping and control-check schema; validation and threat-coverage views; deterministic synthetic seed records.
- `002_control_coverage_kpi_queries.sql`: executive KPI, threat matrix, residual-risk, failed-control, domain-fitness, framework inventory, event-integrity, recovery and time-series queries.
- `grafana/aios-control-coverage-dashboard.json`: importable 13-panel Grafana dashboard with PostgreSQL datasource variable.

## Setup
1. Apply the SQL schema in a disposable development/staging PostgreSQL database.
2. Import the Grafana JSON and bind `DS_POSTGRES` to the intended PostgreSQL datasource.
3. Give Grafana a dedicated database identity with SELECT-only access to the dashboard views and required read tables. Do not grant schema mutation or data-write permissions.
4. Replace/remove all synthetic records and connect evidence-producing control checks before using metrics for decisions.
5. Connect signed-event/hash-chain telemetry and backup/restore test telemetry. Their dashboard panels intentionally remain UNKNOWN until real sources are connected.
6. Validate query plans, retention, refresh frequency and time-window semantics in the target environment.

## Metric definitions
- A control is validated only when it is enabled, its latest check is PASS, the check validity window has not expired, and both an evidence reference and a SHA-256 evidence digest exist.
- Threat coverage is the weighted effectiveness of required controls that currently meet the validation definition, divided by total required weight. Disabled, failed, stale, never-tested or evidence-incomplete controls contribute zero.
- Residual risk follows the requested simple indicator: severity × (1 − coverage fraction). It is not a calibrated quantitative risk model. Likelihood is stored for future risk-model refinement, but not multiplied into this requested simple score.
- Critical failed controls remain a separate hard gate. A high average score cannot conceal them.
- Security fitness is domain-balanced so a domain with many controls cannot dominate the average.
- Framework mappings are crosswalk inventory only. They do not prove SOC 2 attestation, ISO/IEC 27001 certification, NIST conformity, GDPR compliance or Uganda PDPA compliance.

## Data and assurance boundary
Seed rows are explicitly synthetic, intended only to verify dashboard wiring and SQL behavior. They are not evidence that controls are deployed, tested, effective or approved. Never use the sample percentages as an executive security posture claim.

## Production gates
Keep production HOLD until an independent reviewer verifies: control ownership and scope; authenticated evidence provenance; least-privilege datasource permissions; append-only audit and retention; event-integrity source; restore-test source; critical-control handling; query performance; backup/restore; and operating procedures for failed or stale checks.
