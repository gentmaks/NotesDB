"""ASGI application entry point."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api import router
from app.config import get_settings
from app.database import dispose_database_engine


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Release database connections when the API process stops."""
    yield
    dispose_database_engine()


app = FastAPI(title="NotesDB API", version="0.1.0", lifespan=lifespan)
app.include_router(router)


# This intentionally tiny page is a development-only test harness for the
# direct-upload workflow. Serving it from the API avoids a second local server
# and keeps the API requests same-origin.
_DEVELOPMENT_UI_DIRECTORY = Path(__file__).resolve().parents[2] / "frontend" / "static"
if get_settings().is_development:
    app.mount(
        "/ui",
        StaticFiles(directory=_DEVELOPMENT_UI_DIRECTORY),
        name="development-ui-assets",
    )

    @app.get("/", include_in_schema=False)
    def development_upload_page() -> FileResponse:
        return FileResponse(_DEVELOPMENT_UI_DIRECTORY / "index.html")
