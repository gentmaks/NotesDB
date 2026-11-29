"""HTTP endpoints for the first NotesDB development workflow."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from pathlib import PurePath
from typing import Annotated, Literal

from botocore.exceptions import BotoCoreError, ClientError
from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import or_, select
from sqlalchemy.dialects.postgresql import insert as postgres_insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.auth import CurrentActorDependency
from app.config import Settings, get_settings
from app.database import check_database_connection, get_db_session
from app.models import Course, Enrollment, Note, NoteFile, ProcessingJob, User
from app.storage import ObjectInspection, get_storage


router = APIRouter()

SessionDependency = Annotated[Session, Depends(get_db_session)]


class UploadFileRequest(BaseModel):
    """The client-side facts that must match the eventual S3 object."""

    model_config = ConfigDict(extra="forbid")

    kind: Literal["original_image", "tex_source", "compiled_pdf"]
    filename: str = Field(min_length=1, max_length=255)
    mime_type: str = Field(min_length=1, max_length=255)
    size_bytes: int = Field(ge=1)
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")

    @field_validator("filename")
    @classmethod
    def clean_filename(cls, value: str) -> str:
        value = value.strip()
        if not value or any(ord(character) < 32 for character in value):
            raise ValueError("filename must be a non-empty printable string")
        return value

    @field_validator("mime_type")
    @classmethod
    def normalize_mime_type(cls, value: str) -> str:
        value = value.strip().lower()
        if not value or ";" in value:
            raise ValueError("mime_type must be a bare MIME type")
        return value


class CreateNoteRequest(BaseModel):
    """Create one note and one pending source-file upload."""

    model_config = ConfigDict(extra="forbid")

    course_id: int = Field(gt=0)
    title: str = Field(min_length=1, max_length=500)
    lecture_date: date | None = None
    source_type: Literal["typeset", "image_pipeline"]
    file: UploadFileRequest

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("title must not be blank")
        return value


class CourseSummary(BaseModel):
    id: int
    code: str
    title: str
    term: str
    owner_professor_id: int


class CurrentUserResponse(BaseModel):
    id: int
    name: str
    email: str
    role: Literal["student", "professor", "admin"]


class CreateCourseRequest(BaseModel):
    """The fields a professor may choose when creating their own course."""

    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1, max_length=50)
    title: str = Field(min_length=1, max_length=500)
    term: str = Field(min_length=1, max_length=100)

    @field_validator("code", "title", "term")
    @classmethod
    def clean_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("value must not be blank")
        return value


class CreateEnrollmentRequest(BaseModel):
    """Add an existing account to a course owned by the current professor."""

    model_config = ConfigDict(extra="forbid")

    user_id: int = Field(gt=0)


class EnrollmentResponse(BaseModel):
    user_id: int
    course_id: int


class DevelopmentContextResponse(BaseModel):
    actor_id: int
    actor_email: str
    courses: list[CourseSummary]


class NoteResponse(BaseModel):
    id: int
    author_id: int
    course_id: int
    title: str
    lecture_date: date | None
    source_type: str
    status: str
    visibility: str
    failure_message: str | None = None


class NoteFileResponse(BaseModel):
    id: int
    note_id: int
    kind: str
    original_filename: str
    bucket: str
    object_key: str
    sha256: str
    mime_type: str
    size_bytes: int
    upload_state: str
    upload_expires_at: datetime | None
    upload_verified_at: datetime | None
    upload_failure_reason: str | None


class UploadTargetResponse(BaseModel):
    url: str
    headers: dict[str, str]
    expires_in: int
    expires_at: datetime


class CreateNoteResponse(BaseModel):
    note: NoteResponse
    file: NoteFileResponse
    upload: UploadTargetResponse


class CompleteUploadResponse(BaseModel):
    note: NoteResponse
    file: NoteFileResponse


class LatestNoteDownloadResponse(BaseModel):
    """One short-lived download target for the newest verified source note."""

    note: NoteResponse
    file: NoteFileResponse
    download_url: str
    expires_in: int


class NoteFileDownloadResponse(BaseModel):
    """A short-lived download target for one authorized verified artifact."""

    note: NoteResponse
    file: NoteFileResponse
    download_url: str
    expires_in: int


# The narrow input contract is deliberate: it makes the first direct-upload
# path easy to test and avoids accepting file types that no later worker can
# process yet.
_UPLOAD_SPECS: dict[tuple[str, str], dict[str, set[str]]] = {
    ("typeset", "tex_source"): {"application/x-tex": {".tex"}},
    ("typeset", "compiled_pdf"): {"application/pdf": {".pdf"}},
    ("image_pipeline", "original_image"): {
        "image/jpeg": {".jpg", ".jpeg"},
        "image/png": {".png"},
        "image/webp": {".webp"},
    },
}


def _note_response(note: Note, *, include_failure_message: bool = False) -> NoteResponse:
    return NoteResponse(
        id=note.id,
        author_id=note.author_id,
        course_id=note.course_id,
        title=note.title,
        lecture_date=note.lecture_date,
        source_type=note.source_type,
        status=note.status,
        visibility=note.visibility,
        failure_message=(
            "Image processing failed. Please retry or contact support."
            if include_failure_message and note.status == "failed"
            else None
        ),
    )


def _authorized_note_response(actor: User, note: Note) -> NoteResponse:
    """Return processing failure information only to the note's author.

    Job errors can contain useful operational detail, so API clients receive a
    stable, safe message instead of raw worker errors.
    """
    return _note_response(note, include_failure_message=note.author_id == actor.id)


def _course_response(course: Course) -> CourseSummary:
    return CourseSummary(
        id=course.id,
        code=course.code,
        title=course.title,
        term=course.term,
        owner_professor_id=course.owner_professor_id,
    )


def _user_response(actor: User) -> CurrentUserResponse:
    return CurrentUserResponse(
        id=actor.id,
        name=actor.name,
        email=actor.email,
        role=actor.role,
    )


def _file_response(note_file: NoteFile) -> NoteFileResponse:
    return NoteFileResponse(
        id=note_file.id,
        note_id=note_file.note_id,
        kind=note_file.kind,
        original_filename=note_file.original_filename,
        bucket=note_file.bucket,
        object_key=note_file.object_key,
        sha256=note_file.sha256,
        mime_type=note_file.mime_type,
        size_bytes=note_file.size_bytes,
        upload_state=note_file.upload_state,
        upload_expires_at=note_file.upload_expires_at,
        upload_verified_at=note_file.upload_verified_at,
        upload_failure_reason=note_file.upload_failure_reason,
    )


def _require_allowed_upload(request: CreateNoteRequest, settings: Settings) -> None:
    file = request.file
    if file.size_bytes > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"file size must not exceed {settings.max_upload_bytes} bytes",
        )

    mime_types = _UPLOAD_SPECS.get((request.source_type, file.kind))
    if mime_types is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="source_type and file.kind are not a supported upload combination",
        )

    extensions = mime_types.get(file.mime_type)
    if extensions is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="file MIME type is not supported for this upload kind",
        )

    extension = PurePath(file.filename).suffix.lower()
    if extension not in extensions:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="filename extension does not match the declared MIME type",
        )


def _accessible_course(session: Session, actor: User, course_id: int) -> Course:
    course = session.scalar(select(Course).where(Course.id == course_id))
    if course is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="course not found"
        )

    if not _has_course_access(session, actor, course):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="course access denied"
        )
    return course


def _has_course_access(session: Session, actor: User, course: Course) -> bool:
    """Return whether an actor owns or is enrolled in the course."""
    if course.owner_professor_id == actor.id:
        return True

    enrollment = session.scalar(
        select(Enrollment).where(
            Enrollment.course_id == course.id,
            Enrollment.user_id == actor.id,
        )
    )
    return enrollment is not None


def _available_courses(session: Session, actor: User) -> list[Course]:
    """Return exactly the courses the current actor owns or is enrolled in."""
    return (
        session.scalars(
            select(Course)
            .outerjoin(Enrollment, Enrollment.course_id == Course.id)
            .where(
                or_(
                    Course.owner_professor_id == actor.id,
                    Enrollment.user_id == actor.id,
                )
            )
            .order_by(Course.code, Course.term)
        )
        .unique()
        .all()
    )


def _owned_course(session: Session, actor: User, course_id: int) -> Course:
    """Return a course only when the current actor is its owning professor."""
    course = session.get(Course, course_id)
    if course is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="course not found"
        )
    if course.owner_professor_id != actor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="course ownership is required",
        )
    return course


def _can_view_note(session: Session, actor: User, note: Note) -> bool:
    """Apply the initial author/private/course/public visibility policy."""
    if note.author_id == actor.id:
        return True
    if note.visibility == "public":
        return True
    if note.visibility != "course":
        return False

    course = session.get(Course, note.course_id)
    return course is not None and _has_course_access(session, actor, course)


def _visible_note_or_not_found(session: Session, actor: User, note_id: int) -> Note:
    """Return a visible note without leaking inaccessible note identifiers."""
    note = session.get(Note, note_id)
    if note is None or not _can_view_note(session, actor, note):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="note not found"
        )
    return note


def _visible_verified_file_or_not_found(
    session: Session, actor: User, file_id: int
) -> tuple[Note, NoteFile]:
    """Return a verified file only when its parent note is visible to the actor."""
    note_file = session.get(NoteFile, file_id)
    if note_file is None or note_file.upload_state != "verified":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="note file not found"
        )

    note = session.get(Note, note_file.note_id)
    if note is None or not _can_view_note(session, actor, note):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="note file not found"
        )
    return note, note_file


def _commit_or_database_unavailable(session: Session) -> None:
    try:
        session.commit()
    except SQLAlchemyError as exc:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="database update could not be completed",
        ) from exc


def _enqueue_image_processing_job(session: Session, note: Note) -> None:
    """Queue one image-to-TeX job without duplicating repeated completions.

    The unique database constraint and PostgreSQL ``ON CONFLICT`` make this
    safe even if a browser retries completion while another request is in
    flight. This API route only creates durable work; it never runs a worker
    or invokes a model.
    """
    session.execute(
        postgres_insert(ProcessingJob)
        .values(note_id=note.id, stage="image_to_tex", status="queued")
        .on_conflict_do_nothing(constraint="processing_jobs_note_id_stage_key")
    )
    note.status = "queued"


def _mark_upload_failed(session: Session, note_file: NoteFile, reason: str) -> None:
    note_file.upload_state = "failed"
    note_file.upload_failure_reason = reason
    _commit_or_database_unavailable(session)


def _inspection_failure_reason(
    note_file: NoteFile, inspection: ObjectInspection
) -> str | None:
    """Return a client-safe explanation when S3 metadata differs from the intent."""
    if inspection.bucket != note_file.bucket or inspection.key != note_file.object_key:
        return "stored object identity did not match the pending file"
    if inspection.mime_type != note_file.mime_type:
        return "stored object MIME type did not match the pending file"
    if inspection.size_bytes != note_file.size_bytes:
        return "stored object size did not match the pending file"
    if inspection.checksum_sha256 and inspection.checksum_sha256 != note_file.sha256:
        return "stored object checksum did not match the pending file"
    if inspection.metadata_sha256 != note_file.sha256:
        return "stored object metadata checksum did not match the pending file"
    return None


@router.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    """Report success only after PostgreSQL answers a lightweight query."""
    try:
        check_database_connection()
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="database unavailable",
        ) from exc
    return {"status": "ok", "database": "ok"}


@router.get(
    "/dev/context", response_model=DevelopmentContextResponse, tags=["development"]
)
def development_context(
    actor: CurrentActorDependency,
    session: SessionDependency,
) -> DevelopmentContextResponse:
    """Show the locally configured actor and courses available to it."""
    courses = _available_courses(session, actor)
    return DevelopmentContextResponse(
        actor_id=actor.id,
        actor_email=actor.email,
        courses=[_course_response(course) for course in courses],
    )


@router.get("/me", response_model=CurrentUserResponse, tags=["accounts"])
def current_user(actor: CurrentActorDependency) -> CurrentUserResponse:
    """Return the account resolved by the current identity dependency."""
    return _user_response(actor)


@router.get("/courses", response_model=list[CourseSummary], tags=["courses"])
def list_courses(
    actor: CurrentActorDependency,
    session: SessionDependency,
) -> list[CourseSummary]:
    """List only the courses the current actor owns or is enrolled in."""
    return [_course_response(course) for course in _available_courses(session, actor)]


@router.post(
    "/courses",
    response_model=CourseSummary,
    status_code=status.HTTP_201_CREATED,
    tags=["courses"],
)
def create_course(
    request: CreateCourseRequest,
    actor: CurrentActorDependency,
    session: SessionDependency,
) -> CourseSummary:
    """Let a professor create a course which they automatically own."""
    if actor.role != "professor":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="only professors can create courses",
        )

    duplicate = session.scalar(
        select(Course).where(Course.code == request.code, Course.term == request.term)
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="a course with this code and term already exists",
        )

    course = Course(
        code=request.code,
        title=request.title,
        term=request.term,
        owner_professor_id=actor.id,
    )
    try:
        session.add(course)
        session.flush()
        _commit_or_database_unavailable(session)
    except HTTPException:
        session.rollback()
        raise

    return _course_response(course)


@router.post(
    "/courses/{course_id}/enrollments",
    response_model=EnrollmentResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["courses"],
)
def create_enrollment(
    course_id: int,
    request: CreateEnrollmentRequest,
    actor: CurrentActorDependency,
    session: SessionDependency,
    response: Response,
) -> EnrollmentResponse:
    """Enroll an existing user; repeated requests are deliberately idempotent."""
    _owned_course(session, actor, course_id)
    target = session.get(User, request.user_id)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="user not found"
        )

    enrollment = session.get(Enrollment, (target.id, course_id))
    if enrollment is None:
        enrollment = Enrollment(user_id=target.id, course_id=course_id)
        try:
            session.add(enrollment)
            _commit_or_database_unavailable(session)
        except HTTPException:
            session.rollback()
            raise
    else:
        response.status_code = status.HTTP_200_OK

    return EnrollmentResponse(user_id=target.id, course_id=course_id)


@router.get(
    "/courses/{course_id}/enrollments",
    response_model=list[EnrollmentResponse],
    tags=["courses"],
)
def list_enrollments(
    course_id: int,
    actor: CurrentActorDependency,
    session: SessionDependency,
) -> list[EnrollmentResponse]:
    """Let only the owning professor inspect a course's enrollment roster."""
    _owned_course(session, actor, course_id)
    enrollments = session.scalars(
        select(Enrollment)
        .where(Enrollment.course_id == course_id)
        .order_by(Enrollment.user_id)
    ).all()
    return [
        EnrollmentResponse(user_id=enrollment.user_id, course_id=enrollment.course_id)
        for enrollment in enrollments
    ]


