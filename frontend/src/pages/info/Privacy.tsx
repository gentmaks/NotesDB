import { Link } from "react-router";
import s from "./Info.module.css";

/**
 * Privacy. Not drawn in Figma; the sign-in tile links to it. This is a plain
 * description of what the app keeps, written from how the frontend and the
 * backend's tables work. It is a draft: have the course staff or Colby
 * review the wording before real students use NotesDB.
 */
export function Privacy() {
  return (
    <div className={s.page}>
      <div className={s.column}>
        <div className={s.head}>
          <h1 className="heading h44">Privacy</h1>
          <p className={s.lead}>What NotesDB keeps about you, and who can see it.</p>
        </div>

        <section className={s.section} aria-labelledby="privacy-account">
          <h2 id="privacy-account" className="heading h22">
            Your account
          </h2>
          <p>
            You sign in with your Colby account. NotesDB receives your name, Colby email and role from that sign-in and never sees your password. It also
            keeps your display preferences and whether you have completed the accessibility training.
          </p>
        </section>

        <section className={s.section} aria-labelledby="privacy-notes">
          <h2 id="privacy-notes" className="heading h22">
            Your notes
          </h2>
          <p>
            NotesDB stores the files you upload and the web page, PDF and LaTeX made from them. Each published note shows your name as its author. You
            choose who can read it: only you, everyone in the course, or anyone signed in at Colby. You can change that, or delete the note and its
            files, at any time.
          </p>
        </section>

        <section className={s.section} aria-labelledby="privacy-questions">
          <h2 id="privacy-questions" className="heading h22">
            Questions
          </h2>
          <p>
            Ask through <Link to="/help#help-report">Help</Link>, or talk to your professor.
          </p>
        </section>
      </div>
    </div>
  );
}
