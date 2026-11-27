"""Track pending direct uploads in note_files.

Revision ID: 0002_note_file_upload_state
Revises: 0001_initial_schema
Create Date: 2026-11-27
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "0002_note_file_upload_state"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Backfill the filename before making it required so this revision remains
    # safe if it is applied to a database that already has note file records.
    op.add_column("note_files", sa.Column("original_filename", sa.Text(), nullable=True))
    op.execute(
        """
        UPDATE note_files
        SET original_filename = regexp_replace(object_key, '^.*/', '')
        WHERE original_filename IS NULL
        """
    )
    op.alter_column("note_files", "original_filename", nullable=False)
    op.add_column(
        "note_files",
        sa.Column(
            "upload_state",
            sa.Text(),
            nullable=False,
            server_default=sa.text("'pending'"),
        ),
    )
    op.add_column(
        "note_files",
        sa.Column("upload_expires_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "note_files",
        sa.Column("upload_verified_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "note_files",
        sa.Column("upload_failure_reason", sa.Text(), nullable=True),
    )
    op.create_check_constraint(
        "note_files_upload_state_check",
        "note_files",
        "upload_state IN ('pending', 'verified', 'failed', 'expired')",
    )
    op.execute(
        """
        CREATE INDEX note_files_pending_expiry_idx
        ON note_files (upload_expires_at)
        WHERE upload_state = 'pending'
        """
    )


def downgrade() -> None:
    op.execute("DROP INDEX note_files_pending_expiry_idx")
    op.drop_constraint("note_files_upload_state_check", "note_files", type_="check")
    op.drop_column("note_files", "upload_failure_reason")
    op.drop_column("note_files", "upload_verified_at")
    op.drop_column("note_files", "upload_expires_at")
    op.drop_column("note_files", "upload_state")
    op.drop_column("note_files", "original_filename")
