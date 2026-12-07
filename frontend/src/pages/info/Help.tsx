import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { useCurrentUser, useNote, useReportProblem } from "../../api/hooks";
import { Button } from "../../components/Button";
import { useToast } from "../../components/Toast";
import s from "./Info.module.css";

/**
 * Help. Not drawn in Figma; a plain page in the app's own type and spacing
 * so the "Help", "Get help" and "Report a problem with this note" links lead
 * somewhere useful. /help?note=12 opens the report form about that note.
 */
export function Help() {
  const signedIn = Boolean(useCurrentUser().data);
  return (
    <div className={s.page}>
      <div className={s.column}>
        <div className={s.head}>
          <h1 className="heading h44">Help</h1>
          <p className={s.lead}>Short answers to the questions that come up most.</p>
        </div>

        <section className={s.section} aria-labelledby="help-signin">
          <h2 id="help-signin" className="heading h22">
            Signing in
          </h2>
          <p>
            NotesDB uses your Colby account: you choose it on Google's page, then confirm with Colby's Okta sign-in. Personal Google accounts cannot be
            used. If sign-in stops part-way, try again. If your name, email or role is wrong, contact Colby ITS, because those come from Colby and cannot
            be changed in NotesDB.
          </p>
        </section>

        <section className={s.section} aria-labelledby="help-upload">
          <h2 id="help-upload" className="heading h22">
            Uploading a note
          </h2>
          <p>
            Choose Upload note, then add photos of handwritten pages (JPG, PNG, HEIC or WebP) or a typeset file (LaTeX or PDF), up to 25 MB each.
            Everyone completes a short accessibility training once before their first upload. Reading notes never needs it.
          </p>
        </section>

        <section className={s.section} aria-labelledby="help-review">
          <h2 id="help-review" className="heading h22">
            Reviewing before you publish
          </h2>
          <p>
            Handwritten pages are transcribed to LaTeX. Before a note goes live you check the lines NotesDB was unsure about, confirm the description of
            each figure and choose its topics. Notes waiting for you are listed under My notes.
          </p>
        </section>

        <section className={s.section} aria-labelledby="help-visibility">
          <h2 id="help-visibility" className="heading h22">
            Who can see a note
          </h2>
          <ul>
            <li>Course: everyone enrolled in the course.</li>
            <li>Public: anyone signed in at Colby.</li>
            <li>Private: only you.</li>
          </ul>
          <p>You can change this at any time from the note itself, with Change visibility.</p>
        </section>

        <section className={s.section} aria-labelledby="help-report">
          <h2 id="help-report" className="heading h22">
            Report a problem
          </h2>
          {signedIn ? (
            <ReportForm />
          ) : (
            <p>
              <Link to="/signin">Sign in</Link> to send a report. If you cannot sign in at all, contact Colby ITS.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function ReportForm() {
  const [params] = useSearchParams();
  const noteId = Number(params.get("note")) || null;
  const note = useNote(noteId ?? 0, noteId !== null);
  const report = useReportProblem();
  const toast = useToast();
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!message.trim()) return setError("Describe what went wrong so we can look into it.");
    setError(null);
    report.mutate(
      { noteId, message: message.trim() },
      {
        onSuccess: () => {
          setMessage("");
          toast.show({ message: "Thanks. Your report was sent." });
        },
        onError: () => toast.error("We couldn't send your report. Check your connection and try again."),
      },
    );
  }

  return (
    <form className={s.form} onSubmit={submit} noValidate>
      {noteId !== null && <p className={s.about}>About the note: {note.data ? `“${note.data.title}”` : `number ${noteId}`}</p>}
      <div className={s.field}>
        <label htmlFor="report-message" className={s.label}>
          What went wrong?
        </label>
        <textarea
          id="report-message"
          className={s.textarea}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "report-error" : undefined}
        />
        {error && (
          <p id="report-error" className={s.error} role="alert">
            {error}
          </p>
        )}
      </div>
      <Button variant="primary" type="submit" disabled={report.isPending}>
        Send report
      </Button>
    </form>
  );
}
