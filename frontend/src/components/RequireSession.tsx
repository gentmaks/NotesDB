import { Navigate, Outlet, useLocation } from "react-router";
import { isApiError } from "../api/errors";
import { useCurrentUser } from "../api/hooks";
import { PreferencesEffect } from "../lib/preferences";
import { SessionLoading } from "./SessionLoading";
import { SessionTimeout } from "./SessionTimeout";
import { RouteToast } from "./Toast";

/**
 * Gate for signed-in pages. Sends people who are not signed in to the
 * sign-in page (remembering where they were going) and first-time users
 * to setup.
 */
export function RequireSession() {
  const user = useCurrentUser();
  const location = useLocation();

  if (user.isPending) return <SessionLoading />;
  if (user.isError) {
    if (isApiError(user.error) && user.error.isUnauthenticated) {
      return <Navigate to="/signin" replace state={{ from: location.pathname + location.search }} />;
    }
    throw user.error;
  }
  if (!user.data.setupComplete && !location.pathname.startsWith("/setup")) {
    return <Navigate to="/setup" replace />;
  }
  return (
    <>
      <PreferencesEffect />
      <SessionTimeout />
      <RouteToast />
      <Outlet />
    </>
  );
}
