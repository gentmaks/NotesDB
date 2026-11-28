"""Local integration-test setup for the PostgreSQL and S3-compatible stack."""

from __future__ import annotations

import os
import sys
from collections.abc import Generator
from pathlib import Path

import pytest


BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

# Set these before importing `app.config`: the backend-local .env file is
# intentionally ignored by Git and may point at a developer's AWS bucket.
os.environ.update(
    {
        "APP_ENV": "development",
        "DATABASE_URL": "postgresql+psycopg://notesdb:notesdb@127.0.0.1:5433/notesdb_test",
        "DEV_ACTOR_EMAIL": "dev-professor@notesdb.test",
        "DEV_AUTH_TOKEN": "notesdb-test-development-token",
        "UPLOAD_URL_TTL_SECONDS": "900",
        "MAX_UPLOAD_BYTES": str(25 * 1024 * 1024),
        "AWS_REGION": "us-east-1",
        "S3_BUCKET": "notesdb",
        "S3_ENDPOINT_URL": "http://127.0.0.1:9000",
        "AWS_ACCESS_KEY_ID": "minioadmin",
        "AWS_SECRET_ACCESS_KEY": "minioadmin",
    }
)
os.environ.pop("AWS_PROFILE", None)
os.environ.pop("AWS_SESSION_TOKEN", None)

from alembic import command
from alembic.config import Config
from sqlalchemy import text
from starlette.testclient import TestClient

from app.config import get_settings
from app.database import dispose_database_engine, get_engine
from app.main import app
from app.seed_dev import seed_development_data
from app.storage import get_storage


_TRUNCATE_APPLICATION_TABLES = """
TRUNCATE TABLE
    processing_jobs,
    note_files,
    note_tags,
    tags,
    note_topics,
    notes,
    topics,
    enrollments,
    courses,
    users
RESTART IDENTITY CASCADE
"""


def _truncate_application_tables() -> None:
    with get_engine().begin() as connection:
        connection.execute(text(_TRUNCATE_APPLICATION_TABLES))


@pytest.fixture(scope="session", autouse=True)
def migrated_test_database() -> Generator[None, None, None]:
    """Bring only the dedicated local test database to the migration head."""
    get_settings.cache_clear()
    dispose_database_engine()

    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_ROOT / "migrations"))
    command.upgrade(config, "head")

    yield
    dispose_database_engine()


@pytest.fixture(autouse=True)
def clean_test_database(migrated_test_database: None) -> Generator[None, None, None]:
    """Give each test a seeded actor/course and no preceding workflow rows."""
    _truncate_application_tables()
    seed_development_data()
    yield
    _truncate_application_tables()


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def uploaded_objects() -> Generator[list[tuple[str, str]], None, None]:
    """Delete objects created by tests from the local bucket after each test."""
    objects: list[tuple[str, str]] = []
    yield objects
    storage = get_storage()
    for bucket, key in objects:
        storage.client.delete_object(Bucket=bucket, Key=key)
