"""Keep rendered TeX on the job until the artifact-storage step.

Revision ID: 0006_tex_intermediate
Revises: 0005_vision_result
Create Date: 2026-11-28
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa


revision = "0006_tex_intermediate"
down_revision = "0005_vision_result"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("processing_jobs", sa.Column("rendered_tex", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("processing_jobs", "rendered_tex")
