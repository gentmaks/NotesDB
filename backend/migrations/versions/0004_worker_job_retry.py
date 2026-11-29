"""Track worker attempt counts for retryable image jobs.

Revision ID: 0004_worker_job_retry
Revises: 0003_image_job_lifecycle
Create Date: 2026-11-28
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa


revision = "0004_worker_job_retry"
down_revision = "0003_image_job_lifecycle"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "processing_jobs",
        sa.Column("attempt_count", sa.Integer(), nullable=False, server_default=sa.text("0")),
    )
    op.create_check_constraint(
        "processing_jobs_attempt_count_check", "processing_jobs", "attempt_count >= 0"
    )


def downgrade() -> None:
    op.drop_constraint(
        "processing_jobs_attempt_count_check", "processing_jobs", type_="check"
    )
    op.drop_column("processing_jobs", "attempt_count")
