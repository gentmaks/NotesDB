# NotesDB backend

This directory contains the NotesDB API, PostgreSQL migration setup, and
S3-compatible object-storage adapter. File bytes stay in private object
storage; PostgreSQL stores notes, file metadata, and processing state.

## Main files

- `app/main.py`: creates the FastAPI application.
- `app/api.py`: HTTP routes.
- `app/config.py`: loads and validates backend environment settings.
- `app/database.py`: PostgreSQL engine and request-scoped sessions.
- `app/storage.py`: S3 and Silo-compatible object operations.
- `migrations/`: Alembic revisions; these are the executable database schema.
- `app/seed_dev.py`: development-only professor and course bootstrap command.
- `app/worker.py`: planned background note processing.

## Run locally

The local stack uses Docker Compose for PostgreSQL and Silo, an S3-compatible
local service. PostgreSQL is exposed on host port `5433`; Silo remains on port
`9000`. Create the backend environment file, start those services, run
migrations, seed the development actor, then start the API:

```bash
cp .env.example .env
cd ..
docker compose up -d db minio create-bucket
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
alembic upgrade head
python -m app.seed_dev
uvicorn app.main:app --reload
```

The development upload page is available at `http://127.0.0.1:8000/`; it does
not need a separate frontend server. The API docs remain at
`http://127.0.0.1:8000/docs`. `GET /health` returns success only when
PostgreSQL is reachable. In development, `GET /dev/context` shows the seeded
actor and available course IDs for testing the upload API through Swagger.

`APP_ENV=development` enables the local actor configured by `DEV_ACTOR_EMAIL`.
It is only a development substitute for real authentication. Do not run that
configuration in production.

## Migrations

Alembic revisions are the schema source of truth. Apply outstanding revisions
with `alembic upgrade head`. Create future migrations with:

```bash
alembic revision -m "describe the schema change"
```

Review every generated or handwritten revision before applying it. Do not make
the API apply migrations automatically at startup.

## Local Silo and AWS S3

`backend/.env.example` defaults to local Silo at `http://127.0.0.1:9000`.
The repository-root `.env` is read by Docker Compose and is separate from the
backend's environment file.

To use the AWS development bucket, update `backend/.env` with its full bucket
name and region, set `S3_ENDPOINT_URL=` to blank, and set
`AWS_PROFILE=notesdb-s3`. Remove or comment out the local Silo access-key
values first. The AWS profile supplies temporary credentials for the restricted
NotesDB S3 role; do not put AWS access keys or secrets in the repository.

See the repository README for local Silo setup and AWS S3 configuration.

## Run integration tests

The integration suite uses the dedicated `notesdb_test` database that the local
PostgreSQL container creates on first startup. It never reads `backend/.env`
for AWS settings: the test process explicitly targets local Silo and removes
the objects it uploads.

```bash
cd backend
python -m pip install -r requirements-dev.txt
python -m pytest tests -q
```

Start the local services first with `docker compose up -d db minio create-bucket`.

## Development upload API

The initial upload API is for local development only. It uses the actor selected
by `DEV_ACTOR_EMAIL`; clients do not submit a trusted author ID. It does not
replace the authentication and authorization work planned for the next
milestone.

- `GET /health` checks that PostgreSQL can answer a lightweight query.
- `GET /dev/context` is available only in development and returns the seeded
  actor and available course IDs.
- `POST /notes` creates a private processing note, a pending `note_files` row,
  and a presigned `PUT` target for one LaTeX source, PDF, or supported image.
- `POST /note-files/{file_id}/complete` reads the stored object target, verifies
  its SHA-256 checksum, content type, and size, then marks the file verified.
- `GET /notes/latest/download` returns one short-lived download URL for the
  newest verified `.tex` or `.pdf` note belonging to the development actor.

The upload endpoint never accepts a bucket name or object key from the client.
Files remain pending or fail verification until the completion endpoint succeeds.
The client must send the returned `upload.headers` unchanged with its `PUT`;
they include the signed content type, checksum, and metadata digest.

The static development page at `/` accepts one `.tex` or `.pdf` file, performs
the create → upload → complete sequence, and renders only that one latest-note
download choice. It is a local test harness, not the production frontend.
