"""Initial QQQ Omega Core schema.

Revision ID: 0001_qqq_omega_core
"""
from alembic import op
from pathlib import Path

revision = "0001_qqq_omega_core"
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    sql_path = Path(__file__).resolve().parents[2] / "db" / "migrations" / "0001_qqq_omega_core.sql"\n    sql = sql_path.read_text(encoding="utf-8")
    op.execute(sql)

def downgrade():
    # Explicitly destructive rollback is intentionally not automated.
    raise RuntimeError("Destructive downgrade is disabled; restore from a reviewed backup/rollback plan.")
