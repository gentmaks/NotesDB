"""Provider-neutral worker lifecycle for durable note-processing jobs."""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime, timezone
from typing import Protocol

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_session_factory
from app.models import Note, ProcessingJob


class ProcessingService(Protocol):
    """A processing implementation invoked by the worker after a job is claimed.

    A service receives only a durable job identifier. It can open its own
    database transaction and use private storage; the worker does not know
    which provider or model performs the work.
    """

    def process(self, job_id: int) -> None:
        """Complete the processing work represented by ``job_id``."""


SessionFactory = Callable[[], Session]


def _open_session() -> Session:
    """Create one request-independent database session for worker work."""
    return get_session_factory()()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _actionable_error(exc: Exception) -> str:
    """Keep an operator-useful error without allowing unbounded DB values."""
    message = " ".join(str(exc).split()) or "no error message supplied"
    return f"{type(exc).__name__}: {message}"[:1000]


def claim_next_image_job(session: Session) -> ProcessingJob | None:
    """Atomically claim one queued image job using PostgreSQL row locking."""
    job = session.scalar(
        select(ProcessingJob)
        .where(
            ProcessingJob.stage == "image_to_tex",
            ProcessingJob.status == "queued",
        )
        .order_by(ProcessingJob.created_at, ProcessingJob.id)
        .with_for_update(skip_locked=True)
        .limit(1)
    )
    if job is None:
        return None

    job.status = "running"
    job.started_at = _now()
    job.finished_at = None
    job.error = None
    job.attempt_count += 1
    note = session.get(Note, job.note_id)
    if note is not None:
        note.status = "processing"
    return job


def mark_job_succeeded(session: Session, job_id: int) -> bool:
    """Complete a running job once; returns false for stale worker completions."""
    job = session.scalar(
        select(ProcessingJob)
        .where(ProcessingJob.id == job_id)
        .with_for_update()
    )
    if job is None or job.status != "running":
        return False
    job.status = "succeeded"
    job.finished_at = _now()
    job.error = None
    return True


def mark_job_failed(session: Session, job_id: int, exc: Exception) -> bool:
    """Record a failed running job and a safe-to-store actionable error."""
    job = session.scalar(
        select(ProcessingJob)
        .where(ProcessingJob.id == job_id)
        .with_for_update()
    )
    if job is None or job.status != "running":
        return False
    job.status = "failed"
    job.finished_at = _now()
    job.error = _actionable_error(exc)
    note = session.get(Note, job.note_id)
    if note is not None:
        note.status = "failed"
    return True


def retry_failed_job(session: Session, job_id: int) -> bool:
    """Safely make one failed image job eligible for another worker attempt."""
    job = session.scalar(
        select(ProcessingJob)
        .where(ProcessingJob.id == job_id, ProcessingJob.stage == "image_to_tex")
        .with_for_update()
    )
    if job is None or job.status != "failed":
        return False
    job.status = "queued"
    job.started_at = None
    job.finished_at = None
    note = session.get(Note, job.note_id)
    if note is not None:
        note.status = "queued"
    return True


def run_worker_once(
    service: ProcessingService, *, session_factory: SessionFactory = _open_session
) -> int | None:
    """Claim, run, and finalize at most one queued image-to-TeX job.

    The claim is committed before the service executes, so a slow provider
    cannot hold a database transaction open. A second worker observes the
    ``running`` status and cannot claim the same job.
    """
    claim_session = session_factory()
    try:
        job = claim_next_image_job(claim_session)
        if job is None:
            claim_session.rollback()
            return None
        job_id = job.id
        claim_session.commit()
    except Exception:
        claim_session.rollback()
        raise
    finally:
        claim_session.close()

    try:
        service.process(job_id)
    except Exception as exc:
        final_session = session_factory()
        try:
            mark_job_failed(final_session, job_id, exc)
            final_session.commit()
        except Exception:
            final_session.rollback()
            raise
        finally:
            final_session.close()
        return job_id

    final_session = session_factory()
    try:
        mark_job_succeeded(final_session, job_id)
        final_session.commit()
    except Exception:
        final_session.rollback()
        raise
    finally:
        final_session.close()
    return job_id
