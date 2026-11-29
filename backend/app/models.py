"""SQLAlchemy models used by the initial note-upload workflow."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Identity,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, TSVECTOR
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    """Base class for NotesDB's mapped workflow tables."""


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    email: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    role: Mapped[str] = mapped_column(Text, nullable=False)
    accessibility_preferences: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, server_default="'{}'::jsonb"
    )
    training_completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        CheckConstraint("role IN ('student', 'professor', 'admin')", name="users_role_check"),
    )


class Course(Base):
    __tablename__ = "courses"

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    code: Mapped[str] = mapped_column(Text, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    term: Mapped[str] = mapped_column(Text, nullable=False)
    owner_professor_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (UniqueConstraint("code", "term", name="courses_code_term_key"),)


class Enrollment(Base):
    __tablename__ = "enrollments"

    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    course_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("courses.id", ondelete="CASCADE"), primary_key=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class Note(Base):
    __tablename__ = "notes"

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    author_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id"), nullable=False)
    course_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("courses.id"), nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    lecture_date: Mapped[date | None] = mapped_column(Date)
    source_type: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default="'processing'"
    )
    visibility: Mapped[str] = mapped_column(Text, nullable=False, server_default="'private'")
    extracted_text: Mapped[str] = mapped_column(Text, nullable=False, server_default="''")
    search_vector: Mapped[str | None] = mapped_column(TSVECTOR)
    accessibility_report: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    accessibility_score: Mapped[Decimal | None] = mapped_column(Numeric(5, 4))
    accessibility_checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        CheckConstraint(
            "source_type IN ('typeset', 'image_pipeline')", name="notes_source_type_check"
        ),
        CheckConstraint(
            "status IN ('queued', 'processing', 'needs_review', 'published', 'failed')",
            name="notes_status_check",
        ),
        CheckConstraint(
            "visibility IN ('private', 'course', 'public')", name="notes_visibility_check"
        ),
        CheckConstraint(
            "accessibility_score BETWEEN 0 AND 1", name="notes_accessibility_score_check"
        ),
    )


class NoteFile(Base):
    __tablename__ = "note_files"

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    note_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("notes.id", ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(Text, nullable=False)
    original_filename: Mapped[str] = mapped_column(Text, nullable=False)
    bucket: Mapped[str] = mapped_column(Text, nullable=False)
    object_key: Mapped[str] = mapped_column(Text, nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    mime_type: Mapped[str] = mapped_column(Text, nullable=False)
    size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    upload_state: Mapped[str] = mapped_column(
        Text, nullable=False, server_default="'pending'"
    )
    upload_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    upload_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    upload_failure_reason: Mapped[str | None] = mapped_column(Text)
    alt_text: Mapped[str | None] = mapped_column(Text)
    alt_text_status: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        CheckConstraint(
            "kind IN ('original_image', 'tex_source', 'compiled_pdf', 'accessible_html')",
            name="note_files_kind_check",
        ),
        CheckConstraint("size_bytes >= 0", name="note_files_size_bytes_check"),
        CheckConstraint(
            "upload_state IN ('pending', 'verified', 'failed', 'expired')",
            name="note_files_upload_state_check",
        ),
        CheckConstraint(
            "alt_text_status IN ('missing', 'auto_draft', 'author_verified')",
            name="note_files_alt_text_status_check",
        ),
        UniqueConstraint("bucket", "object_key", name="note_files_bucket_object_key_key"),
    )


class ProcessingJob(Base):
    """A durable, independently claimable step in a note-processing workflow."""

    __tablename__ = "processing_jobs"

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    note_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("notes.id", ondelete="CASCADE"), nullable=False
    )
    stage: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default="'queued'"
    )
    error: Mapped[str | None] = mapped_column(Text)
    result: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    rendered_tex: Mapped[str | None] = mapped_column(Text)
    attempt_count: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default="0"
    )
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        CheckConstraint(
            "stage IN ('ocr', 'latex', 'topic_tagging', 'compile', "
            "'accessibility_check', 'image_to_tex')",
            name="processing_jobs_stage_check",
        ),
        CheckConstraint(
            "status IN ('queued', 'running', 'succeeded', 'failed')",
            name="processing_jobs_status_check",
        ),
        CheckConstraint("attempt_count >= 0", name="processing_jobs_attempt_count_check"),
        UniqueConstraint("note_id", "stage", name="processing_jobs_note_id_stage_key"),
    )
