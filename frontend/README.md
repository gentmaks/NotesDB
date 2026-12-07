# NotesDB frontend

The student side of NotesDB, built from the Figma file "NotesDB wireframes":
sign in, first-time setup, courses, notes, upload, review and publish, My
notes, search, settings and the system states (41 screens).

React 19, TypeScript, Vite, React Router and TanStack Query. Styling is plain
CSS Modules on top of the Colby brand tokens in `src/styles/tokens.css`. There
is no UI kit: every component is drawn to the Figma measurements.

## Run it

Needs Node 20.19 or newer.

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

That is all. With no configuration the app runs on built-in sample data, so
every screen works without the backend, a database or an account.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run typecheck` | TypeScript check only |
| `npm run build` | Type-check, then build static files into `dist/` |
| `npm run preview` | Serve the built files locally |

## See every screen

In sample-data mode, open **http://localhost:5173/dev/screens**. It lists all
41 Figma screens by number and links to each one in the right situation (a
new student, an empty course, a failed upload, and so on).
`/dev/patterns` shows the messages, field errors and the session card from
Figma 11.6. Neither page exists when the app is connected to the backend.

Situations are switched with a `?mock=` parameter, which the screen list
uses for you:

| Parameter | Situation |
| --- | --- |
| `reset` | Back to the default: a student in four courses, training done |
| `signedOut` | Nobody is signed in |
| `firstTime` | First sign-in, setup not done yet |
| `trainingN` | The first N training modules are done (`training1`) |
| `noCourses` | Not enrolled in any course |
| `emptyCourse` | CS 330 has no notes |
| `noUploads` | Nothing uploaded yet |
| `failedNote` | Processing of the sample note failed |
| `wrongAccount`, `signInFails` | Sign-in ends on its two error screens |
| `failing` | Every request fails ("Something went wrong") |
| `delayN` | Every request takes N more milliseconds (`delay4000`), to see loading |
| `offline` | Shows the offline banner |
| `sessionEnding` | Shows the "Still there?" card at once |

Combine them with commas: `/?mock=noCourses,training1`. The choice lasts for
the browser tab.

## Connect it to the backend

Copy `.env.example` to `.env.local`, set `VITE_API_MODE=http`, start the API
(`uvicorn app.main:app --reload` in `backend/`) and run `npm run dev`.

**[docs/backend-mapping.md](docs/backend-mapping.md)** has the details: what
works against today's API, what each screen still needs, the proposed request
and response shapes, and the three files to touch when an endpoint lands.

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_API_MODE` | `mock` | `mock` for sample data, `http` for the FastAPI backend |
| `VITE_API_BASE_URL` | `/api` | Where the backend is reached from the browser |
| `VITE_SESSION_IDLE_MINUTES` | `30` | Idle time before sign-out; the warning card shows two minutes earlier |
| `NOTESDB_BACKEND_URL` | `http://127.0.0.1:8000` | Dev server only: where `/api` is forwarded |
| `NOTESDB_DEV_ACTOR_EMAIL`, `NOTESDB_DEV_AUTH_TOKEN` | unset | Dev server only: act as another seeded user |

The two `NOTESDB_DEV_` values stay on the dev server and are never sent to the
browser. Do not rename them to `VITE_...`: Vite copies `VITE_` variables into
the JavaScript bundle. `.env.local` is ignored by Git.

## Where things are

```text
frontend/
  index.html              entry page for the app
  src/
    main.tsx, App.tsx     start-up and the route table (one line per screen)
    api/
      client.ts           the one interface every screen uses
      types.ts            data models used by the UI
      hooks.ts            data hooks (loading, caching, refreshing)
      mock/               sample data and its behaviour
      http/               the FastAPI implementation
      wire.ts             the backend's JSON, field for field
    components/           shared pieces: buttons, chips, rows, dialogs, top bar
    pages/                one folder per screen group, named like the Figma rows
    content/              the accessibility training lessons
    lib/                  formatting, upload rules, preferences, motion
    styles/tokens.css     colours, type and spacing from the Figma variables
    assets/               logo and the animated illustrations
  docs/backend-mapping.md
  static/                 the backend's own test page (see below)
```

Each page file names the Figma screens it implements in its top comment, so a
screen number is the quickest way to find its code.

## How closely it follows Figma

Every screen was compared against an export of its Figma frame at 1440 px.
Layout, type, colours, spacing, components, illustrations and wording are the
Figma ones; a typical screen differs in well under 1% of its pixels. Fonts are
bundled (Libre Franklin, and Archivo at 112.5% width for headings), so nothing
loads from a font service. Narrower and wider windows adapt from the 1440 px
layout.

Where the build differs, on purpose:

- **Real content where Figma has placeholders.** The grey text bars and the
  boxes labelled "Equation rendered as MathML", "Figure 1" and "PDF viewer"
  are real note text, equations, figures and a PDF viewer. The same goes for
  the transcription preview (7.2), the figures (7.3), the training lesson
  (2.4) and the preview box on 2.2.
- **Animated illustrations.** The app uses the animated drawings, which have
  the hand-drawn outline. Figma holds still copies of the same drawings with a
  cleaner outline. They stop moving when reduced motion is on.
- **States the Figma notes describe but do not draw.** "Continue" on 6.1 is
  dimmed until a file has uploaded, "Complete training" until every module is
  done, and "Continue to publish" while a figure's description is still a
  draft. A− and A+ dim at the ends of their range and while the PDF is
  showing (the PDF viewer has its own zoom). Hover and keyboard-focus styles
  are added throughout.
- **Things built from the notes under the screens.** The "Replace file" and
  "Change visibility" dialogs (same pattern as the delete dialog, 5.4), the
  row menu on My notes (appears when a row is pointed at or focused), the
  LaTeX source view, the finished state of the processing page, and where
  confirmation messages appear (bottom centre).
- **Pages that are not in Figma.** Help (with a short "Report a problem"
  form), Accessibility statement and Privacy are plain pages in the same
  style. Their wording is a first draft and needs a read.
- **Sample data.** My notes lists all twelve sample notes (Figma draws six of
  "12 notes"), and the author view (5.3) shows one of the signed-in student's
  own notes rather than a classmate's.
- **Search.** Matching words are bold in results, and the counts beside each
  filter follow the other filters that are on.
- **One or two pixels.** Figma rounds the width of every piece of text up to a
  whole pixel and browsers do not, so something that follows several labels
  in a row can sit 1 to 2 px to the left of the Figma frame.

Behaviour worth knowing:

- Text size (Default, Large, Larger) enlarges the whole app. Contrast and
  reduced motion follow the device until the person chooses.
- A− and A+ on a note change that note view's text only and are remembered in
  the browser.
- Menus open with Enter and move with the arrow keys, dialogs keep focus
  inside and return it on close, and changes are announced to screen readers,
  as the Figma notes ask.

## The development upload page in `static/`

`static/index.html` is the backend's dependency-free test page for the first
note upload flow. FastAPI serves it at `http://127.0.0.1:8000/` in
development; it needs no `npm install` and is independent of everything
above. It is kept as it was.
