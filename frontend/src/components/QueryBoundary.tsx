import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";

interface QueryBoundaryProps {
  /** Queries the page cannot render without. */
  queries: ReadonlyArray<UseQueryResult<unknown, Error>>;
  /** Placeholder shapes matching the page being loaded (Figma 11.5). */
  loading?: ReactNode;
  /** What screen readers hear while loading, e.g. "Loading your courses". */
  loadingLabel?: string;
  children: () => ReactNode;
}

/** Loading takes this long before placeholders appear, so fast loads do not flash. */
const SKELETON_DELAY_MS = 500;

/**
 * Waits for a page's required queries. Errors are re-thrown so the route's
 * error screen (not found, not in this course, something went wrong) shows.
 */
export function QueryBoundary({ queries, loading = null, loadingLabel = "Loading", children }: QueryBoundaryProps) {
  const failed = queries.find((query) => query.isError);
  const pending = queries.some((query) => query.isPending);
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    if (!pending) {
      setShowSkeleton(false);
      return;
    }
    const timer = setTimeout(() => setShowSkeleton(true), SKELETON_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  if (failed) throw failed.error;
  if (pending) {
    return (
      <div role="status" aria-live="polite" aria-busy="true">
        <span className="visually-hidden">{loadingLabel}</span>
        {showSkeleton ? loading : null}
      </div>
    );
  }
  return <>{children()}</>;
}
