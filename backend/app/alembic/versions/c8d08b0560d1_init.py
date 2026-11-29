"""init

Revision ID: c8d08b0560d1
Revises:
Create Date: 2026-11-20 18:26:11.960956

"""

from collections.abc import Sequence

# revision identifiers, used by Alembic.
revision: str = "c8d08b0560d1"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""


def downgrade() -> None:
    """Downgrade schema."""
