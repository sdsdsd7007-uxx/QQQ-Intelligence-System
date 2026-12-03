# i0.0 — 30-Day Coding & Intelligent Systems Roadmap

Version 0.1.0 · 2026-12-03

## Daily 60-minute pattern
- Understand 12m; Build 18m; Intelligence/data 15m; Assurance 10m; Reflect 5m.
- Every day: one-minute starter, free resource, small deliverable. Take breaks; missed days are resumed, not doubled.

## Architecture
1. Q — Knowledge/evidence: requirements, provenance, identity/policy references, versioned knowledge.
2. Z — Strategy/outcomes: needs, segmentation, scenarios, priorities, KPI tree.
3. QZ — Contracts/assurance: schemas, API contracts, tests, telemetry, approvals, rollback evidence.
4. QQQ — Orchestration/learning: route work to reusable specialist modules; evaluate and improve.
5. SIN — preserve the documented SIN↔QQQ relationship; do not claim live runtime connectivity without authorized evidence.
Cross-cutting controls: least privilege, data classification, human approval for consequential actions, synthetic-data sandbox, audit, backups, accessibility, localization, incident response, cost budgets.
Autonomy boundary: research, drafting, offline evaluation, test generation, and sandbox proposals can be automated. External communications, account access, production writes, consequential decisions, and deployments require explicit authorization and qualified human approval.

## Default technology choices
- TypeScript for full-stack apps; Python for data/ML; SQL for data.
- React + Vite or Next.js; Node.js LTS APIs; PostgreSQL as initial system of record; SQLite for local labs.
- Add pgvector only for demonstrated retrieval needs; Redis/Valkey only after measured cache/queue need.
- Git/GitHub Actions, unit/integration/browser tests, dependency and secret scanning, SBOM, threat modelling, OpenTelemetry.
- Learn Docker and staging; no production deployment in this 30-day learning cycle. Start with public/synthetic data.

## 30-day curriculum

