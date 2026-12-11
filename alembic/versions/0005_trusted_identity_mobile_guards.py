"""Trusted tenant identity context and mobile execution-boundary guards.

Revision ID: 0005_trusted_identity_mobile_guards
"""
from alembic import op
from pathlib import Path

revision = "0005_trusted_identity_mobile_guards"
down_revision = "0004_omega_mobile_fabric"
branch_labels = None
depends_on = None


def upgrade():
    sql_path = Path(__file__).resolve().parents[2] / "db" / "migrations" / "0005_trusted_identity_mobile_guards.sql"
    op.execute(sql_path.read_text(encoding="utf-8"))


def downgrade():
    raise RuntimeError(
        "Destructive downgrade is disabled; use a separately reviewed backup and recovery plan."
    )
