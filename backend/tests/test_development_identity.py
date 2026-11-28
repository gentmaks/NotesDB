"""Checks for the deliberately local-only actor selection boundary."""

from __future__ import annotations

import pytest
from fastapi import HTTPException
from starlette.testclient import TestClient

from app.auth import get_current_actor
from app.config import get_settings
from app.database import get_session_factory
from app.models import User


def _add_user(*, email: str, role: str = "student") -> User:
    session = get_session_factory()()
    try:
        user = User(name="Alternate Development User", email=email, role=role)
        session.add(user)
        session.commit()
        session.refresh(user)
        return user
    finally:
        session.close()


def test_development_header_selects_an_existing_actor(client: TestClient) -> None:
    alternate = _add_user(email="alternate@notesdb.test")

    response = client.get(
        "/dev/context",
        headers={
            "X-NotesDB-Dev-Actor": "ALTERNATE@NOTESDB.TEST",
            "X-NotesDB-Dev-Token": "notesdb-test-development-token",
        },
    )

    assert response.status_code == 200, response.text
    assert response.json()["actor_id"] == alternate.id
    assert response.json()["actor_email"] == alternate.email


@pytest.mark.parametrize(
    "headers",
    [
        {"X-NotesDB-Dev-Actor": "alternate@notesdb.test"},
        {
            "X-NotesDB-Dev-Actor": "alternate@notesdb.test",
            "X-NotesDB-Dev-Token": "wrong-token",
        },
        {
            "X-NotesDB-Dev-Actor": "missing@notesdb.test",
            "X-NotesDB-Dev-Token": "notesdb-test-development-token",
        },
    ],
)
def test_development_header_rejects_untrusted_or_unknown_actors(
    client: TestClient, headers: dict[str, str]
) -> None:
    _add_user(email="alternate@notesdb.test")

    response = client.get("/dev/context", headers=headers)

    assert response.status_code == 401


def test_development_identity_adapter_is_disabled_outside_development(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    get_settings.cache_clear()
    session = get_session_factory()()
    try:
        with pytest.raises(HTTPException) as error:
            get_current_actor(session=session)
        assert error.value.status_code == 503
    finally:
        session.close()
        get_settings.cache_clear()
