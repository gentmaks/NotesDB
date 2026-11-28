# Development identity and access design

This document records the deliberately small access-control foundation added
before choosing a production identity provider. It is a local-development
bridge, not a deployment authentication design.

## Current identity boundary

Every current actor-aware route obtains its user through
`app.auth.get_current_actor`. Keeping this dependency in one module means a
future OIDC/JWT implementation can replace the adapter without changing every
route.

The adapter works only when `APP_ENV=development`:

- With no identity header, the server selects the existing account named by
  `DEV_ACTOR_EMAIL`. This preserves the static local upload page without
  sending a secret to the browser.
- To select a different local account, a request must include both
  `X-NotesDB-Dev-Actor` and `X-NotesDB-Dev-Token`. The token must match the
  private `DEV_AUTH_TOKEN` setting using a constant-time comparison.
- The requested email is normalized for lookup and must already exist in the
  `users` table. The request can never create an account or supply a role,
  author ID, enrollment, ownership, bucket, or object key.
- Missing, bad, or unknown override credentials return `401`. A missing
  configured default actor, or use outside development, returns `503`.

Set a unique `DEV_AUTH_TOKEN` only in ignored `backend/.env` when testing with
multiple local users. It is intentionally blank in `backend/.env.example` and
must never be embedded in static JavaScript, committed, or used in a deployed
environment.

There is no migration in this slice. `users.email` is sufficient for an
explicitly temporary development lookup, but it is not an immutable external
identity. Once an identity provider is chosen, add a provider-subject mapping
(preferably a separate identity table or a provider-scoped unique subject) and
replace this adapter.

## Current accounts, courses, and enrollment API

The API exposes the following small surface:

| Route | Rule |
| --- | --- |
| `GET /me` | Returns the actor resolved by the identity boundary. |
| `GET /courses` | Returns only courses the actor owns or is enrolled in. |
| `POST /courses` | Only a user whose persisted role is `professor` may create a course. The server assigns that actor as owner; the request cannot choose an owner. |
| `POST /courses/{course_id}/enrollments` | Only the course owner may enroll an existing user. It returns `201` when adding the membership and `200` when the same membership already exists. |
| `GET /courses/{course_id}/enrollments` | Only the course owner may see the roster. |

There is deliberately no public `POST /users`, client-writable role field, or
undocumented administrator bypass. Real account provisioning belongs with the
chosen identity system. Course ownership is not inferred from a client-supplied
ID.

The existing note-upload endpoint already follows the same course rule: a
course owner or an enrolled user may create a note for that course, and the API
derives `author_id` from the resolved actor. Upload completion remains
author-only. The development-only "latest download" route also remains limited
to the actor's own verified source file.

## Implemented note visibility and file downloads

The schema already contained the needed author, course, `visibility`, and
upload-state fields, so this read-access slice required no migration. The API
now exposes these routes:

| Route | Rule |
| --- | --- |
| `GET /courses/{course_id}/notes` | Requires course ownership or enrollment; returns the actor's own notes plus course-visible and public notes. |
| `GET /notes/{note_id}` | Applies the visibility matrix below and returns `404` when the actor cannot read the note. |
| `GET /note-files/{file_id}/download` | Applies note visibility first, requires `upload_state == verified`, then creates a short-lived URL from the persisted object key. |

The implemented read policy is:

| Note visibility | Author | Course owner / enrolled peer | Other authenticated user |
| --- | --- | --- | --- |
| `private` | Allowed | Denied | Denied |
| `course` | Allowed | Allowed | Denied |
| `public` | Allowed | Allowed | Allowed |

"Public" here means any actor resolved by the current identity boundary; it
does not mean anonymous internet access. The author can always read their own
note. A denied note or file returns `404` so a caller cannot enumerate another
user's note or file IDs. A course-list request returns `403` to someone with
no access to the course itself.

The download endpoint performs all authorization and verification checks before
it calls object storage. It passes the database's persisted object key to the
server-configured storage bucket with the configured short TTL; the client
never supplies a bucket or object key. Pending, failed, or expired files
receive no URL.

Note `status` intentionally does not change this first read policy. The product
has not yet decided whether publication requires professor approval, so hiding
or exposing notes based on processing state would silently choose a workflow.
That policy belongs with a future visibility-transition or approval endpoint.

This policy intentionally does not give a professor silent access to a
student's private note. If instructor review is required, model it explicitly
as a workflow or visibility transition rather than weakening the meaning of
`private`.

## Deliberately deferred decisions

- Production sign-in provider, token validation, session handling, and account
  provisioning.
- External identity schema and email-change/linking behavior.
- Administrator capabilities; no blanket access was assumed.
- Whether a student may make a note course-visible or public immediately, or
  whether a professor must approve publication.
- Note versioning/forking and the behavior of LaTeX/processing failures.

Those choices affect durable authorization and data semantics, so they should
be made before treating this development boundary as production-ready.

## Incremental commit record

The work was intentionally split into small reviewable changes:

1. `56a0459 Add development identity boundary` centralized local actor
   resolution, guarded optional actor switching, and tested its failure modes.
2. `c73701f Add course creation and listing API` added `/me`, scoped course
   listing, and professor-owned course creation.
3. `e57895c Add owner-managed course enrollment API` added idempotent,
   owner-only enrollment and roster operations.
4. `2fe18cc Enforce note visibility on reads` added course listings and note
   details that apply the private/course/public matrix without leaking hidden
   identifiers.
5. `59cff7f Add authorized note file downloads` added short-lived download
   targets only for visible, verified objects.

The integration tests cover identity selection and rejection, production-mode
disablement, professor-versus-student course creation, scoped course lists,
owner-only enrollment, idempotent enrollment, author/course/public visibility,
and the guarantee that denied or unverified files never reach the storage URL
signing call. Existing upload tests remain the storage-lifecycle regression
coverage. The full backend suite passed 22 tests when this document was added.
