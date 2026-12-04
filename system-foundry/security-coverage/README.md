# AIOS Executive Fitness, Control Coverage & Wisdom Dashboard

## Package contents
- `001_control_coverage_schema_and_seed.sql`: base threat/control/check schema, validation views and synthetic dashboard-wiring examples.
- `002_control_coverage_kpi_queries.sql`: PostgreSQL KPI library for threat coverage, residual risk, control effectiveness, objectives, trust boundaries, event integrity, recovery, systemic risk, improvements and AIOS fitness.
- `003_governed_decision_wisdom_layer.sql`: additive governance layer for objectives, effectiveness tests, trust boundaries, event-integrity telemetry, recovery tests, fitness dimensions, wisdom assessments, human decisions, dependencies and improvement records.
- `grafana/aios-control-coverage-dashboard.json`: import JSON with 22 panels and four variables.

## Grafana import
1. Apply SQL migrations in order to a disposable PostgreSQL development/staging database.
2. In Grafana, use Dashboards → New → Import and upload/paste the JSON. Bind the `DS_POSTGRES` input to the intended PostgreSQL datasource.
3. Confirm the target Grafana version supports the dashboard schema and PostgreSQL macros used by time-series panels.
4. Set a dedicated read-only database identity. Grant SELECT only on the required views/tables; never grant DDL or write permissions to Grafana.
5. Variables: PostgreSQL datasource, threat severity, control domain and objective. Dashboard refresh is five minutes; time-series panels follow the dashboard time range.

## North-star AIOS Fitness Index
The index combines nine dimensions: SECURITY, RELIABILITY, RESILIENCE, GOVERNANCE, OBSERVABILITY, RECOVERY, COMPLIANCE, COST_EFFICIENCY and VALUE_CREATION. SECURITY is calculated from domain-balanced current control validation. The other eight dimensions require a current row with status VERIFIED, valid evidence reference/digest and reviewer in `aios_fitness_measurements`. The index remains NULL / UNKNOWN until all eight non-security dimensions and the security score are present. Any unvalidated CRITICAL control forces CRITICAL_HOLD and suppresses the composite score. Weights are explicit in migration 003; they are proposed defaults and require governance approval before adoption.

## Wise action and decision governance
- Wisdom score ranks proposals using normalized benefit × confidence × reversibility divided by risk × cost, with a denominator floor to avoid division by zero. It is a decision-support heuristic, not a validated prediction or autonomous authority.
- A proposal remains a proposal until a named decision owner and distinct independent reviewer record an approval. The database check prevents the same identity occupying both roles.
- Approval is not execution. Execution requires a separate scoped authorization, approved implementation plan, rollback path and post-action verification.
- Business impact is captured at objective level; no business-value score is invented when evidence is absent.

## KPI definitions and safeguards
- Threat coverage uses weighted required controls currently validated. Disabled, failed, stale, never-tested or evidence-incomplete controls contribute zero.
- Residual risk = severity × (1 − coverage fraction). This is a prioritization indicator, not calibrated probability or financial-loss exposure; likelihood is not part of this simplified formula.
- Control existence is distinct from effectiveness. Effectiveness requires a current test, nonzero sample, evidence reference/digest and reviewer.
- Trust boundary coverage requires authentication, authorization, encryption, logging, current validity and evidence.
- Event integrity is UNKNOWN with no telemetry; failed validations, hash-chain breaks or count mismatches produce FAIL.
- Recovery readiness is UNKNOWN with no test records; it is not assumed to be ready.
- Systemic risk exposes critical dependencies and single points of failure.
- Improvement success is measured only for validated improvements with an explicit outcome.
- Framework mappings are inventory crosswalks only. They do not prove SOC 2 attestation, ISO/IEC 27001 certification, NIST conformity, GDPR compliance or Uganda PDPA compliance.

## Executive layout
1. North-star AIOS Fitness, security fitness, threat coverage, effective controls, trust coverage and critical-control gate.
2. Threat coverage / residual risk and control-attention queue.
3. Effectiveness testing and objective/business-impact alignment.
4. Event integrity, recovery readiness, trust-boundary exposure and systemic dependencies.
5. Wisdom-ranked proposals with decision state, improvement pipeline and dimension scorecards.
6. Control-check trend.

## Production status
This is a reference implementation, not a production deployment. Keep PRODUCTION HOLD until exact-head CI passes, migration and query tests pass in staging, Grafana import is validated against the target version, independent security/privacy review is complete, data provenance and least-privilege permissions are verified, retention/audit controls are tested, backup/restore and rollback are rehearsed, operational owners are assigned and final release approval is recorded.

Synthetic sample rows are for wiring tests only and are not assurance evidence. No production database was migrated, no Grafana instance was configured, no real telemetry was connected, no permissions were granted, no action was approved/executed and no compliance certification was established by this change.
