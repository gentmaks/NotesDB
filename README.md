# NotesDB

Papa Yaw Owusu Nti
Gent Maksutaj
Andrew Defor

## Action items

Work through these milestones in order. Each checkbox is a concrete outcome
that can be reviewed before moving to the next step.

### 1. Local development foundation

- [x] Add the S3-compatible storage adapter and local Silo configuration.
- [x] Start local Silo and confirm the `notesdb` bucket is created.
- [x] Use PostgreSQL consistently; the schema and backend use PostgreSQL types
  such as `jsonb`, `tsvector`, and `timestamptz`.
- [x] Add PostgreSQL to the local development setup and document its settings.
- [x] Add Alembic migrations for the existing schema.
- [x] Connect `backend/app/database.py` and report database readiness from the
  API health endpoint.

### 2. Accounts, courses, and permissions

- [x] Add a development-only identity boundary with a server-selected actor and
  a token-guarded local override for multi-user testing.
- [ ] Choose a production sign-in provider and how the API validates its
  identity tokens.
- [x] Add initial API operations for the current user, course creation/listing,
  and course enrollment/rosters.
- [x] Enforce the initial professor ownership, enrollment, and
  private/course/public note-visibility rules in the API.
- [ ] Decide whether course-visible or public notes require professor approval,
  then add an explicit visibility-transition workflow.
- [x] Add a development-only seeded actor and course fixture for local upload
  testing.
- [ ] Replace the development fixture with real authentication before deployment.

### 3. First note upload and retrieval

- [x] Create a note record with its author, course, source type, and initial
  processing status.
- [x] Add a development-only API that creates a note, a pending `note_files`
  record, and a presigned upload target.
- [x] Verify uploaded object metadata and mark the pending file as verified.
- [x] Cover the local health, validation, signed upload, verification failure,
  and idempotent completion paths with integration tests.
- [x] Add a development-only endpoint that returns one download URL for the
  newest verified `.tex` or `.pdf` note.
- [ ] Promote the upload flow to authenticated access after the accounts and
  permissions milestone is complete.
- [x] Add authorized note listing/detail and verified-file download flows using
  short-lived URLs.
- [x] Build a static development page to upload one `.tex` or `.pdf` note and
  download exactly one latest verified note.
- [ ] Build the product UI for notes and processing status.

The temporary identity boundary and the access policies behind these completed
items are documented in [development identity and access design](docs/development-identity-and-access.md).

### 4. Typeset note processing

- [ ] Add a worker that claims queued jobs and records success, failure, and
  error details.
- [ ] Process a LaTeX source file into a PDF and store both files in object
  storage with matching `note_files` rows.
- [ ] Show the generated PDF and source file in the UI.

### 5. Image note processing

- [ ] Choose and integrate an OCR tool for uploaded note images.
- [ ] Convert OCR output into editable LaTeX and let the author review it.
- [ ] Compile the reviewed LaTeX and store the image, source, and PDF files.
- [ ] Add topic and tag suggestions to the processing flow.

### 6. Accessibility and discovery

- [ ] Generate an accessibility report and accessible HTML for processed notes.
- [ ] Let authors review image alt text and mark it as verified.
- [ ] Add course, topic, tag, and full-text search to the API and UI.

### 7. Production readiness

- [ ] Configure a private production S3 bucket and least-privilege application
  credentials.
- [x] Run database, upload/download, and authorization integration checks on
  every pull request and push to `main` with GitHub Actions.
- [ ] Add worker/processing coverage when the background pipeline exists.
- [ ] Choose the production compute target and add a containerized deployment
  artifact before enabling continuous delivery.
- [ ] Configure GitHub Environments and AWS OIDC deployment roles; do not use
  long-lived AWS access keys in GitHub secrets.
- [ ] Document deployment, backups, monitoring, and recovery steps.

See [CI/CD design](docs/ci-cd.md) for the implemented CI workflow and the
explicit prerequisites for continuous delivery.

## Object storage

Note file bytes (original images, LaTeX source, compiled PDFs, and accessible
HTML) belong in a private S3-compatible bucket. The relational `note_files`
table stores the bucket, object key, SHA-256 digest, MIME type, and size. The
backend storage adapter creates unique keys under `notes/{note_id}/{kind}/` and
supports direct backend uploads plus short-lived presigned browser URLs.

### Run local storage with Silo

```bash
cp .env.example .env
docker compose up -d db minio create-bucket
```

Silo is an S3-compatible local service. Its endpoint is
`http://localhost:9000`; its console is at `http://localhost:9001`. The Docker
Compose service remains named `minio` so existing local endpoint configuration
continues to work. PostgreSQL is available at `127.0.0.1:5433` by default.
Local credentials, bucket settings, and PostgreSQL values are in `.env`. Keep
`.env` private and do not use the example credentials outside local development.

Install the backend dependencies and use the adapter from backend code:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

For a server-side upload, call `get_storage().upload_bytes(...)`. It returns an
`ObjectReference` with `bucket`, `key`, `sha256`, `mime_type`, and `size_bytes`;
persist those values in `note_files` after the associated note exists. For a
browser upload, compute the file's lowercase SHA-256 hex digest, pass it to
`create_upload_target(...)`, and send a `PUT` to its `url` with the returned
`headers`. The signed checksum header makes S3 validate the uploaded bytes.
Then call `inspect_object(key=...)` before saving the metadata. Use
`create_download_url(key=...)` to grant temporary read access.

The adapter is in `backend/app/storage.py`. Its `FileKind` values match the
`note_files.kind` constraint in the Alembic schema migrations.

### Use AWS S3

Create a private bucket, keep S3 Block Public Access enabled, and give the
backend's AWS role only the required object permissions on that bucket. Set
`S3_BUCKET` and `AWS_REGION`; leave `S3_ENDPOINT_URL` empty. In deployed
environments, use the AWS SDK credential chain (such as an instance/task role)
instead of static keys. For browser uploads, configure bucket CORS to allow the
frontend origin to `PUT` with the signed `Content-Type` header, and expose any
response headers the frontend needs.
