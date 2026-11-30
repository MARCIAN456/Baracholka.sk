"""add shipping_price to delivery

Revision ID: a3c9d2f1b7e4
Revises: 570a20e4b0e7
Create Date: 2026-11-30 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a3c9d2f1b7e4'
down_revision: Union[str, Sequence[str], None] = '570a20e4b0e7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('delivery', sa.Column('shipping_price', sa.Float(), nullable=False, server_default='0'))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('delivery', 'shipping_price')
