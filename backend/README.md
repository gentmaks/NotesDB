# NotesDB backend

This directory contains the NotesDB API scaffold and its S3-compatible object
storage adapter. The adapter stores file bytes in a private S3 bucket (or local
MinIO) and returns the object key and metadata for the relational
`note_files` table.

## Main files

- `app/main.py`: creates the FastAPI application.
- `app/api.py`: HTTP routes.
- `app/database.py`: planned relational database connection and persistence.
- `app/storage.py`: S3 and MinIO object operations.
- `app/worker.py`: planned background note processing.

## Run locally

From this directory, create a local environment file from the example, then
edit `AWS_PROFILE` and `S3_BUCKET` for your account. The backend loads this file
when the storage module is imported. `.env` is ignored by Git; do not add AWS
access keys to it. For AWS, `AWS_PROFILE` should name a profile that assumes the
restricted NotesDB S3 role. The repository-root `.env` is used by Docker Compose
for local MinIO and is separate from this backend environment file.

Create and activate a virtual environment, install the dependencies, and start
the development server:

```bash
cp .env.example .env
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API docs are available at `http://127.0.0.1:8000/docs`, and the basic
health endpoint is `http://127.0.0.1:8000/health`.

The storage adapter is ready for use from API and worker code. The health-only
API does not yet expose upload routes or persist `note_files` records; those
need to be connected when authentication and database access are implemented.

See the repository README for local MinIO setup and AWS S3 configuration.
