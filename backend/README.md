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

For local multi-user API testing, set a unique `DEV_AUTH_TOKEN` in the ignored
`backend/.env` file. A request can then select an existing database user with
both `X-NotesDB-Dev-Actor` and `X-NotesDB-Dev-Token`. The static upload page
sends neither header and continues to use the server-selected development
actor. Never commit this token or expose it to browser JavaScript.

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

## Start through the local launcher

From the repository root, `./run-local.sh` starts PostgreSQL, applies the
migrations, seeds the development fixture, and starts Uvicorn. It selects the
object-storage mode from the effective `backend/.env` settings:

- A non-empty `S3_ENDPOINT_URL` uses local Silo and starts its Docker service.
- A blank `S3_ENDPOINT_URL` uses AWS S3. The launcher checks the configured
  `AWS_PROFILE` with STS. If an assume-role session has expired, it follows the
  profile's `source_profile`, opens `aws login` for that source profile, and
  verifies the requested role before starting the API.

The launcher does not require a bucket-listing permission merely to start; the
application role may intentionally be limited to the object operations it
needs. It exits instead of starting the API if authentication cannot be
refreshed. Keep `AWS_PROFILE`, `AWS_REGION`, and `S3_BUCKET` in
`backend/.env`; leave `S3_ENDPOINT_URL=` blank for AWS.

## Development identity, access, and upload API

The initial API is for local development only. It uses the actor selected by
`DEV_ACTOR_EMAIL` unless the guarded development headers above choose another
existing user. Clients never submit a trusted author ID, course owner ID,
role, bucket, or object key. This does not replace production authentication.

- `GET /health` checks that PostgreSQL can answer a lightweight query.
- `GET /me` returns the resolved development actor.
- `GET /courses` lists only courses the actor owns or is enrolled in;
  `POST /courses` lets a persisted professor create their own course.
- `POST /courses/{course_id}/enrollments` and
  `GET /courses/{course_id}/enrollments` are restricted to the owning
  professor. Repeating the same enrollment is safe and returns `200`.
- `GET /dev/context` is available only in development and returns the seeded
  actor and available course IDs.
- `POST /notes` creates a private processing note, a pending `note_files` row,
  and a presigned `PUT` target for one LaTeX source, PDF, or supported image.
- `POST /note-files/{file_id}/complete` reads the stored object target, verifies
  its SHA-256 checksum, content type, and size, then marks the file verified.
- `GET /notes/latest/download` returns one short-lived download URL for the
  newest verified `.tex` or `.pdf` note belonging to the development actor.
- `GET /courses/{course_id}/notes` and `GET /notes/{note_id}` enforce the
  author/private/course/public visibility rules.
- `GET /note-files/{file_id}/download` creates a short-lived URL only after
  the actor may view the parent note and the file is verified.

The upload endpoint never accepts a bucket name or object key from the client.
Files remain pending or fail verification until the completion endpoint succeeds.
The client must send the returned `upload.headers` unchanged with its `PUT`;
they include the signed content type, checksum, and metadata digest.

The static development page at `/` accepts one `.tex` or `.pdf` file, performs
the create → upload → complete sequence, and renders only that one latest-note
download choice. It is a local test harness, not the production frontend.

See [`../docs/development-identity-and-access.md`](../docs/development-identity-and-access.md)
for the access matrix, rationale, deferred production decisions, and the
incremental commit record.
