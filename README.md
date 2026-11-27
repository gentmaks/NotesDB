# NotesDB

Papa Yaw Owusu Nti
Gent Maksutaj
Andrew Defor

## Action items

Work through these milestones in order. Each checkbox is a concrete outcome
that can be reviewed before moving to the next step.

### 1. Local development foundation

- [x] Add the S3-compatible storage adapter and local MinIO configuration.
- [ ] Start MinIO locally and confirm the `notesdb` bucket is created.
- [ ] Use PostgreSQL consistently; the current schema uses PostgreSQL types
  such as `jsonb` and `tsvector`.
- [ ] Add PostgreSQL to the local development setup and document its settings.
- [ ] Add database migrations and apply the existing schema through a migration.
- [ ] Connect `backend/app/database.py` and report database readiness from the
  API health endpoint.

### 2. Accounts, courses, and permissions

- [ ] Choose how users sign in and how the API receives their identity.
- [ ] Add API operations for users, courses, and course enrollment.
- [ ] Enforce professor ownership, enrollment, and note visibility rules in the
  API.

### 3. First note upload and retrieval

- [ ] Create a note record with its author, course, source type, and initial
  processing status.
- [ ] Add an authenticated upload flow that issues a presigned URL and saves
  verified object metadata to `note_files` after upload.
- [ ] Add authorized note and file download flows using short-lived URLs.
- [ ] Build the first UI flow to create a note, upload a file, and view its
  processing status.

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
- [ ] Add automated coverage for database, upload/download, authorization, and
  processing flows.
- [ ] Document deployment, backups, monitoring, and recovery steps.

## Object storage

Note file bytes (original images, LaTeX source, compiled PDFs, and accessible
HTML) belong in a private S3-compatible bucket. The relational `note_files`
table stores the bucket, object key, SHA-256 digest, MIME type, and size. The
backend storage adapter creates unique keys under `notes/{note_id}/{kind}/` and
supports direct backend uploads plus short-lived presigned browser URLs.

### Run local storage with MinIO

```bash
cp .env.example .env
docker compose up -d
```

MinIO's S3 endpoint is `http://localhost:9000`; its admin console is at
`http://localhost:9001`. Local credentials and the bucket name are in `.env`.
Keep `.env` private and do not use the example credentials outside local
development.

Install the backend dependencies and use the adapter from backend code:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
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
`note_files.kind` constraint in `db/schema.sql`.

### Use AWS S3

Create a private bucket, keep S3 Block Public Access enabled, and give the
backend's AWS role only the required object permissions on that bucket. Set
`S3_BUCKET` and `AWS_REGION`; leave `S3_ENDPOINT_URL` empty. In deployed
environments, use the AWS SDK credential chain (such as an instance/task role)
instead of static keys. For browser uploads, configure bucket CORS to allow the
frontend origin to `PUT` with the signed `Content-Type` header, and expose any
response headers the frontend needs.
