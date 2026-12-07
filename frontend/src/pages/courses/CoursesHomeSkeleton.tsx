import { Skeleton } from "../../components/Skeleton";
import s from "./CoursesHome.module.css";

/**
 * Figma 11.5: placeholder shapes in the layout of Courses home, shown when
 * loading takes longer than about half a second (see QueryBoundary, which
 * also announces "Loading your courses").
 */
export function CoursesHomeSkeleton() {
  return (
    <div className={s.page} aria-hidden="true">
      <div className={s.skeletonHead}>
        <Skeleton width={320} height={44} />
        <Skeleton width={180} height={16} />
      </div>
      <div className={s.grid}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={170} style={{ flex: "1 0 0", width: "auto" }} />
        ))}
      </div>
      <div className={s.skeletonList}>
        <Skeleton width={240} height={22} />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={56} />
        ))}
      </div>
    </div>
  );
}
