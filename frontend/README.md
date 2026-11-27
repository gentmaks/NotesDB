# NotesDB development page

`static/index.html` is a deliberately minimal, dependency-free browser test
page for the first note upload flow. In development, FastAPI serves it at:

```text
http://127.0.0.1:8000/
```

Start the API from `backend/` with `uvicorn app.main:app --reload`, then open
that address. No Vite server or `npm install` is needed for this page.

It accepts one `.tex` or `.pdf` file, performs the direct S3-compatible upload,
and renders exactly one download button for the newest verified note. The older
Vite scaffold remains available for a future product UI but is not part of this
development harness.
