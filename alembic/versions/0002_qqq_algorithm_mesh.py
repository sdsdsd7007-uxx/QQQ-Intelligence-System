"""QQQ Omega Algorithm Mesh and REC metrics.

Revision ID: 0002_qqq_algorithm_mesh
"""
from alembic import op
from pathlib import Path

revision = "0002_qqq_algorithm_mesh"
down_revision = "0001_qqq_omega_core"
branch_labels = None
depends_on = None

def upgrade():
    sql_path = Path(__file__).resolve().parents[2] / "db" / "migrations" / "0002_qqq_algorithm_mesh.sql"
    op.execute(sql_path.read_text(encoding="utf-8"))

def downgrade():
    raise RuntimeError("Destructive downgrade is disabled; use a separately reviewed recovery plan.")
