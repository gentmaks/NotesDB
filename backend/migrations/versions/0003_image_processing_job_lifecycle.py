"""Add the durable image-to-TeX processing-job lifecycle.

Revision ID: 0003_image_job_lifecycle
Revises: 0002_note_file_upload_state
Create Date: 2026-11-28
"""

from __future__ import annotations

from alembic import op


revision = "0003_image_job_lifecycle"
down_revision = "0002_note_file_upload_state"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_constraint("notes_status_check", "notes", type_="check")
    op.create_check_constraint(
        "notes_status_check",
        "notes",
        "status IN ('queued', 'processing', 'needs_review', 'published', 'failed')",
    )
    op.drop_constraint("processing_jobs_stage_check", "processing_jobs", type_="check")
    op.create_check_constraint(
        "processing_jobs_stage_check",
        "processing_jobs",
        "stage IN ('ocr', 'latex', 'topic_tagging', 'compile', "
        "'accessibility_check', 'image_to_tex')",
    )
    op.create_unique_constraint(
        "processing_jobs_note_id_stage_key", "processing_jobs", ["note_id", "stage"]
    )


def downgrade() -> None:
    op.drop_constraint("processing_jobs_note_id_stage_key", "processing_jobs", type_="unique")
    op.drop_constraint("processing_jobs_stage_check", "processing_jobs", type_="check")
    op.create_check_constraint(
        "processing_jobs_stage_check",
        "processing_jobs",
        "stage IN ('ocr', 'latex', 'topic_tagging', 'compile', 'accessibility_check')",
    )
    op.drop_constraint("notes_status_check", "notes", type_="check")
    op.create_check_constraint(
        "notes_status_check",
        "notes",
        "status IN ('processing', 'needs_review', 'published', 'failed')",
    )
