# Scribe-note test data

Temporary sample notes for developing NotesDB until the database is seeded.
They come from Colby course pages the professor shared:

- `cs381-f23/`: CS 381, Fall 2023 ([scribe notes page](https://cs.colby.edu/courses/F23/cs381/scribeNotes.html)). 11 notes across 10 lectures.
- `cs375-f26/`: CS 375, Fall 2026 ([schedule](https://cs.colby.edu/courses/F26/cs375/schedule.html)). The 12 LaTeX-typeset notes from Oct 26 onward. The earlier notes are handwritten scans (about 85 MB) and are not included.

Each lecture has its own folder. `manifest.json` lists every note with its lecture number, title, date, author (when the page names one), file type, local path and source URL.

To re-download the PDFs, run `./fetch.sh` from this folder. It skips files that already exist.

Notes for CS 381 lectures 3 and 4 share one PDF (`lect3.pdf`), as on the course page. Lectures 5, 9, 11, 12 and 15 to 20 had no posted notes.