@router.get(
    "/courses/{course_id}/notes",
    response_model=list[NoteResponse],
    tags=["notes"],
)
def list_course_notes(
    course_id: int,
    actor: CurrentActorDependency,
    session: SessionDependency,
) -> list[NoteResponse]:
    """List visible notes in a course the actor may access."""
    _accessible_course(session, actor, course_id)
    notes = session.scalars(
        select(Note)
        .where(
            Note.course_id == course_id,
            or_(
                Note.author_id == actor.id,
                Note.visibility.in_(("course", "public")),
            ),
        )
        .order_by(Note.created_at.desc(), Note.id.desc())
    ).all()
    return [_authorized_note_response(actor, note) for note in notes]


@router.get("/notes/{note_id}", response_model=NoteResponse, tags=["notes"])
def get_note(
    note_id: int,
    actor: CurrentActorDependency,
    session: SessionDependency,
) -> NoteResponse:
    """Return note metadata only when the visibility rule grants access."""
    return _authorized_note_response(actor, _visible_note_or_not_found(session, actor, note_id))


@router.get(
    "/note-files/{file_id}/download",
    response_model=NoteFileDownloadResponse,
    tags=["notes"],
)
def download_note_file(
    file_id: int,
    actor: CurrentActorDependency,
    session: SessionDependency,
) -> NoteFileDownloadResponse:
    """Issue a short-lived read URL for one visible, verified object only."""
    note, note_file = _visible_verified_file_or_not_found(session, actor, file_id)
    settings = get_settings()
    try:
        download_url = get_storage().create_download_url(
            key=note_file.object_key,
            filename=note_file.original_filename,
            expires_in=settings.upload_url_ttl_seconds,
        )
    except (BotoCoreError, ClientError, RuntimeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="object storage download target could not be created",
        ) from exc

    return NoteFileDownloadResponse(
        note=_authorized_note_response(actor, note),
        file=_file_response(note_file),
        download_url=download_url,
        expires_in=settings.upload_url_ttl_seconds,
    )


