import wordmark from "../assets/logo/notesdb-wordmark-color.svg";
import s from "./TopBar.module.css";

/**
 * Shown while the app finds out who is signed in: the top bar's frame with
 * only the wordmark, in the same place, so nothing jumps when the real top
 * bar or the sign-in page takes over.
 */
export function SessionLoading() {
  return (
    <div className={`${s.bar} ${s.loading}`} role="status">
      <span className={s.logo}>
        <img src={wordmark} alt="" width={131.72} height={24} />
      </span>
      <span className="visually-hidden">Loading NotesDB</span>
    </div>
  );
}
