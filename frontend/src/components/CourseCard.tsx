import { Link } from "react-router";
import type { Course } from "../api/types";
import { plural } from "../lib/format";
import s from "./CourseCard.module.css";
import { Illus, type IllusName } from "./Illus";

/** The four stickers that peek over the cards' top-right corners, in order. */
const STICKERS: Array<{ name: IllusName; rotate: number }> = [
  { name: "sticker/folder", rotate: -8 },
  { name: "sticker/books", rotate: 6 },
  { name: "sticker/compass", rotate: -10 },
  { name: "sticker/bulb", rotate: 9 },
];

function newNotesLabel(count: number): string {
  return count === 0 ? "No new notes" : `${count} new this week`;
}

/** Figma: CourseCard, with its corner sticker. `index` picks the sticker. */
export function CourseCard({ course, index }: { course: Course; index: number }) {
  const sticker = STICKERS[index % STICKERS.length]!;
  return (
    <Link to={`/courses/${course.id}`} className={s.card}>
      <h3 className={`heading h28 ${s.code}`}>{course.code}</h3>
      <p className={s.title}>{course.title}</p>
      {course.professorName && <p className={s.prof}>{course.professorName}</p>}
      <span className={s.rule} />
      <p className={s.stats}>
        {course.noteCount !== null && <span className={s.count}>{plural(course.noteCount, "note")}</span>}
        {course.newNotesThisWeek !== null && <span className={s.fresh}>{newNotesLabel(course.newNotesThisWeek)}</span>}
      </p>
      <Illus name={sticker.name} width={58} rotate={sticker.rotate} className={s.sticker} />
    </Link>
  );
}