@router.post(
    "/notes",
    response_model=CreateNoteResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["notes"],
)
def create_note_with_upload(
    request: CreateNoteRequest,
    actor: CurrentActorDependency,
    session: SessionDependency,
) -> CreateNoteResponse:
    """Persist a pending note file and issue its direct-upload target.

    The temporary development identity boundary supplies the actor until the
    account milestone provides a real identity provider.
    """
    settings = get_settings()
    _require_allowed_upload(request, settings)

    try:
        _accessible_course(session, actor, request.course_id)
        note = Note(
            author_id=actor.id,
            course_id=request.course_id,
            title=request.title,
            lecture_date=request.lecture_date,
            source_type=request.source_type,
            status="processing",
            visibility="private",
        )
        session.add(note)
        session.flush()

        target = get_storage().create_upload_target(
            note_id=note.id,
            kind=request.file.kind,
            filename=request.file.filename,
            mime_type=request.file.mime_type,
            sha256=request.file.sha256,
            expires_in=settings.upload_url_ttl_seconds,
        )
        expires_at = datetime.now(timezone.utc) + timedelta(seconds=target.expires_in)
        note_file = NoteFile(
            note_id=note.id,
            kind=request.file.kind,
            original_filename=request.file.filename,
            bucket=target.bucket,
            object_key=target.key,
            sha256=request.file.sha256,
            mime_type=request.file.mime_type,
            size_bytes=request.file.size_bytes,
            upload_state="pending",
            upload_expires_at=expires_at,
        )
        session.add(note_file)
        session.flush()
        _commit_or_database_unavailable(session)
    except HTTPException:
        session.rollback()
        raise
    except (BotoCoreError, ClientError, RuntimeError, ValueError) as exc:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="object storage upload target could not be created",
        ) from exc
    except SQLAlchemyError as exc:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="note could not be created",
        ) from exc

    return CreateNoteResponse(
        note=_authorized_note_response(actor, note),
        file=_file_response(note_file),
        upload=UploadTargetResponse(
            url=target.url,
            headers=target.headers,
            expires_in=target.expires_in,
            expires_at=expires_at,
        ),
    )


