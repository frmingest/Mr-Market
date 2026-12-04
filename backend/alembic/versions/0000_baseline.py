"""Empty baseline: no tables yet. Alembic itself creates `alembic_version`.

The first real migration (S401's 0001_initial) names this one as its down_revision. Keeping a baseline lets CI run the
migrations job for real: up, down one step, up again, and exactly one head.

Revision ID: 0000
Revises:
Create Date: 2026-12-04
"""

from collections.abc import Sequence

# revision identifiers, used by Alembic.
revision: str = "0000"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
