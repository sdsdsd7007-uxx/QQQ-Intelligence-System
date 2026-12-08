"""QQQ OMEGA-X federated fabrics and capability registry.

Revision ID: 0003_qqq_omega_x_fabrics
"""
from alembic import op
from pathlib import Path

revision = "0003_qqq_omega_x_fabrics"
down_revision = "0002_qqq_algorithm_mesh"
branch_labels = None
depends_on = None


def upgrade():
    sql_path = Path(__file__).resolve().parents[2] / "db" / "migrations" / "0003_qqq_omega_x_federated_fabrics.sql"
    op.execute(sql_path.read_text(encoding="utf-8"))


def downgrade():
    raise RuntimeError("Destructive downgrade is disabled; use a separately reviewed backup and recovery plan.")