@router.post(
    "/note-files/{file_id}/complete",
    response_model=CompleteUploadResponse,
    tags=["notes"],
)
def complete_note_file_upload(
    file_id: int,
    actor: CurrentActorDependency,
    session: SessionDependency,
) -> CompleteUploadResponse:
    """Verify a direct upload and transition its `note_files` record to verified."""
    note_file = session.scalar(
        select(NoteFile)
        .join(Note, Note.id == NoteFile.note_id)
        .where(NoteFile.id == file_id, Note.author_id == actor.id)
    )
    if note_file is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="note file not found"
        )

    note = session.get(Note, note_file.note_id)
    if note is None:  # Defensive; the foreign key makes this unreachable.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="note not found"
        )

    if note_file.upload_state == "verified":
        return CompleteUploadResponse(
            note=_authorized_note_response(actor, note), file=_file_response(note_file)
        )
    if note_file.upload_state != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"upload is already {note_file.upload_state}",
        )

    now = datetime.now(timezone.utc)
    if note_file.upload_expires_at is None or note_file.upload_expires_at <= now:
        note_file.upload_state = "expired"
        note_file.upload_failure_reason = "upload URL expired before verification"
        _commit_or_database_unavailable(session)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="upload URL has expired",
        )

    try:
        inspection = get_storage().inspect_object(key=note_file.object_key)
    except (BotoCoreError, ClientError, RuntimeError) as exc:
        _mark_upload_failed(session, note_file, "stored object could not be verified")
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="uploaded object could not be verified",
        ) from exc

    failure_reason = _inspection_failure_reason(note_file, inspection)
    if failure_reason:
        _mark_upload_failed(session, note_file, failure_reason)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=failure_reason,
        )

    note_file.upload_state = "verified"
    note_file.upload_verified_at = now
    note_file.upload_failure_reason = None
    if note.source_type == "image_pipeline" and note_file.kind == "original_image":
        _enqueue_image_processing_job(session, note)
    _commit_or_database_unavailable(session)
    return CompleteUploadResponse(
        note=_authorized_note_response(actor, note), file=_file_response(note_file)
    )


