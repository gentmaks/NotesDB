import { Link } from "react-router";
import s from "./Info.module.css";

/**
 * Accessibility statement. Not drawn in Figma; a plain page in the app's own
 * type and spacing so the account menu link leads somewhere. Review the
 * wording with the team before launch: it describes how this frontend is
 * built, not the result of an audit.
 */
export function AccessibilityStatement() {
  return (
    <div className={s.page}>
      <div className={s.column}>
        <div className={s.head}>
          <h1 className="heading h44">Accessibility statement</h1>
          <p className={s.lead}>NotesDB exists so that every student in a course can read the same notes. That includes the app itself.</p>
        </div>

        <section className={s.section} aria-labelledby="a11y-aim">
          <h2 id="a11y-aim" className="heading h22">
            What we aim for
          </h2>
          <p>
            We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA, in the app and in every note it publishes. NotesDB has not
            yet had an independent audit.
          </p>
        </section>

        <section className={s.section} aria-labelledby="a11y-app">
          <h2 id="a11y-app" className="heading h22">
            In the app
          </h2>
          <ul>
            <li>Everything works with a keyboard, and the focused control is always outlined.</li>
            <li>Pages use headings, landmarks and labelled controls, and status messages are announced by screen readers.</li>
            <li>Text size, contrast and motion can be changed in Settings and apply everywhere.</li>
            <li>Meaning is never carried by colour alone.</li>
          </ul>
        </section>

        <section className={s.section} aria-labelledby="a11y-notes">
          <h2 id="a11y-notes" className="heading h22">
            In the notes
          </h2>
          <ul>
            <li>Each note is published as a web page with real headings and reading order, and as a PDF.</li>
            <li>Maths is written as MathML, so a screen reader can speak it.</li>
            <li>Figures carry a text description, which the author checks before publishing.</li>
            <li>Each note shows the result of its accessibility check.</li>
          </ul>
        </section>

        <section className={s.section} aria-labelledby="a11y-limits">
          <h2 id="a11y-limits" className="heading h22">
            Known limits
          </h2>
          <ul>
            <li>The original photos of handwritten pages are images. The transcription beside them is the accessible version.</li>
            <li>The PDF view relies on your browser's own PDF reader.</li>
          </ul>
        </section>

        <section className={s.section} aria-labelledby="a11y-feedback">
          <h2 id="a11y-feedback" className="heading h22">
            Tell us what gets in your way
          </h2>
          <p>
            If any part of NotesDB is hard to use, <Link to="/help#help-report">report a problem</Link> and say what you were trying to do. For
            accommodations in your courses, contact Colby's accessibility services.
          </p>
        </section>
      </div>
    </div>
  );
}
