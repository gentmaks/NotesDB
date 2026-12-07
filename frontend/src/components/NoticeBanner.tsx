import type { ReactNode } from "react";
import s from "./NoticeBanner.module.css";

/** The outlined one-line notice with an action at the right (review reminder, training reminder). */
export function NoticeBanner({ children, action, decoration }: { children: ReactNode; action?: ReactNode; decoration?: ReactNode }) {
  return (
    <div className={s.banner} role="status">
      <p className={s.text}>{children}</p>
      {action}
      {decoration}
    </div>
  );
}