| Day | Topic and 1-minute starter | Free resource | 1-hour mini-project |
|---|---|---|---|
| 1 | Problem framing: write one sentence describing a user need. | [MDN Getting Started](https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started) | Intake brief: goal, user, scope, risk, success measure. |
| 2 | HTML: identify the main heading and sections. | [MDN HTML](https://developer.mozilla.org/en-US/docs/Web/HTML) | Accessible single-page brief. |
| 3 | CSS: sketch a responsive two-column layout. | [MDN CSS](https://developer.mozilla.org/en-US/docs/Web/CSS) | Responsive dashboard shell. |
| 4 | JavaScript: validate a non-empty goal. | [JavaScript.info](https://javascript.info/) | Form validation and JSON output. |
| 5 | Git: write a useful commit message. | [Git Book](https://git-scm.com/book/en/v2) | Versioned repo, README, changelog. |
| 6 | TypeScript: define a project brief type. | [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html) | Typed intake model and validation. |
| 7 | Review: list three defects and one improvement. | [GitHub Skills](https://skills.github.com/) | Week-1 demo and retrospective. |
| 8 | HTTP: explain request vs response. | [MDN HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP) | Read-only API contract. |
| 9 | Backend: define a health endpoint. | [Node.js Learn](https://nodejs.org/en/learn) | Minimal validated API. |
| 10 | SQL: write one SELECT on toy data. | [SQLBolt](https://sqlbolt.com/) | Project, task, evidence tables. |
| 11 | PostgreSQL: identify primary and foreign keys. | [PostgreSQL Tutorial](https://www.postgresql.org/docs/current/tutorial.html) | Relational schema and migration draft. |
| 12 | Data modelling: define a KPI numerator and denominator. | [dbt Learn](https://learn.getdbt.com/) | KPI dictionary with owner, grain, freshness. |
| 13 | Python: calculate a simple rate. | [Python Tutorial](https://docs.python.org/3/tutorial/) | Data-quality/KPI script. |
| 14 | Review: add a negative test. | [pytest](https://docs.pytest.org/en/stable/) | Tested API/data prototype. |
| 15 | Testing: write expected output first. | [Vitest](https://vitest.dev/guide/) | Unit tests for intake and KPI rules. |
| 16 | Browser tests: describe one user journey. | [Playwright](https://playwright.dev/docs/intro) | Automated happy-path browser test. |
| 17 | Security: classify a field. | [OWASP Top 10](https://owasp.org/www-project-top-ten/) | Threat model and data rules. |
| 18 | Auth: define least privilege. | [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) | Role matrix and deny-by-default tests. |
| 19 | CI: list required merge checks. | [GitHub Actions](https://docs.github.com/en/actions) | Lint/test/dependency workflow. |
| 20 | Observability: define one safe event. | [OpenTelemetry](https://opentelemetry.io/docs/) | Structured logs and dashboard spec. |
| 21 | Review: compare test rate and open risks. | [DORA](https://dora.dev/) | Quality report and release checklist. |
| 22 | Retrieval: identify source version and date. | [pgvector](https://github.com/pgvector/pgvector) | Source catalogue and sample-text retrieval. |
| 23 | AI output: define a recommendation JSON schema. | [OpenAI API docs](https://platform.openai.com/docs/) | Structured, evidence-linked recommendation. |
| 24 | Agent workflow: define an allowed and disallowed tool. | [Model Context Protocol](https://modelcontextprotocol.io/introduction) | Single-tool read-only workflow with permissions. |
| 25 | Evaluation: write expected and failure cases. | [Promptfoo](https://www.promptfoo.dev/docs/intro/) | Repeatable grounding and safety evaluation suite. |
| 26 | Workflow: draw three states and a human gate. | [Temporal docs](https://docs.temporal.io/) | Local workflow simulation. |
| 27 | Caching: ask whether measurements justify a cache. | [Redis docs](https://redis.io/docs/latest/) | Cache decision note; implement only if justified. |
| 28 | Deployment: list environment variable names, not values. | [Docker Get Started](https://docs.docker.com/get-started/) | Containerized staging prototype and rollback plan. |
| 29 | Integration: map a domain request to Q/Z/QZ/QQQ/SIN. | [C4 model](https://c4model.com/) | Architecture, ownership, contracts, evidence map. |
| 30 | Capstone: write acceptance criteria before coding. | [NIST AI RMF](https://www.nist.gov/itl/ai-risk-management-framework) | i0.0 System Foundry v0.1: local-first intake → classify → plan → proposal → test → evaluate → approval queue, synthetic data, audit, versions, human release gate. |

## 100 action register
### Discover and frame (01–20)
01 Diagnose current level. 02 Select one primary outcome. 03 Choose first user group. 04 Write problem statement. 05 Separate facts from assumptions. 06 Identify supported decision. 07 Define scope. 08 Classify data. 09 Name accountable owner. 10 Identify local rules. 11 Set baseline. 12 Define success/failure thresholds. 13 Record accessibility/language needs. 14 Define provenance. 15 Create glossary/data dictionary. 16 Map to Q/Z/QZ/QQQ/SIN. 17 Verify existing links. 18 Record unknowns. 19 Prioritize value/risk/effort/reversibility. 20 Approve bounded scope.
### Platform foundation (21–40)
21 Create versioned repository. 22 Add README/contribution rules. 23 Add architecture decision records. 24 Define typed schemas. 25 Validate inputs. 26 Build accessible UI shell. 27 Add local synthetic-data persistence. 28 Define migrations. 29 Add API contracts. 30 Add role matrix. 31 Deny by default. 32 Add audit events. 33 Inventory dependencies. 34 Scan secrets. 35 Add lint/format. 36 Add unit tests. 37 Add integration tests. 38 Add browser tests. 39 Add exact-head CI. 40 Document reproducible setup.
### Intelligence modules (41–60)
41 Create source registry. 42 Add freshness/trust labels. 43 Ingest approved sample data. 44 Deduplicate. 45 Extract metadata. 46 Retrieve with citations. 47 Define structured outputs. 48 Add recommendation rubric. 49 Label confidence/uncertainty. 50 Abstain on weak evidence. 51 Define one specialist interface. 52 Create capability registry. 53 Add routing rules. 54 Add state machine. 55 Bound retries/timeouts. 56 Set cost/latency budgets. 57 Build evaluation set. 58 Add regression evaluations. 59 Capture consented feedback. 60 Version learning notes; no silent policy changes.
### Assurance and operations (61–80)
61 Threat-model. 62 Minimize data. 63 Test authorization. 64 Test prompt injection. 65 Allowlist tools. 66 Test tenant isolation if relevant. 67 Test backup/restore. 68 Test retention/deletion. 69 Add privacy-safe telemetry. 70 Track errors/availability. 71 Define incident severity. 72 Write rollback runbook. 73 Create isolated staging. 74 Run synthetic acceptance tests. 75 Independent review. 76 Record open risks. 77 Generate SBOM. 78 Validate accessibility. 79 Capstone acceptance review. 80 Keep production HOLD until evidence and approvals.
### Learn and scale (81–100)
81 Compare learning vs baseline. 82 Find top blockers. 83 Measure task time. 84 Measure test pass rate. 85 Measure defect escape. 86 Measure source freshness. 87 Rate recommendation usefulness. 88 Measure workflow cost. 89 Measure p95 latency if relevant. 90 Review false positives/negatives. 91 Retire unused modules. 92 Consolidate duplicates. 93 Promote tested reusable components. 94 Add country/sector templates with expert review. 95 Add localization tests. 96 Add authorized connectors only. 97 Re-run security/regression tests. 98 Publish monthly learning report. 99 Prioritize next cycle from evidence. 100 Require human approval for high-risk integration/release.

## KPI formulas
- Task completion = completed planned tasks / planned tasks × 100.
- Learning gain = (post score − baseline score) / max(1, baseline score) × 100; show raw scores too.
- Test pass rate = passed / executed × 100.
- Evidence coverage = requirements with current linked evidence / total requirements × 100.
- Source freshness = sources within defined freshness window / sources used × 100.
- Defect escape = post-acceptance defects / all discovered defects × 100.
- Human override = recommendations changed/rejected / reviewed recommendations × 100; investigate, do not blindly minimize.
- Cost per workflow = attributable cost / completed workflows.
- Availability = successful eligible requests / eligible requests × 100.
- Risk closure = verified closed high-priority risks / total high-priority risks × 100.
Do not let an aggregate score conceal a critical safety, privacy, or security failure.

## Before / during / after learning cycle
- Before: retrieve notes/version; check calendar capacity; choose one outcome; list prerequisites, risk, tiny starter task.
- During: log decisions, sources, code changes, tests, time, confidence, blockers.
- After: run tests; compare to rubric; record changes and rationale; update KPIs; seek human review; create one next-best task. Never silently alter policy or permissions.

## Release gates
IDEA → SCOPED → DESIGN_REVIEW → SANDBOX_BUILD → TESTED → INDEPENDENT_REVIEW → STAGING_ACCEPTED → ROLLBACK_VERIFIED → RELEASE_APPROVED → RELEASED.
Technical PASS is not release approval. Missing evidence, failed checks, stale source, untrusted identity, or absent review means HOLD.

## Hour 1 — begin now
1. Understand (12m): distinguish a need, feature, and measurable outcome. One-minute starter: A user needs a capability because of evidence.
2. Build (18m): open the supplied offline i0_0_hour1_intake_lab.html; load safe example; edit name and goal; assess.
3. Intelligence/data (15m): inspect JSON fields: goal, domain, classification, autonomy, success measure, Q/Z/QZ/QQQ/SIN. Mark one assumption UNKNOWN.
4. Assure (10m): verify no sensitive data and no external calls; inspect review-required behavior for high-impact and live execution.
5. Reflect (5m): save JSON; note one learning, one question, one risk, and next task.
Acceptance: complete brief, measurable success, no personal/secrets, no live external action, clear next step.

## Evaluation rubric
Score 0–4 each: requirements, correctness, evidence, tests, security/privacy, usability/accessibility, maintainability, reflection. Total /32. Below 20: revise. Any critical privacy/security failure: stop regardless of score.

## Baseline recommendation
Start with a local-first, single-user, synthetic-data System Foundry. Build intake, evidence registry, module interface, evaluation harness, approval queue before multi-agent orchestration or extra databases. PostgreSQL when durable multi-user data is needed; add Redis, Kafka, vector stores, Kubernetes, or multiple agent frameworks only when measured requirements justify them.