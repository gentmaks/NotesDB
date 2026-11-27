"""ASGI application entry point."""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api import router
from app.database import dispose_database_engine


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Release database connections when the API process stops."""
    yield
    dispose_database_engine()


app = FastAPI(title="NotesDB API", version="0.1.0", lifespan=lifespan)
app.include_router(router)
