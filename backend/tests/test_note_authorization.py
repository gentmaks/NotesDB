"""Authorization checks for note creation and metadata visibility."""

from __future__ import annotations

import hashlib
from dataclasses import dataclass

from sqlalchemy import select
from starlette.testclient import TestClient

from app.database import get_session_factory
from app.models import Course, Enrollment, Note, User


_DEVELOPMENT_TOKEN = "notesdb-test-development-token"


@dataclass(frozen=True)
class VisibilityScenario:
    course: Course
    owner: User
    author: User
    peer: User
    outsider: User
    private_note: Note
    course_note: Note
    public_note: Note


def _actor_headers(user: User) -> dict[str, str]:
    return {
        "X-NotesDB-Dev-Actor": user.email,
        "X-NotesDB-Dev-Token": _DEVELOPMENT_TOKEN,
    }


def _add_user(session, *, email: str, role: str) -> User:
    user = User(name=email.partition("@")[0].title(), email=email, role=role)
    session.add(user)
    session.flush()
    return user


def _visibility_scenario() -> VisibilityScenario:
    session = get_session_factory()()
    try:
        owner = _add_user(session, email="owner@notesdb.test", role="professor")
        author = _add_user(session, email="author@notesdb.test", role="student")
        peer = _add_user(session, email="peer@notesdb.test", role="student")
        outsider = _add_user(session, email="outsider@notesdb.test", role="student")
        course = Course(
            code="VIS101",
            title="Visibility Testing",
            term="fall-2026",
            owner_professor_id=owner.id,
        )
        session.add(course)
        session.flush()
        session.add_all(
            [
                Enrollment(user_id=author.id, course_id=course.id),
                Enrollment(user_id=peer.id, course_id=course.id),
            ]
        )
        private_note = Note(
            author_id=author.id,
            course_id=course.id,
            title="Private note",
            source_type="typeset",
            status="published",
            visibility="private",
        )
        course_note = Note(
            author_id=author.id,
            course_id=course.id,
            title="Course note",
            source_type="typeset",
            status="published",
            visibility="course",
        )
        public_note = Note(
            author_id=author.id,
            course_id=course.id,
            title="Public note",
            source_type="typeset",
            status="published",
            visibility="public",
        )
        session.add_all([private_note, course_note, public_note])
        session.commit()
        return VisibilityScenario(
            course=course,
            owner=owner,
            author=author,
            peer=peer,
            outsider=outsider,
            private_note=private_note,
            course_note=course_note,
            public_note=public_note,
        )
    finally:
        session.close()


def test_course_note_list_applies_author_and_visibility_rules(
    client: TestClient,
) -> None:
    scenario = _visibility_scenario()

    author_response = client.get(
        f"/courses/{scenario.course.id}/notes", headers=_actor_headers(scenario.author)
    )
    assert author_response.status_code == 200, author_response.text
    assert {note["id"] for note in author_response.json()} == {
        scenario.private_note.id,
        scenario.course_note.id,
        scenario.public_note.id,
    }

    peer_response = client.get(
        f"/courses/{scenario.course.id}/notes", headers=_actor_headers(scenario.peer)
    )
    assert peer_response.status_code == 200, peer_response.text
    assert {note["id"] for note in peer_response.json()} == {
        scenario.course_note.id,
        scenario.public_note.id,
    }

    owner_response = client.get(
        f"/courses/{scenario.course.id}/notes", headers=_actor_headers(scenario.owner)
    )
    assert owner_response.status_code == 200, owner_response.text
    assert {note["id"] for note in owner_response.json()} == {
        scenario.course_note.id,
        scenario.public_note.id,
    }

    outsider_response = client.get(
        f"/courses/{scenario.course.id}/notes", headers=_actor_headers(scenario.outsider)
    )
    assert outsider_response.status_code == 403


def test_note_detail_hides_inaccessible_private_and_course_notes(
    client: TestClient,
) -> None:
    scenario = _visibility_scenario()

    peer_private = client.get(
        f"/notes/{scenario.private_note.id}", headers=_actor_headers(scenario.peer)
    )
    assert peer_private.status_code == 404

    owner_private = client.get(
        f"/notes/{scenario.private_note.id}", headers=_actor_headers(scenario.owner)
    )
    assert owner_private.status_code == 404

    peer_course = client.get(
        f"/notes/{scenario.course_note.id}", headers=_actor_headers(scenario.peer)
    )
    assert peer_course.status_code == 200, peer_course.text
    assert peer_course.json()["id"] == scenario.course_note.id

    outsider_course = client.get(
        f"/notes/{scenario.course_note.id}", headers=_actor_headers(scenario.outsider)
    )
    assert outsider_course.status_code == 404

    outsider_public = client.get(
        f"/notes/{scenario.public_note.id}", headers=_actor_headers(scenario.outsider)
    )
    assert outsider_public.status_code == 200, outsider_public.text
    assert outsider_public.json()["id"] == scenario.public_note.id


def test_enrolled_actor_creates_notes_but_outsider_cannot(client: TestClient) -> None:
    scenario = _visibility_scenario()
    content = b"\\documentclass{article}\\begin{document}Access\\end{document}"
    request = {
        "course_id": scenario.course.id,
        "title": "New note",
        "source_type": "typeset",
        "file": {
            "kind": "tex_source",
            "filename": "access.tex",
            "mime_type": "application/x-tex",
            "size_bytes": len(content),
            "sha256": hashlib.sha256(content).hexdigest(),
        },
    }

    created = client.post("/notes", headers=_actor_headers(scenario.peer), json=request)
    assert created.status_code == 201, created.text
    assert created.json()["note"]["author_id"] == scenario.peer.id

    blocked = client.post("/notes", headers=_actor_headers(scenario.outsider), json=request)
    assert blocked.status_code == 403

    session = get_session_factory()()
    try:
        notes = session.scalars(select(Note).where(Note.title == "New note")).all()
        assert len(notes) == 1
        assert notes[0].author_id == scenario.peer.id
    finally:
        session.close()
