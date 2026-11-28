"""Temporary local identity boundary for development-only API work.

This module deliberately contains the one place that development routes obtain
an actor.  A real OIDC/JWT implementation can replace this dependency without
requiring every route to learn a provider-specific authentication scheme.
"""

from __future__ import annotations

import secrets
from typing import Annotated

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db_session
from app.models import User


SessionDependency = Annotated[Session, Depends(get_db_session)]


def _normalized_email(value: str) -> str:
    """Normalize the temporary email lookup without treating it as an auth subject."""
    return value.strip().lower()


def get_current_actor(
    session: SessionDependency,
    requested_actor: Annotated[
        str | None, Header(alias="X-NotesDB-Dev-Actor")
    ] = None,
    development_token: Annotated[
        str | None, Header(alias="X-NotesDB-Dev-Token")
    ] = None,
) -> User:
    """Resolve a database user through the local-only development adapter.

    Requests without an actor header retain the existing server-selected
    ``DEV_ACTOR_EMAIL`` behavior, so the static local upload harness never
    receives a secret.  Selecting a different actor is intentionally guarded
    by ``DEV_AUTH_TOKEN`` and only works with ``APP_ENV=development``.
    """
    settings = get_settings()
    if not settings.is_development:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="development identity adapter is disabled outside development",
        )

    selected_email = settings.dev_actor_email
    if requested_actor is not None:
        if not settings.dev_auth_token or not development_token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="development identity credentials are required",
            )
        if not secrets.compare_digest(development_token, settings.dev_auth_token):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="development identity credentials are invalid",
            )
        selected_email = requested_actor

    if not selected_email:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="DEV_ACTOR_EMAIL is not configured",
        )

    normalized_email = _normalized_email(selected_email)
    if not normalized_email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="development actor is invalid",
        )

    actor = session.scalar(
        select(User).where(func.lower(User.email) == normalized_email)
    )
    if actor is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="development actor is not available",
        )
    return actor


CurrentActorDependency = Annotated[User, Depends(get_current_actor)]
