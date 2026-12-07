import { useRef, useState, type CSSProperties } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router";
import { useApi } from "../../api/ApiProvider";
import { useCurrentUser, useNote, useNoteFileLink } from "../../api/hooks";
import type { NoteBlock, NoteDetail, NoteFormat } from "../../api/types";
import { Breadcrumb, type Crumb } from "../../components/Breadcrumb";
import { Button } from "../../components/Button";
import { Caret } from "../../components/Caret";
import { Chip } from "../../components/Chip";
import { DeleteNoteDialog } from "../../components/DeleteNoteDialog";
import { Dialog } from "../../components/Dialog";
import { Dropdown, MenuItem } from "../../components/Dropdown";
import { QueryBoundary } from "../../components/QueryBoundary";
import { ReplaceFileDialog } from "../../components/ReplaceFileDialog";
import { Segmented } from "../../components/Segmented";
import { VisibilityDialog } from "../../components/VisibilityDialog";
import { dateLong, dateMedium, dotJoin } from "../../lib/format";
import { audienceSentence, sourceLabel, visibilityLabel } from "../../lib/notes";
import { useReaderTextScale } from "../../lib/readerText";
import s from "./NotePage.module.css";

const FORMAT_TABS: Array<{ value: NoteFormat; label: string }> = [
  { value: "html", label: "Web page" },
  { value: "pdf", label: "PDF" },
  { value: "tex", label: "LaTeX source" },
];

/** Figma 5.1 web page view, 5.2 PDF view, 5.3 as its author, 5.4 delete confirmation. */
export function NotePage() {
  const noteId = Number(useParams().noteId);
  const note = useNote(noteId);
  const user = useCurrentUser();
  return (
    <QueryBoundary queries={[note, user]} loadingLabel="Loading note">
      {() => {
        // The author's unpublished notes live on the processing and review screens.
        if (note.data!.status !== "published") return <Navigate to={`/notes/${noteId}/processing`} replace />;
        return <NoteView note={note.data!} preferred={user.data!.preferences.defaultNoteFormat} />;
      }}
    </QueryBoundary>
  );
}

const PDF_ZOOM_HINT = "Use the zoom controls inside the PDF viewer";

function NoteView({ note, preferred }: { note: NoteDetail; preferred: NoteFormat }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get("view") as NoteFormat | null;
  const view: NoteFormat = requested && FORMAT_TABS.some((tab) => tab.value === requested) ? requested : preferred;
  const textSize = useReaderTextScale();
  // The embedded PDF viewer has its own zoom, so the two buttons rest while it is showing.
  const sizable = view !== "pdf";
  const topic = note.topics[0];

  const crumbs: Crumb[] = [{ label: "Courses", to: "/" }];
  if (note.courseCode) crumbs.push({ label: note.courseCode, to: `/courses/${note.courseId}` });
  if (topic) crumbs.push({ label: topic.path[0] ?? topic.name, to: topic.id > 0 ? `/courses/${note.courseId}?topic=${topic.id}` : undefined });

  function setView(next: NoteFormat) {
    const nextParams = new URLSearchParams(params);
    if (next === preferred) nextParams.delete("view");
    else nextParams.set("view", next);
    setParams(nextParams, { replace: true, preventScrollReset: true });
  }

  return (
    <div className={s.page}>
      {note.isOwn && <OwnerBar note={note} />}
      <div className={s.body}>
        <article className={s.reader}>
          <Breadcrumb items={crumbs} />
          <header className={s.titleBlock}>
            <h1 className="heading h44">{note.title}</h1>
            <p className={s.byline}>
              {dotJoin([note.authorName, note.lectureDate && `Lecture of ${dateLong(note.lectureDate)}`, note.courseCode])}
            </p>
          </header>

          <div className={s.toolbar}>
            <Segmented label="Format" value={view} options={FORMAT_TABS} onChange={setView} />
            <div className={s.tools}>
              <Chip onClick={textSize.smaller} disabled={!sizable || !textSize.canShrink} aria-label="Smaller text" title={sizable ? undefined : PDF_ZOOM_HINT}>
                A−
              </Chip>
              <Chip onClick={textSize.larger} disabled={!sizable || !textSize.canGrow} aria-label="Larger text" title={sizable ? undefined : PDF_ZOOM_HINT}>
                A+
              </Chip>
              <DownloadMenu note={note} />
            </div>
          </div>

          {view === "pdf" ? (
            <PdfView note={note} />
          ) : (
            <div className={s.sized} style={{ zoom: textSize.scale, "--reader-zoom": textSize.scale } as CSSProperties}>
              {view === "html" ? <WebView blocks={note.content} /> : <TexView source={note.texSource} />}
            </div>
          )}
        </article>

        <DetailsPanel note={note} />
      </div>
    </div>
  );
}

