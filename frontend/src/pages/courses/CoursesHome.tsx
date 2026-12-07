import { useCourses, useCurrentUser, useMyNotes, useRecentNotes } from "../../api/hooks";
import type { NoteSummary } from "../../api/types";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { CourseCard } from "../../components/CourseCard";
import { EmptyState } from "../../components/EmptyState";
import { Illus } from "../../components/Illus";
import { NoteList, NoteRow } from "../../components/NoteRow";
import { NoticeBanner } from "../../components/NoticeBanner";
import { QueryBoundary } from "../../components/QueryBoundary";
import { dateShort, dotJoin, formatList, plural } from "../../lib/format";
import { statusLabel } from "../../lib/notes";
import s from "./CoursesHome.module.css";
import { CoursesHomeSkeleton } from "./CoursesHomeSkeleton";

/** Figma 3.1 Courses home and 3.2 Courses home, no courses yet. */
export function CoursesHome() {
  const user = useCurrentUser();
  const courses = useCourses();
  const recent = useRecentNotes(4);
  const mine = useMyNotes();

  return (
    <QueryBoundary queries={[user, courses, recent, mine]} loading={<CoursesHomeSkeleton />} loadingLabel="Loading your courses">
      {() => {
        const list = courses.data ?? [];
        const training = user.data!.training;
        const modulesLeft = training.totalModules - training.completedModuleIds.length;
        const term = list[0]?.term ?? "Fall 2026";
        const reviewCount = (mine.data ?? []).filter((note) => note.status === "needs_review").length;
        return (
          <div className={s.page}>
            {modulesLeft > 0 && (
              <NoticeBanner action={<Button to="/setup/training">Continue training</Button>}>
                Finish the accessibility training to unlock uploading. {plural(modulesLeft, "module")} left.
              </NoticeBanner>
            )}

            <header className={s.header}>
              <h1 className="heading h44">Your courses</h1>
              <p className={s.sub}>{dotJoin([term, list.length > 0 && plural(list.length, "course")])}</p>
            </header>

            {reviewCount > 0 && (
              <NoticeBanner
                action={<Button to="/my-notes">Review notes</Button>}
                decoration={<Illus name="mule/reading" width={104} rotate={3} className={s.mule} />}
              >
                {reviewCount === 1
                  ? "1 of your notes needs your review before it can be published."
                  : `${reviewCount} of your notes need your review before they can be published.`}
              </NoticeBanner>
            )}

            {list.length === 0 ? (
              <EmptyState
                scene="scene/empty courses"
                title="No courses yet"
                action={<Button to="/search?scope=public">Browse public notes</Button>}
              >
                Your professor adds you to a course. Once they do, it shows up here. In the meantime you can read notes that are
                shared with all of Colby.
              </EmptyState>
            ) : (
              <ul className={s.grid} aria-label="Your courses">
                {list.map((course, index) => (
                  <li key={course.id} className={s.cell}>
                    <CourseCard course={course} index={index} />
                  </li>
                ))}
              </ul>
            )}

            {list.length > 0 && (recent.data?.length ?? 0) > 0 && (
              <section className={s.recent} aria-labelledby="recent-heading">
                <h2 id="recent-heading" className={`heading h22 ${s.recentHeading}`}>
                  <span className={s.recentText}>
                    New in your courses
                    <Illus name="sticker/stickies" width={40} rotate={-10} className={s.stickies} />
                  </span>
                </h2>
                <NoteList label="New in your courses" gap={4}>
                  {recent.data!.map((note) => (
                    <RecentRow key={note.id} note={note} />
                  ))}
                </NoteList>
              </section>
            )}
          </div>
        );
      }}
    </QueryBoundary>
  );
}

function RecentRow({ note }: { note: NoteSummary }) {
  return (
    <NoteRow
      to={`/notes/${note.id}`}
      title={note.title}
      meta={dotJoin([note.authorName, note.lectureDate && `Lecture of ${dateShort(note.lectureDate)}`])}
      topic={dotJoin([note.courseCode, note.topics[0]?.path[0]])}
      status={<Badge>{statusLabel(note.status)}</Badge>}
      trailing={formatList(note.formats)}
    />
  );
}
