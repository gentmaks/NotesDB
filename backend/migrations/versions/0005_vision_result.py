"""Persist validated image-transcription results on processing jobs.

Revision ID: 0005_vision_result
Revises: 0004_worker_job_retry
Create Date: 2026-11-28
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "0005_vision_result"
down_revision = "0004_worker_job_retry"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "processing_jobs", sa.Column("result", postgresql.JSONB(), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("processing_jobs", "result")
