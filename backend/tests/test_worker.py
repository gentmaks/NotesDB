"""Lifecycle tests for the provider-neutral image-processing worker."""

from __future__ import annotations

from app.database import get_session_factory
from app.models import Course, Note, ProcessingJob
from app.worker import claim_next_image_job, retry_failed_job, run_worker_once


class _RecordingService:
    def __init__(self) -> None:
        self.job_ids: list[int] = []

    def process(self, job_id: int) -> None:
        self.job_ids.append(job_id)


class _FailingService:
    def process(self, job_id: int) -> None:
        raise RuntimeError(f"private storage unavailable for job {job_id}")


def _queued_job() -> tuple[Note, ProcessingJob]:
    session = get_session_factory()()
    try:
        course = session.query(Course).first()
        assert course is not None
        note = Note(
            author_id=course.owner_professor_id,
            course_id=course.id,
            title="Worker test note",
            source_type="image_pipeline",
            status="queued",
            visibility="private",
        )
        session.add(note)
        session.flush()
        job = ProcessingJob(note_id=note.id, stage="image_to_tex", status="queued")
        session.add(job)
        session.commit()
        session.refresh(note)
        session.refresh(job)
        return note, job
    finally:
        session.close()


def test_worker_claims_and_completes_one_job() -> None:
    note, job = _queued_job()
    service = _RecordingService()

    assert run_worker_once(service) == job.id
    assert service.job_ids == [job.id]
    assert run_worker_once(service) is None

    session = get_session_factory()()
    try:
        stored_job = session.get(ProcessingJob, job.id)
        stored_note = session.get(Note, note.id)
        assert stored_job is not None
        assert stored_job.status == "succeeded"
        assert stored_job.attempt_count == 1
        assert stored_job.started_at is not None
        assert stored_job.finished_at is not None
        assert stored_note is not None
        assert stored_note.status == "processing"
    finally:
        session.close()


def test_worker_failure_is_observable_and_can_be_retried() -> None:
    note, job = _queued_job()

    assert run_worker_once(_FailingService()) == job.id
    session = get_session_factory()()
    try:
        stored_job = session.get(ProcessingJob, job.id)
        stored_note = session.get(Note, note.id)
        assert stored_job is not None
        assert stored_job.status == "failed"
        assert "RuntimeError: private storage unavailable" in (stored_job.error or "")
        assert stored_note is not None
        assert stored_note.status == "failed"
        assert retry_failed_job(session, job.id)
        session.commit()
    finally:
        session.close()

    service = _RecordingService()
    assert run_worker_once(service) == job.id
    session = get_session_factory()()
    try:
        stored_job = session.get(ProcessingJob, job.id)
        stored_note = session.get(Note, note.id)
        assert stored_job is not None
        assert stored_job.status == "succeeded"
        assert stored_job.attempt_count == 2
        assert stored_note is not None
        assert stored_note.status == "processing"
    finally:
        session.close()


def test_claimed_job_cannot_be_claimed_by_another_worker() -> None:
    _, job = _queued_job()
    first = get_session_factory()()
    try:
        claimed = claim_next_image_job(first)
        assert claimed is not None
        assert claimed.id == job.id
        first.commit()
    finally:
        first.close()

    second = get_session_factory()()
    try:
        assert claim_next_image_job(second) is None
    finally:
        second.close()
