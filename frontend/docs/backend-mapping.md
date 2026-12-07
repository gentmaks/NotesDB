# Connecting the frontend to the backend

This page is for whoever wires the student UI to the FastAPI app in `backend/`.
It lists what already works against today's API, what each screen still needs,
and the one place in the frontend where each piece is plugged in.

Nothing here is decided for the backend. The routes marked **proposed** are the
shapes the UI was built against; change them freely and adjust the two small
frontend files named in [Adding an endpoint](#adding-an-endpoint).

## How the frontend talks to a server

Pages never call `fetch`. Everything goes through one TypeScript interface,
`NotesDbApi` in `src/api/client.ts`, which has two implementations:

| | File | Used when |
| --- | --- | --- |
| Sample data | `src/api/mock/` | `VITE_API_MODE=mock` (the default) |
| Real backend | `src/api/http/httpApi.ts` | `VITE_API_MODE=http` |

Screens use the hooks in `src/api/hooks.ts`, and the hooks call whichever
implementation is active. So connecting a feature means filling in one method
in `httpApi.ts`. No page or component changes.

Three files hold everything backend-specific:

- `src/api/wire.ts`: the JSON the backend sends and accepts, field for field
  (snake_case), copied from the Pydantic models in `backend/app/api.py`.
- `src/api/http/mappers.ts`: turns wire objects into the camelCase models the
  UI uses (`src/api/types.ts`).
- `src/api/http/httpApi.ts`: one method per operation. A method the backend
  cannot serve yet throws `NotImplementedError("<the proposed route>")`, and
  the screen shows its normal "Something went wrong" state.

## Running against the local backend

```bash
# 1. backend, from backend/
uvicorn app.main:app --reload            # http://127.0.0.1:8000

# 2. frontend, from frontend/
cp .env.example .env.local               # then set VITE_API_MODE=http
npm install
npm run dev                              # http://localhost:5173
```

The backend has no CORS setup, so the browser calls `/api/...` on the Vite dev
server and Vite forwards it (`vite.config.ts`): `/api/courses` becomes
`http://127.0.0.1:8000/courses`. Set `NOTESDB_BACKEND_URL` if the API runs
somewhere else.

**Who you are signed in as.** With no identity headers the backend uses its
`DEV_ACTOR_EMAIL` account. To act as another seeded user, put
`NOTESDB_DEV_ACTOR_EMAIL` and `NOTESDB_DEV_AUTH_TOKEN` in `frontend/.env.local`.
The dev server adds the two `X-NotesDB-Dev-*` headers on the way through, so
the token never reaches browser code. These are deliberately not `VITE_`
variables (Vite copies those into the JavaScript bundle), and `.env.local` is
ignored by Git.

**Production.** `vite build` writes static files to `frontend/dist/`. Serve
them from the same origin as the API under `/api`, or set `VITE_API_BASE_URL`
at build time and add CORS on the backend. Every unknown path must return
`index.html` (the app uses real URLs such as `/notes/12`).

## What works today in `http` mode

| Screen | Works | Not yet |
| --- | --- | --- |
| Courses home (3.1, 3.2) | Course cards from `GET /courses`; "New in your courses" built from each course's note list | Professor name, note and student counts, "new this week"; the review banner (needs "my notes") |
| Course (4.1 to 4.3) | Header and note rows from `GET /courses` and `GET /courses/{id}/notes`; search by title, sort and "since" are done in the browser | Topic sidebar, tags, author names, formats, filters by topic, tag, author and format |
| Note (5.1 to 5.4) | Title, course, lecture date, source, visibility from `GET /notes/{id}` | Note content, PDF and LaTeX tabs, downloads, topics, tags, accessibility panel, related notes, edit, visibility change, replace file, delete |
| Upload (6.1 to 6.4) | One file per note: `POST /notes`, `PUT` to the presigned URL, `POST /note-files/{id}/complete` | More than one photo per note, topics, tags and visibility at creation, HEIC photos |
| Processing (7.1, 7.5) | Overall state from `GET /notes/{id}` (queued, processing, done, failed) | Per-stage progress, the reason for a failure, retry |
| Review and publish (7.2 to 7.4, 7.6) | | Everything |
| My notes (8.1, 8.2) | | Everything |
| Search (9.1, 9.2) | | Everything |
| Settings and first-time setup (10.1, 2.1 to 2.5) | Name, email and role from `GET /me`; preferences and training are kept in the browser | Saving preferences, training and setup state on the server; department and class year |
| Sign in and sign out (1.1 to 1.5) | | Everything (the development identity adapter has no sign-in) |

Until preferences, training and setup state have endpoints, `http` mode keeps
them in the browser (`src/api/http/localProfile.ts`) and treats everyone as
set up and trained, so the app is usable against the development backend
straight away.

## What each operation needs

"Exists" routes are called today. Everything else is **proposed**. JSON below
uses the backend's snake_case; the matching frontend type is named in each
heading.

### Session and profile

| `NotesDbApi` method | Route | Status |
| --- | --- | --- |
| `getCurrentUser` | `GET /me` | Exists. Needs more fields (below) |
| `signIn(returnTo)` | `GET /auth/login?return_to=/path` | Proposed |
| `signOut` | `POST /auth/logout` | Proposed |
| `updatePreferences` | `PATCH /me/preferences` | Proposed |
| `completeTrainingModule` | `POST /me/training/{module_id}` | Proposed |
| `completeSetup` | `POST /me/setup-complete` | Proposed |
| `reportProblem` | `POST /problem-reports` | Proposed |

`GET /me` (type `User`), fields to add:

```json
{
  "id": 1, "name": "Papa Owusu", "email": "pwu27@colby.edu", "role": "student",
  "department": "Computer Science",
  "class_year": "2027",
  "setup_complete": true,
  "preferences": {
    "text_size": "default",          // default | large | larger
    "contrast": "system",            // system | standard | high
    "default_note_format": "html",   // html | pdf | tex
    "reduce_motion": "system"        // system | reduce | full
  },
  "training": {
    "completed_module_ids": ["why-accessible-notes"],
    "total_modules": 3,
    "completed_at": null
  }
}
```

`users.accessibility_preferences` (jsonb) and `users.training_completed_at`
already exist for this. Module ids are the ones in
`src/content/trainingModules.ts`. The three write routes return the same
object as `GET /me`. `PATCH /me/preferences` takes any subset of the
`preferences` object.

**Sign-in contract.** The "Continue with your Colby account" button sends the
browser to `GET /auth/login?return_to=<in-app path>`. After Google and Okta the
backend sets its session cookie and redirects to one of:

- `return_to` (or `/`) on success,
- `/signin/wrong-account?email=<the address used>` when the account is not a
  Colby one (screen 1.3),
- `/signin/error` for anything else (screen 1.4).

Any API call without a valid session answers `401`; the app then shows the
sign-in page and remembers where the person was. In `httpApi.ts`, `signIn`
then becomes a one-line redirect (the line is there as a comment).
`POST /auth/logout` ends the
session (the app goes to `/signed-out`). Requests are already sent with
`credentials: "include"`, so a cookie session needs no frontend change. The
app warns two minutes before an idle session ends; set
`VITE_SESSION_IDLE_MINUTES` to the backend's idle limit (default 30).

`POST /problem-reports` takes `{ "note_id": 12 | null, "message": "..." }` and
answers `204`.

### Courses

| Method | Route | Status |
| --- | --- | --- |
| `listCourses` | `GET /courses` | Exists. Needs more fields |
| `getCourse` | `GET /courses/{course_id}` | Proposed |
| `listCourseNotes` | `GET /courses/{course_id}/notes` | Exists. Needs filters and more fields |

`GET /courses` rows (type `Course`), fields to add: `professor_name`,
`note_count`, `new_notes_this_week`, `student_count`.

`GET /courses/{course_id}` (type `CourseDetail`), the course row plus:

```json
{
  "topics": [{ "id": 8, "course_id": 1, "name": "Normalization", "parent_topic_id": null, "note_count": 5 }],
  "tags": ["exam review", "lab", "midterm"],
  "authors": [{ "id": 2, "name": "Gent Maksutaj" }]
}
```

`note_count` counts notes the caller may read under the topic, sub-topics
included. `403` when the caller is not in the course (the app shows "You're
not in this course", and names the course when the error body carries
`course_code`), `404` when it does not exist.

`GET /courses/{course_id}/notes`, query parameters the course page sends
(type `CourseNotesQuery`): `topic_id` (includes sub-topics), `q` (title,
headings, topic, tag and author; kept inside this course), `tag`, `author_id`,
`format` (`html`, `pdf` or `tex`), `since` (lecture date, ISO), `sort`
(`newest`, `oldest`, `title`), `limit`. The response becomes
`{ "items": [...], "total": 24 }` so the page can say "24 notes" and offer
"Show more". Today the frontend filters by title and sorts in the browser.

Note rows (type `NoteSummary`), fields to add to `NoteResponse` everywhere it
is returned:

```json
{
  "author_name": "Gent Maksutaj",
  "course_code": "CS 330",
  "topics": [{ "id": 8, "name": "Normalization", "path": ["Normalization"] }],
  "tags": ["exam review"],
  "formats": ["html", "pdf"],          // which verified files exist
  "created_at": "2026-11-19T15:10:00Z"
}
```

### Notes

| Method | Route | Status |
| --- | --- | --- |
| `getNote` | `GET /notes/{note_id}` | Exists. Needs content and more fields |
| `getNoteFileLink` | `GET /notes/{note_id}/files/{format}` | Proposed |
| `listRecentNotes` | `GET /notes/recent?limit=4` | Proposed (built in the browser today) |
| `listMyNotes` | `GET /me/notes` | Proposed |
| `updateNote` | `PATCH /notes/{note_id}` | Proposed |
| `deleteNote` | `DELETE /notes/{note_id}` | Proposed |

`GET /notes/{note_id}` (type `NoteDetail`), the note row plus:

```json
{
  "course_title": "Database Design, Development and Deployment",
  "uploaded_at": "2026-11-19T15:10:00Z",
  "is_own": false,
  "accessibility": { "score": 0.96, "passed": true, "alt_text_verified": true, "checked_at": "..." },
  "content": [
    { "type": "heading", "text": "1. Functional dependencies" },
    { "type": "paragraph", "text": "..." },
    { "type": "equation", "mathml": "<math>...</math>", "spoken": "X arrow Y holds if ..." },
    { "type": "figure", "figure_id": 31, "label": "Figure 1", "caption": "...", "alt_text": "...", "image_url": "https://..." }
  ],
  "tex_source": "\\documentclass{article} ...",
  "related": [{ "id": 2, "title": "Functional dependencies and closure" }]
}
```

`content` is the accessible HTML already split into blocks, so the reader can
draw it with the app's own type and spacing. If it is easier to return the
compiled HTML as one string, say so: the change is contained in the note
page's `WebView` component. MathML is inserted as markup, so it must be
sanitised on the server.

`GET /notes/{note_id}/files/{format}` answers
`{ "url": "...", "filename": "normalization.pdf", "expires_in": 300 }`. It is
`GET /note-files/{file_id}/download` addressed by note and format, because
nothing tells the client a note's file ids today. Returning file ids on the
note works just as well. The app asks again shortly before `expires_in` runs
out.

`GET /me/notes` returns every note the caller wrote, in any status, as
`NoteSummary` rows (the page sorts and groups them).

`PATCH /notes/{note_id}` takes any of `title`, `lecture_date`, `visibility`,
`topic_ids`, `tags` and returns the note as `GET /notes/{note_id}` does.
Author only.

### Upload

| Method | Route | Status |
| --- | --- | --- |
| `uploadFile` + `createNote` | `POST /notes`, presigned `PUT`, `POST /note-files/{file_id}/complete` | Exists, with gaps |
| `replaceNoteFiles` | `PUT /notes/{note_id}/files` | Proposed |

Gaps between the drawn flow and today's `POST /notes`:

1. **One file per note.** Screen 6.1 takes up to ten photos for one note, in
   page order. `CreateNoteRequest.file` is a single file, so the frontend
   sends the first file only. Proposed: `files: [...]` in page order, one
   upload target per file in the response.
2. **Files are chosen before the note has a title.** The UI uploads on step 1
   and collects details on step 2; the backend needs the course and title to
   create an upload target. Today the frontend holds the files in memory
   (hashed) and sends them at the end of step 2, so the progress bars on step
   1 finish at once. A "stage a file first" route would make them real; it is
   optional.
3. **Topics, tags and visibility** are collected on screen 6.3 but
   `CreateNoteRequest` forbids extra fields. Proposed: `topic_ids`, `tags`,
   `visibility`.
4. **HEIC.** The design accepts "JPG, PNG or HEIC"; `_UPLOAD_SPECS` accepts
   JPEG, PNG and WebP. A HEIC photo is rejected with `422` today. Either
   accept `image/heic` or tell us to drop it from the wording
   (`src/lib/uploadRules.ts`).

The file-size limit (25 MB) and accepted types live in
`src/lib/uploadRules.ts` and mirror `MAX_UPLOAD_BYTES` and `_UPLOAD_SPECS`.

### Processing, review and publish

| Method | Route | Status |
| --- | --- | --- |
| `getProcessingStatus` | `GET /notes/{note_id}/processing` | Proposed (overall status from `GET /notes/{id}` today) |
| `retryProcessing` | `POST /notes/{note_id}/retry` | Proposed |
| `getReview` | `GET /notes/{note_id}/review` | Proposed |
| `saveTranscription` | `PUT /notes/{note_id}/tex-source` | Proposed |
| `updateFigure` | `PATCH /note-files/{file_id}` | Proposed |
| `publishNote` | `POST /notes/{note_id}/publish` | Proposed |

`GET /notes/{note_id}/processing` (type `ProcessingStatus`), polled every few
seconds while the note is `queued` or `processing`:

```json
{
  "note": { "...": "NoteResponse" },
  "steps": [
    { "id": "received", "label": "Files received", "detail": "2 photos", "state": "done" },
    { "id": "transcription", "label": "Transcribing handwriting to LaTeX", "detail": "Page 2 of 2", "state": "active" },
    { "id": "compile", "label": "Compiling PDF and web page", "detail": null, "state": "waiting" },
    { "id": "topics", "label": "Suggesting topics", "detail": null, "state": "waiting" },
    { "id": "accessibility", "label": "Accessibility check", "detail": null, "state": "waiting" }
  ],
  "failure": null
}
```

`state` is `done`, `active`, `waiting` or `failed`. The steps map onto
`processing_jobs.stage` (`image_to_tex`/`ocr`/`latex` → transcription,
`compile`, `topic_tagging` → topics, `accessibility_check`). When a stage
fails, `failure` is `{ "title": "...", "detail": "...", "line": 42 | null }`
in words a student can act on; `line` is the LaTeX line to open when the
problem is in the source.

`GET /notes/{note_id}/review` (type `ReviewDraft`) carries everything the
three review steps show: the page photos (`pages`), the transcription split
into blocks with the LaTeX line each came from and any "we were not sure"
flag with its region on the photo (`blocks`), the LaTeX (`tex_source`),
compile errors, the figures with `alt_text` and `alt_text_status`
(`note_files`), the topics with `suggested: true` for
`note_topics.assigned_by = 'pipeline'`, and the accessibility report
(`notes.accessibility_report`). The full shape is the `ReviewDraft` type in
`src/api/types.ts`. `PUT .../tex-source` (`{ "tex_source": "..." }`) and
`PATCH /note-files/{file_id}` (`{ "alt_text"?, "verified"?, "decorative"? }`)
return the same object after recompiling.

`POST /notes/{note_id}/publish` takes
`{ "topic_ids": [8], "visibility": "course" }` and returns the note with
`status: "published"`.

### Search

| Method | Route | Status |
| --- | --- | --- |
| `searchNotes` | `GET /search` | Proposed |

Query (type `SearchQuery`): `q`, `course_id` (repeatable), `topic`
(repeatable, by name), `format` (repeatable), `source` (repeatable), `from`,
`to` (lecture dates), `public_only`, `sort` (`relevance`, `newest`,
`oldest`), `limit`. Response (type `SearchResults`):

```json
{
  "items": [{
    "note": { "...": "NoteResponse" },
    "excerpt": [{ "text": "a relation is in ", "match": false }, { "text": "BCNF", "match": true }, { "text": " when ...", "match": false }]
  }],
  "total": 11,
  "facets": {
    "courses": [{ "value": "1", "label": "CS 330", "count": 9 }],
    "topics": [], "formats": [], "sources": []
  },
  "suggestion": "bcnf decomposition"
}
```

`notes.search_vector` and `extracted_text` are already in the schema for this.
`suggestion` is the "Did you mean" line on the no-results screen and may be
`null`. Facet counts are what each checkbox would give with the other filters
kept.

## Decisions the UI already assumes

These came from the design work; they are written here so the backend and the
UI agree.

- **No professor approval.** Publishing puts the note live at once with the
  visibility the author chose (`docs/development-identity-and-access.md` lists
  this as undecided).
- **Notes in progress are the author's only.** A note that is `queued`,
  `processing`, `needs_review` or `failed` appears in "My notes" and nowhere
  else. Today's read policy does not look at `status`, so the frontend drops
  unfinished and private notes from course lists itself (`isListed` in
  `httpApi.ts`). That rule belongs on the server.
- **Topics are a fixed set per course**, chosen by the professor. Students
  pick from them and cannot create topics. Tags are free text.
- **Visibility words.** `private` is shown as "Only me", `course` as
  "Everyone in CS 330", `public` as "Everyone at Colby" (any signed-in Colby
  account, not the open internet).
- **Replacing a note's file** sends it through processing and review again;
  classmates do not see it until it is published again.
- **Errors.** `401` leads to sign-in, `403` on a course to "You're not in
  this course", `404` to "Page not found", anything else to "Something went
  wrong". A short `reference` string in an error body is shown on that page
  if present.

## Adding an endpoint

1. Add or extend the response model in `src/api/wire.ts` to match the Pydantic
   model.
2. Map it in `src/api/http/mappers.ts` (snake_case in, the camelCase type from
   `src/api/types.ts` out).
3. Replace the `NotImplementedError` in the matching method of
   `src/api/http/httpApi.ts` with a `request(...)` call.
4. Run `npm run typecheck`. The compiler points at anything the new fields
   affect.

The sample-data implementation in `src/api/mock/` shows what each method is
expected to return, including the error cases, and can be read as a working
specification.