/** The accessible web page: real headings, MathML read aloud by screen readers, figures with alt text. */
function WebView({ blocks }: { blocks: NoteBlock[] }) {
  if (blocks.length === 0) return <p className={s.unavailable}>The web page version of this note is not available yet.</p>;
  return (
    <div className={s.article}>
      {blocks.map((block, index) => {
        switch (block.type) {
          case "heading":
            return (
              <h2 key={index} className="heading h24">
                {block.text}
              </h2>
            );
          case "paragraph":
            return <p key={index}>{block.text}</p>;
          case "equation":
            return (
              <div
                key={index}
                className={s.equation}
                role="math"
                aria-label={block.spoken}
                // MathML comes from the note's processed, sanitised HTML.
                dangerouslySetInnerHTML={{ __html: block.mathml }}
              />
            );
          case "figure":
            return (
              <figure key={index} className={s.figure}>
                <div className={s.figureBox}>
                  {block.imageUrl ? <img src={block.imageUrl} alt={block.altText} /> : <span role="img" aria-label={block.altText}>{block.label}</span>}
                </div>
                <figcaption>{block.caption}</figcaption>
              </figure>
            );
        }
      })}
    </div>
  );
}

function PdfView({ note }: { note: NoteDetail }) {
  const link = useNoteFileLink(note.id, "pdf");
  // File links are short-lived and get renewed in the background. The open
  // document keeps the address it loaded from, so a renewal never reloads it.
  const loaded = useRef<string | null>(null);
  if (link.data && !loaded.current) loaded.current = link.data.url;
  return (
    <div className={s.viewer}>
      {loaded.current ? (
        <iframe src={loaded.current} title={`${note.title} (PDF)`} className={s.pdf} />
      ) : (
        <p className={s.viewerNote} role="status">
          {link.isError ? "The PDF could not be loaded. Try the web page view, or download the file." : "Loading the PDF"}
        </p>
      )}
    </div>
  );
}

function TexView({ source }: { source: string | null }) {
  if (!source) return <p className={s.unavailable}>The LaTeX source of this note is not available.</p>;
  const lines = source.replace(/\n$/, "").split("\n");
  return (
    <pre className={s.code} tabIndex={0} aria-label="LaTeX source, read only">
      <code>
        {lines.map((line, index) => (
          <span key={index} className={s.codeLine}>
            <span className={s.lineNo} aria-hidden="true">
              {index + 1}
            </span>
            {line || " "}
            {"\n"}
          </span>
        ))}
      </code>
    </pre>
  );
}

