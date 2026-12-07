import type { ReactNode } from "react";
import { Link } from "react-router";
import s from "./NoteRow.module.css";

interface NoteRowProps {
  /** Where the row leads. */
  to: string;
  title: string;
  /** Second line under the title, e.g. "Gent Maksutaj · Lecture of Nov 18". */
  meta: ReactNode;
  /** 200px column: topic or course. May contain its own link. */
  topic?: ReactNode;
  /** 120px column: usually a <Badge>. */
  status?: ReactNode;
  /** 100px column at the right: formats or the next action. */
  trailing?: ReactNode;
  /**
   * A "more actions" button for the row. It sits at the row's right edge and
   * stays out of sight until the row is pointed at or reached with the keyboard.
   */
  menu?: ReactNode;
}

/**
 * Figma: NoteRow. The whole row is one click target for the note; links placed
 * in the columns (a topic, a row action) stay separately clickable.
 */
export function NoteRow({ to, title, meta, topic, status, trailing, menu }: NoteRowProps) {
  return (
    <li className={s.row}>
      <div className={s.main}>
        <Link to={to} className={s.title}>
          {title}
        </Link>
        <p className={s.meta}>{meta}</p>
      </div>
      <div className={s.topic}>{topic}</div>
      <div className={s.status}>{status}</div>
      <div className={s.trailing}>{trailing}</div>
      {menu && <div className={s.menu}>{menu}</div>}
    </li>
  );
}

/** `gap` is the space between rows in px (the home page uses 4, other lists none). */
export function NoteList({ children, label, gap = 0 }: { children: ReactNode; label: string; gap?: number }) {
  return (
    <ul className={s.list} aria-label={label} style={gap ? { gap } : undefined}>
      {children}
    </ul>
  );
}