@router.get(
    "/notes/latest/download",
    response_model=LatestNoteDownloadResponse,
    tags=["notes"],
)
def latest_note_download(
    actor: CurrentActorDependency,
    session: SessionDependency,
) -> LatestNoteDownloadResponse:
    """Return one download target: the actor's newest verified .tex or .pdf note."""
    note_file = session.scalar(
        select(NoteFile)
        .join(Note, Note.id == NoteFile.note_id)
        .where(
            Note.author_id == actor.id,
            NoteFile.upload_state == "verified",
            NoteFile.kind.in_(("tex_source", "compiled_pdf")),
        )
        .order_by(NoteFile.upload_verified_at.desc().nulls_last(), NoteFile.id.desc())
        .limit(1)
    )
    if note_file is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="no verified .tex or .pdf note is available",
        )

    note = session.get(Note, note_file.note_id)
    if note is None:  # Defensive; the foreign key makes this unreachable.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="note not found",
        )

    settings = get_settings()
    try:
        download_url = get_storage().create_download_url(
            key=note_file.object_key,
            filename=note_file.original_filename,
            expires_in=settings.upload_url_ttl_seconds,
        )
    except (BotoCoreError, ClientError, RuntimeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="object storage download target could not be created",
        ) from exc

    return LatestNoteDownloadResponse(
        note=_authorized_note_response(actor, note),
        file=_file_response(note_file),
        download_url=download_url,
        expires_in=settings.upload_url_ttl_seconds,
    )