function DownloadMenu({ note }: { note: NoteDetail }) {
  const api = useApi();
  const [failed, setFailed] = useState(false);

  async function download(format: NoteFormat) {
    setFailed(false);
    try {
      const link = await api.getNoteFileLink(note.id, format);
      const anchor = document.createElement("a");
      anchor.href = link.url;
      anchor.download = link.filename;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <Dropdown
        label="Download this note"
        align="end"
        trigger={(props) => (
          <Button {...props}>
            Download
            <Caret />
          </Button>
        )}
      >
        <MenuItem onSelect={() => download("pdf")}>PDF</MenuItem>
        <MenuItem onSelect={() => download("html")}>Web page</MenuItem>
        <MenuItem onSelect={() => download("tex")}>LaTeX source</MenuItem>
      </Dropdown>
      <Dialog
        open={failed}
        title="The download did not start"
        onClose={() => setFailed(false)}
        actions={
          <Button variant="primary" onClick={() => setFailed(false)}>
            OK
          </Button>
        }
      >
        <p>Nothing is wrong with the note. Check your connection and try again.</p>
      </Dialog>
    </>
  );
}

/** Figma 5.3: only the author sees this bar. */
function OwnerBar({ note }: { note: NoteDetail }) {
  const [dialog, setDialog] = useState<"delete" | "visibility" | "replace" | null>(null);
  const code = note.courseCode ?? "this course";
  const close = () => setDialog(null);

  return (
    <div className={s.ownerBar}>
      <p className={s.ownerText}>This is your note. {audienceSentence(note, code)}</p>
      <Chip to={`/notes/${note.id}/edit`}>Edit details</Chip>
      <Chip onClick={() => setDialog("visibility")}>Change visibility</Chip>
      <Chip onClick={() => setDialog("replace")}>Replace file</Chip>
      <Chip onClick={() => setDialog("delete")}>Delete</Chip>

      <DeleteNoteDialog note={note} open={dialog === "delete"} onClose={close} />
      <ReplaceFileDialog note={note} open={dialog === "replace"} onClose={close} />
      <VisibilityDialog note={note} open={dialog === "visibility"} onClose={close} />
    </div>
  );
}

function DetailsPanel({ note }: { note: NoteDetail }) {
  const [report, setReport] = useState(false);
  const a11y = note.accessibility;
  const score = a11y.score !== null ? `${Math.round(a11y.score * 100)}%` : null;
  return (
    <aside className={s.panel} aria-label="About this note">
      <section className={s.section}>
        <h2 className={s.label}>Details</h2>
        <dl className={s.rows}>
          <Row term="Course" value={note.courseCode} />
          <Row term="Lecture" value={dateMedium(note.lectureDate)} />
          <Row term="Uploaded" value={dateMedium(note.uploadedAt)} />
          <Row term="Source" value={sourceLabel(note.sourceType)} />
          <Row term="Visibility" value={visibilityLabel(note.visibility)} />
        </dl>
      </section>

      {note.topics.length > 0 && (
        <section className={s.section}>
          <h2 className={s.label}>Topics</h2>
          <div className={s.chips}>
            {note.topics.map((topic) => (
              <Chip key={topic.id} to={topic.id > 0 ? `/courses/${note.courseId}?topic=${topic.id}` : undefined}>
                {topic.name}
              </Chip>
            ))}
          </div>
        </section>
      )}

      {note.tags.length > 0 && (
        <section className={s.section}>
          <h2 className={s.label}>Tags</h2>
          <div className={s.chips}>
            {note.tags.map((tag) => (
              <Chip key={tag} to={`/courses/${note.courseId}?tag=${encodeURIComponent(tag)}`}>
                {tag}
              </Chip>
            ))}
          </div>
        </section>
      )}

      {a11y.passed !== null && (
        <section className={s.section}>
          <h2 className={s.label}>Accessibility</h2>
          <dl className={s.rows}>
            <Row term="Check" value={dotJoin([a11y.passed ? "Passed" : "Needs work", score])} />
            {a11y.altTextVerified !== null && <Row term="Alt text" value={a11y.altTextVerified ? "Verified by author" : "Not verified yet"} />}
          </dl>
          <button type="button" className={s.link} onClick={() => setReport(true)}>
            View accessibility report
          </button>
          <Dialog
            open={report}
            title="Accessibility report"
            onClose={() => setReport(false)}
            actions={
              <Button variant="primary" onClick={() => setReport(false)}>
                Close
              </Button>
            }
          >
            <p>
              {a11y.passed ? "This note passed the automatic accessibility check" : "This note did not pass the automatic accessibility check"}
              {score ? ` with a score of ${score}` : ""}
              {a11y.checkedAt ? `, run on ${dateLong(a11y.checkedAt)}` : ""}.
            </p>
            <p>
              The check covers heading order, reading order, maths written as MathML, colour contrast and a text description for every figure.{" "}
              {a11y.altTextVerified ? "The author has confirmed each figure description." : "Figure descriptions are still automatic drafts."}
            </p>
          </Dialog>
        </section>
      )}

      {note.related.length > 0 && (
        <section className={s.section}>
          <h2 className={s.label}>Related notes</h2>
          <ul className={s.related}>
            {note.related.map((other) => (
              <li key={other.id}>
                <Link to={`/notes/${other.id}`}>{other.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className={s.report}>
        <Link to={`/help?note=${note.id}`}>Report a problem with this note</Link>
      </div>
    </aside>
  );
}

function Row({ term, value }: { term: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className={s.row}>
      <dt>{term}</dt>
      <dd>{value}</dd>
    </div>
  );
}
