# QQQ Omega API prototype

## Contents
- `openapi/qqq-omega.openapi.yaml`: authored OpenAPI 3.1 contract.
- `omega_api/main.py`: FastAPI advisory prototype with short-lived JWT bearer tokens and role checks.
- `db/migrations/0001_qqq_omega_core.sql`: PostgreSQL schema, relational constraints, audit events and tenant RLS policies.
- `alembic/versions/0001_qqq_omega_core.py`: migration entry point.
- `tests/test_omega_api.py`: authentication, authorization, hard-stop and non-execution tests.

## Run locally
```bash
python -m venv .venv
. .venv/bin/activate
pip install -r requirements-omega.txt
pytest -q tests/test_omega_api.py
uvicorn omega_api.main:app --reload
```

The local demo token endpoint uses hard-coded demonstration credentials. It is for isolated tests only. Before any shared environment, replace it with a trusted OIDC/OAuth2 identity provider, rotate `QQQ_JWT_SECRET`, store secrets in a managed secret store, enforce TLS, rate-limit authentication, and persist principals/roles in the identity platform. The API prototype does not connect to PostgreSQL yet; schema and migration are a separate foundation artifact.

## Governance invariants
- Intelligence endpoints are advisory and return no execution authority.
- A review pass is not a release approval or execution grant.
- Critical hazards are non-compensable hard stops.
- Evidence, safety, governance and risk gates are evaluated separately from the weighted wisdom score.
- Production remains HOLD pending exact-head CI, independent human review, trusted identity integration, staging acceptance, rollback evidence and explicit release approval.

## Important limitations
This is a prototype, not a production service. Demo users are not production identity. Tenant RLS policies require the application transaction to set `app.tenant_id` and use a database role that does not bypass row-level security. The Alembic downgrade intentionally refuses destructive rollback; a separately reviewed recovery plan is required.
