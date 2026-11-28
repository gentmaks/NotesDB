"""Integration checks for the first course and enrollment API slices."""

from __future__ import annotations

from sqlalchemy import select
from starlette.testclient import TestClient

from app.database import get_session_factory
from app.models import User


_DEVELOPMENT_TOKEN = "notesdb-test-development-token"


def _add_user(*, email: str, role: str) -> User:
    session = get_session_factory()()
    try:
        user = User(name=email.partition("@")[0].title(), email=email, role=role)
        session.add(user)
        session.commit()
        session.refresh(user)
        return user
    finally:
        session.close()


def _actor_headers(user: User) -> dict[str, str]:
    return {
        "X-NotesDB-Dev-Actor": user.email,
        "X-NotesDB-Dev-Token": _DEVELOPMENT_TOKEN,
    }


def _development_professor() -> User:
    session = get_session_factory()()
    try:
        professor = session.scalar(
            select(User).where(User.email == "dev-professor@notesdb.test")
        )
        assert professor is not None
        return professor
    finally:
        session.close()


def test_current_user_returns_the_resolved_actor(client: TestClient) -> None:
    response = client.get("/me")

    assert response.status_code == 200, response.text
    assert response.json()["email"] == "dev-professor@notesdb.test"
    assert response.json()["role"] == "professor"


def test_only_professors_can_create_courses(client: TestClient) -> None:
    student = _add_user(email="student@notesdb.test", role="student")

    forbidden = client.post(
        "/courses",
        headers=_actor_headers(student),
        json={"code": "STUDENT101", "title": "Not Allowed", "term": "fall-2026"},
    )
    assert forbidden.status_code == 403

    professor = _development_professor()
    created = client.post(
        "/courses",
        headers=_actor_headers(professor),
        json={"code": "MATH201", "title": "Linear Algebra", "term": "fall-2026"},
    )
    assert created.status_code == 201, created.text
    assert created.json()["owner_professor_id"] == professor.id

    duplicate = client.post(
        "/courses",
        headers=_actor_headers(professor),
        json={"code": "MATH201", "title": "Changed title", "term": "fall-2026"},
    )
    assert duplicate.status_code == 409


def test_course_list_contains_only_owned_or_enrolled_courses(client: TestClient) -> None:
    professor = _development_professor()
    student = _add_user(email="student@notesdb.test", role="student")

    created = client.post(
        "/courses",
        headers=_actor_headers(professor),
        json={"code": "MATH201", "title": "Linear Algebra", "term": "fall-2026"},
    )
    course_id = created.json()["id"]

    professor_courses = client.get("/courses", headers=_actor_headers(professor))
    assert professor_courses.status_code == 200, professor_courses.text
    assert course_id in {course["id"] for course in professor_courses.json()}

    student_courses = client.get("/courses", headers=_actor_headers(student))
    assert student_courses.status_code == 200, student_courses.text
    assert student_courses.json() == []


def test_only_course_owner_can_manage_idempotent_enrollment(client: TestClient) -> None:
    professor = _development_professor()
    other_professor = _add_user(email="other-professor@notesdb.test", role="professor")
    student = _add_user(email="student@notesdb.test", role="student")

    created = client.post(
        "/courses",
        headers=_actor_headers(professor),
        json={"code": "MATH201", "title": "Linear Algebra", "term": "fall-2026"},
    )
    assert created.status_code == 201, created.text
    course_id = created.json()["id"]

    forbidden = client.post(
        f"/courses/{course_id}/enrollments",
        headers=_actor_headers(other_professor),
        json={"user_id": student.id},
    )
    assert forbidden.status_code == 403

    missing_user = client.post(
        f"/courses/{course_id}/enrollments",
        headers=_actor_headers(professor),
        json={"user_id": 999_999},
    )
    assert missing_user.status_code == 404

    first = client.post(
        f"/courses/{course_id}/enrollments",
        headers=_actor_headers(professor),
        json={"user_id": student.id},
    )
    assert first.status_code == 201, first.text

    repeated = client.post(
        f"/courses/{course_id}/enrollments",
        headers=_actor_headers(professor),
        json={"user_id": student.id},
    )
    assert repeated.status_code == 200, repeated.text

    roster = client.get(
        f"/courses/{course_id}/enrollments", headers=_actor_headers(professor)
    )
    assert roster.status_code == 200, roster.text
    assert roster.json() == [{"user_id": student.id, "course_id": course_id}]

    forbidden_roster = client.get(
        f"/courses/{course_id}/enrollments", headers=_actor_headers(other_professor)
    )
    assert forbidden_roster.status_code == 403

    student_courses = client.get("/courses", headers=_actor_headers(student))
    assert student_courses.status_code == 200, student_courses.text
    assert [course["id"] for course in student_courses.json()] == [course_id]
