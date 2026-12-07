import { useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation, useNavigate, useRouteError } from "react-router";
import { isApiError } from "../../api/errors";
import { Button } from "../../components/Button";
import { MessagePage, sceneArt, type MessageArt } from "../../components/MessagePage";

type Frame = "app" | "standalone";

const SAD_MULE: MessageArt = { name: "mule/sad", width: 120, rotate: -4, left: "calc(100% + 60px)", top: "-0.5px" };

/** Figma 11.1. The same screen for a wrong address and for a note the person may not read. */
export function NotFound({ frame = "app" }: { frame?: Frame }) {
  const navigate = useNavigate();
  return (
    <MessagePage
      title="We can't find that page"
      frame={frame}
      art={sceneArt("scene/not found")}
      actions={
        <>
          <Button variant="primary" to="/">
            Go to your courses
          </Button>
          <Button onClick={() => navigate(-1)}>Go back</Button>
        </>
      }
    >
      It may have been removed, or you may not have access to it. If someone sent you a link to a note, ask them to check who it is shared with.
    </MessagePage>
  );
}

/** Figma 11.2. `courseCode` is shown when the server names the course. */
export function NotInCourse({ courseCode, frame = "app" }: { courseCode?: string; frame?: Frame }) {
  return (
    <MessagePage
      title="You're not in this course"
      frame={frame}
      art={SAD_MULE}
      actions={
        <Button variant="primary" to="/">
          Go to your courses
        </Button>
      }
    >
      Only people enrolled in {courseCode ?? "this course"} can see its notes. If you should be in it, ask your professor to add you.
    </MessagePage>
  );
}

/** Figma 11.3. `onRetry` loads the page again; `reference` helps support find the failure. */
export function SomethingWentWrong({ reference, onRetry, frame = "app" }: { reference?: string; onRetry: () => void; frame?: Frame }) {
  return (
    <MessagePage
      title="Something went wrong on our side"
      frame={frame}
      art={sceneArt("scene/failed", -23.25)}
      footnote={reference ? `Reference: ${reference}` : undefined}
      actions={
        <>
          <Button variant="primary" onClick={onRetry}>
            Try again
          </Button>
          <Button to="/">Go to your courses</Button>
        </>
      }
    >
      Nothing you did caused this, and your notes are safe. Try again in a moment.
    </MessagePage>
  );
}

/**
 * The router's error screen. Pages throw what their queries failed with
 * (see QueryBoundary); this picks the matching message: 404 not found,
 * 403 not in the course, 401 signed out, anything else "something went wrong".
 */
export function RouteError({ frame = "app" }: { frame?: Frame }) {
  const error = useRouteError();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  if (isApiError(error)) {
    if (error.isUnauthenticated) {
      return <Navigate to="/signed-out" replace state={{ from: location.pathname + location.search }} />;
    }
    if (error.isNotFound) return <NotFound frame={frame} />;
    if (error.isForbidden) return <NotInCourse frame={frame} courseCode={error.courseCode} />;
  } else if (import.meta.env.DEV) {
    // A bug in the app rather than an answer from the server: keep it visible while developing.
    console.error(error);
  }

  async function retry() {
    await queryClient.resetQueries();
    navigate(location.pathname + location.search + location.hash, { replace: true, state: location.state });
  }
  return <SomethingWentWrong frame={frame} reference={isApiError(error) ? error.reference : undefined} onRetry={() => void retry()} />;
}
