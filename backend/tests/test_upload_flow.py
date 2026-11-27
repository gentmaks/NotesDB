"""End-to-end checks for the development-only direct-upload flow."""

from __future__ import annotations

import hashlib

import httpx
from starlette.testclient import TestClient

from app.database import get_session_factory
from app.models import NoteFile


def _development_course_id(client: TestClient) -> int:
    response = client.get("/dev/context")
    assert response.status_code == 200, response.text
    context = response.json()
    assert context["actor_email"] == "dev-professor@notesdb.test"
    assert len(context["courses"]) == 1
    return context["courses"][0]["id"]


def test_health_checks_postgresql(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_development_context_exposes_seeded_actor_and_course(client: TestClient) -> None:
    course_id = _development_course_id(client)

    assert course_id > 0


def test_create_note_rejects_an_unsupported_source_file_pair(client: TestClient) -> None:
    course_id = _development_course_id(client)
    body = b"not actually an image"

    response = client.post(
        "/notes",
        json={
            "course_id": course_id,
            "title": "Invalid source pair",
            "source_type": "typeset",
            "file": {
                "kind": "original_image",
                "filename": "scan.png",
                "mime_type": "image/png",
                "size_bytes": len(body),
                "sha256": hashlib.sha256(body).hexdigest(),
            },
        },
    )

    assert response.status_code == 422
    assert "supported upload combination" in response.json()["detail"]


def test_completion_without_an_uploaded_object_marks_file_failed(client: TestClient) -> None:
    content = b"\\documentclass{article}\\begin{document}Missing\\end{document}\n"
    course_id = _development_course_id(client)

    created = client.post(
        "/notes",
        json={
            "course_id": course_id,
            "title": "Missing direct upload",
            "source_type": "typeset",
            "file": {
                "kind": "tex_source",
                "filename": "missing.tex",
                "mime_type": "application/x-tex",
                "size_bytes": len(content),
                "sha256": hashlib.sha256(content).hexdigest(),
            },
        },
    )
    assert created.status_code == 201, created.text
    file_id = created.json()["file"]["id"]

    completed = client.post(f"/note-files/{file_id}/complete")
    assert completed.status_code == 422, completed.text
    assert completed.json()["detail"] == "uploaded object could not be verified"

    session = get_session_factory()()
    try:
        note_file = session.get(NoteFile, file_id)
        assert note_file is not None
        assert note_file.upload_state == "failed"
        assert note_file.upload_failure_reason
    finally:
        session.close()


def test_latest_download_returns_its_verified_pdf(
    client: TestClient, uploaded_objects: list[tuple[str, str]]
) -> None:
    content = b"%PDF-1.4\n% NotesDB development PDF\n"
    course_id = _development_course_id(client)
    created = client.post(
        "/notes",
        json={
            "course_id": course_id,
            "title": "Latest downloadable PDF",
            "source_type": "typeset",
            "file": {
                "kind": "compiled_pdf",
                "filename": "lecture.pdf",
                "mime_type": "application/pdf",
                "size_bytes": len(content),
                "sha256": hashlib.sha256(content).hexdigest(),
            },
        },
    )
    assert created.status_code == 201, created.text
    created_payload = created.json()
    uploaded_objects.append(
        (created_payload["file"]["bucket"], created_payload["file"]["object_key"])
    )

    with httpx.Client(trust_env=False, timeout=10) as storage_client:
        uploaded = storage_client.put(
            created_payload["upload"]["url"],
            content=content,
            headers=created_payload["upload"]["headers"],
        )
    assert uploaded.status_code == 200, uploaded.text

    completed = client.post(f"/note-files/{created_payload['file']['id']}/complete")
    assert completed.status_code == 200, completed.text
    assert completed.json()["file"]["upload_state"] == "verified"

    latest = client.get("/notes/latest/download")
    assert latest.status_code == 200, latest.text
    latest_payload = latest.json()
    assert latest_payload["note"]["id"] == created_payload["note"]["id"]
    assert latest_payload["file"]["id"] == created_payload["file"]["id"]
    assert latest_payload["file"]["kind"] == "compiled_pdf"
    assert latest_payload["file"]["upload_state"] == "verified"
    assert isinstance(latest_payload["download_url"], str)
    assert latest_payload["download_url"]

    with httpx.Client(trust_env=False, timeout=10) as storage_client:
        downloaded = storage_client.get(latest_payload["download_url"])
    assert downloaded.status_code == 200, downloaded.text
    assert downloaded.content == content
    assert "lecture.pdf" in downloaded.headers["content-disposition"]
    assert "attachment" in downloaded.headers["content-disposition"].lower()


def test_latest_download_returns_not_found_without_verified_tex_or_pdf(
    client: TestClient,
) -> None:
    response = client.get("/notes/latest/download")

    assert response.status_code == 404


def test_create_upload_complete_and_repeat_completion(
    client: TestClient, uploaded_objects: list[tuple[str, str]]
) -> None:
    content = b"\\documentclass{article}\\begin{document}NotesDB\\end{document}\n"
    digest = hashlib.sha256(content).hexdigest()
    course_id = _development_course_id(client)

    created = client.post(
        "/notes",
        json={
            "course_id": course_id,
            "title": "First typeset note",
            "lecture_date": "2026-11-27",
            "source_type": "typeset",
            "file": {
                "kind": "tex_source",
                "filename": "lecture.tex",
                "mime_type": "application/x-tex",
                "size_bytes": len(content),
                "sha256": digest,
            },
        },
    )

    assert created.status_code == 201, created.text
    created_payload = created.json()
    assert created_payload["note"]["status"] == "processing"
    assert created_payload["note"]["visibility"] == "private"
    assert created_payload["file"]["upload_state"] == "pending"
    assert created_payload["file"]["sha256"] == digest
    assert created_payload["file"]["object_key"].startswith(
        f"notes/{created_payload['note']['id']}/tex_source/"
    )

    uploaded_objects.append(
        (created_payload["file"]["bucket"], created_payload["file"]["object_key"])
    )
    with httpx.Client(trust_env=False, timeout=10) as storage_client:
        uploaded = storage_client.put(
            created_payload["upload"]["url"],
            content=content,
            headers=created_payload["upload"]["headers"],
        )
    assert uploaded.status_code == 200, uploaded.text

    completed = client.post(f"/note-files/{created_payload['file']['id']}/complete")

    assert completed.status_code == 200, completed.text
    completed_payload = completed.json()
    assert completed_payload["note"]["id"] == created_payload["note"]["id"]
    assert completed_payload["file"]["upload_state"] == "verified"
    assert completed_payload["file"]["upload_verified_at"] is not None
    assert completed_payload["file"]["upload_failure_reason"] is None

    repeated = client.post(f"/note-files/{created_payload['file']['id']}/complete")
    assert repeated.status_code == 200, repeated.text
    assert repeated.json()["file"]["upload_state"] == "verified"
