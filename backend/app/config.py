"""Application configuration loaded from the backend-local environment file."""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv


_BACKEND_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(_BACKEND_ROOT / ".env", override=False)


def _optional_env(name: str) -> str | None:
    value = os.getenv(name, "").strip()
    return value or None


def _positive_int_env(name: str, default: int, *, maximum: int | None = None) -> int:
    """Read a positive integer setting with an actionable configuration error."""
    raw_value = os.getenv(name, str(default)).strip()
    try:
        value = int(raw_value)
    except ValueError as exc:
        raise RuntimeError(f"{name} must be an integer") from exc
    if value < 1 or (maximum is not None and value > maximum):
        upper_bound = f" and at most {maximum}" if maximum is not None else ""
        raise RuntimeError(f"{name} must be at least 1{upper_bound}")
    return value


@dataclass(frozen=True)
class Settings:
    """Settings shared by the API, migrations, storage, and local tooling."""

    app_env: str
    database_url: str
    aws_region: str
    s3_bucket: str
    s3_endpoint_url: str | None
    dev_actor_email: str | None
    dev_auth_token: str | None
    upload_url_ttl_seconds: int
    max_upload_bytes: int

    @property
    def is_development(self) -> bool:
        return self.app_env == "development"


@lru_cache
def get_settings() -> Settings:
    """Return process-wide settings; environment variables override .env values."""
    upload_url_ttl_seconds = _positive_int_env(
        "UPLOAD_URL_TTL_SECONDS", 900, maximum=3600
    )
    max_upload_bytes = _positive_int_env("MAX_UPLOAD_BYTES", 25 * 1024 * 1024)
    return Settings(
        app_env=os.getenv("APP_ENV", "development").strip().lower(),
        database_url=os.getenv(
            "DATABASE_URL",
            "postgresql+psycopg://notesdb:notesdb@127.0.0.1:5433/notesdb",
        ).strip(),
        aws_region=os.getenv("AWS_REGION", "us-east-1").strip(),
        s3_bucket=os.getenv("S3_BUCKET", "").strip(),
        s3_endpoint_url=_optional_env("S3_ENDPOINT_URL"),
        dev_actor_email=_optional_env("DEV_ACTOR_EMAIL"),
        dev_auth_token=_optional_env("DEV_AUTH_TOKEN"),
        upload_url_ttl_seconds=upload_url_ttl_seconds,
        max_upload_bytes=max_upload_bytes,
    )
