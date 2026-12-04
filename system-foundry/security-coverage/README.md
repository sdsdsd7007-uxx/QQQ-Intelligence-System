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


## DGAP extension (migrations 004-005)
The DGAP extension evolves the existing QQQ/AIOS assurance work into a governed evidence and outcome platform; it is an additive domain extension, not a replacement master platform.

- `004_dgap_assurance_platform.sql`: assurance claims, evidence, tests, results, trust assessments, digital-twin nodes/snapshots/dependencies, governance policies, policy-objective links and decision outcomes. Foreign keys use RESTRICT to preserve audit history. Indexes cover FK joins, latest-per-entity time lookups, JSONB metadata/findings and append-heavy time columns (BRIN).
- `005_dgap_advanced_kpi_queries.sql`: assurance, trust, decision-quality, recovery, governance, control-effectiveness, policy coverage, open gaps, digital-twin health, dependency impact and time-series queries.
- `grafana/dgap-executive-assurance-dashboard.json`: separate import-ready JSON structure with 18 panels and datasource, schema, category, severity and environment variables.

### DGAP reference architecture
1. Governance Plane — objectives, policy versions, approvals, owners, KPIs and audit.
2. Assurance Plane — falsifiable claims, provenance-backed evidence, repeatable tests, independent validation and results.
3. Intelligence Plane — observations, findings, confidence, risk and advisory wisdom ranking.
4. Decision Plane — recommendations, accountable decisions and outcome measurement.
5. Trust Plane — integrity, availability, reliability, security, compliance and auditability.
6. Security Plane — identity, authorization, secrets, encryption and threat/control relationships.
7. Execution Plane — controlled workers, schedulers and jobs; execution is outside dashboard authority.
8. Recovery Plane — backup, restore, failover, rollback and resilience evidence.
9. Learning Plane — incidents, lessons and improvement records.
10. Analytics Plane — governed SQL views, materialized KPI views and Grafana.
11. Platform Plane — PostgreSQL, object storage, telemetry and runtime infrastructure.

### Assurance and trust formulas
- Assurance Index = verified-claim ratio × mean confidence of verified claims × verified-evidence-integrity ratio. Each factor is normalized to 0–1; result is displayed on a 0–100 scale. No claims or no evidence inventory yields NULL/UNKNOWN.
- Trust Index = arithmetic mean of Security, Reliability, Integrity, Compliance and Auditability. It is NULL unless all five current dimension scores exist. Availability is shown separately.
- Decision Quality = average outcome attainment (0–100), direction-aware: higher-is-better uses actual/expected; lower-is-better uses expected/actual; target-range scores 100 only within the approved range. Missing actuals are excluded, and no measured outcomes means NULL.
- Recovery Readiness = passed recovery tests / all recorded recovery tests × 100. No tests means NULL/UNKNOWN; failed tests remain visible.
- Control Effectiveness = average(max(0, success rate − false-negative rate − false-positive rate)) over current, evidence-backed control tests. This is a simple operational score, not a statistically calibrated detector-quality measure.
- Governance Coverage = active objectives whose mapped controls meet target / active objectives × 100. Unmapped objectives remain visible separately.
- Digital-twin health uses latest node snapshots and explicitly classifies stale/missing observations as degraded or unknown.

### Grafana variables and schema safety
The dashboard includes `DS_POSTGRES`, `schema_name`, `category`, `severity` and `environment`. The schema variable is interpolated with Grafana's `:raw` formatter to support schema portability. Treat this as an administrator-controlled allowlist only: do not expose schema selection to untrusted viewers or populate it from arbitrary user input. Prefer a dedicated read-only DB role with SELECT only on approved views and required tables; do not grant Grafana DDL or write access. Multi-select filters use `:sqlstring`.

### Materialized view refresh
Migration 004 creates indexed materialized views for assurance, trust, decision quality, recovery, governance and digital-twin KPIs. Schedule refreshes after ingestion/test batches using a dedicated maintenance identity. Each view has a unique index to support `REFRESH MATERIALIZED VIEW CONCURRENTLY`; concurrent refresh still requires a populated view and appropriate PostgreSQL privileges. Monitor refresh age as a first-class freshness KPI.

### Data integrity and governance boundaries
- A checksum string is not proof of integrity by itself. The evidence bytes must be retained in a controlled immutable store and the digest independently recomputed during verification.
- A claim is assured only when it has current verified evidence and every required test's latest result is VERIFIED, current and independently reviewed.
- The schema stores provenance and independent reviewer identity; it does not itself prove reviewer competence or independence of organisational reporting lines.
- Digital-twin predictions and dependency impact queries are decision support, not a validated simulator until calibrated against observed failures and reviewed scenarios.
- Decision quality is descriptive and may be biased by target selection; owners must approve units, direction, target range and evaluation windows before scoring.
- No autonomous policy change, production action, remediation, self-healing or release authorization is granted by DGAP dashboards.

### Staging verification sequence
1. Apply migrations 001–005 in order to a disposable PostgreSQL staging database.
2. Run FK, CHECK, uniqueness, latest-result, freshness, empty-dataset and failed-evidence test cases.
3. Populate controlled synthetic data only in an isolated test environment; label it synthetic.
4. Refresh all materialized views and compare results to independently calculated fixtures.
5. Import both Grafana dashboards into the target Grafana version; bind the PostgreSQL datasource and restrict the schema variable to approved schemas.
6. Verify multi-select filters, time macros, NULL/UNKNOWN behavior, read-only grants, query plans and refresh age.
7. Obtain independent security/privacy and data-governance review before production consideration.
