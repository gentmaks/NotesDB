import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import { API_MODE } from "./api";
import { ApiProvider } from "./api/ApiProvider";
import { AppLayout } from "./components/AppLayout";
import { RequireSession } from "./components/RequireSession";
import { ToastProvider } from "./components/Toast";
import { CoursePage } from "./pages/course/CoursePage";
import { CoursesHome } from "./pages/courses/CoursesHome";
import { DevPatterns } from "./pages/dev/DevPatterns";
import { DevScreens } from "./pages/dev/DevScreens";
import { AccessibilityStatement } from "./pages/info/AccessibilityStatement";
import { Help } from "./pages/info/Help";
import { InfoLayout } from "./pages/info/InfoLayout";
import { Privacy } from "./pages/info/Privacy";
import { MyNotes } from "./pages/mynotes/MyNotes";
import { NotePage } from "./pages/note/NotePage";
import { Processing } from "./pages/review/Processing";
import { Published } from "./pages/review/Published";
import { ReviewFigures } from "./pages/review/ReviewFigures";
import { ReviewPublish } from "./pages/review/ReviewPublish";
import { ReviewTranscription } from "./pages/review/ReviewTranscription";
import { Search } from "./pages/search/Search";
import { Settings } from "./pages/settings/Settings";
import { SetupComplete } from "./pages/setup/SetupComplete";
import { SetupLayout } from "./pages/setup/SetupLayout";
import { SetupModule } from "./pages/setup/SetupModule";
import { SetupPreferences } from "./pages/setup/SetupPreferences";
import { SetupTraining } from "./pages/setup/SetupTraining";
import { SetupWelcome } from "./pages/setup/SetupWelcome";
import { SignIn } from "./pages/signin/SignIn";
import { SignedOut, SignInError, SignInRedirect, WrongAccount } from "./pages/signin/SignInStates";
import { NotFound, RouteError } from "./pages/system/ErrorPages";
import { EditNote } from "./pages/upload/EditNote";
import { UploadDetails } from "./pages/upload/UploadDetails";
import { UploadFiles } from "./pages/upload/UploadFiles";
import { UploadLayout } from "./pages/upload/UploadFlow";

/**
 * Every address in the app. Three groups:
 *   1. Signed out: sign in and its outcomes (Figma 1.1 to 1.5).
 *   2. Signed in: first-time setup (2.x), then the app under the top bar (3.x to 10.x).
 *   3. Open to anyone: Help and the Accessibility statement.
 * Errors thrown while loading a page are shown by RouteError (Figma 11.1 to 11.3).
 */
const router = createBrowserRouter([
  {
    errorElement: <RouteError frame="standalone" />,
    children: [
      { path: "/signin", element: <SignIn /> },
      { path: "/signin/redirect", element: <SignInRedirect /> },
      { path: "/signin/wrong-account", element: <WrongAccount /> },
      { path: "/signin/error", element: <SignInError /> },
      { path: "/signed-out", element: <SignedOut /> },

      {
        element: <RequireSession />,
        children: [
          {
            element: <SetupLayout />,
            children: [
              { path: "/setup", element: <SetupWelcome /> },
              { path: "/setup/preferences", element: <SetupPreferences /> },
              { path: "/setup/training", element: <SetupTraining /> },
              { path: "/setup/training/:moduleId", element: <SetupModule /> },
              { path: "/setup/complete", element: <SetupComplete /> },
            ],
          },
          {
            element: <AppLayout />,
            children: [
              {
                // Keeps the top bar on screen when a page fails to load.
                errorElement: <RouteError />,
                children: [
                  { path: "/", element: <CoursesHome /> },
                  { path: "/courses", element: <Navigate to="/" replace /> },
                  { path: "/courses/:courseId", element: <CoursePage /> },
                  { path: "/notes/:noteId", element: <NotePage /> },
                  { path: "/notes/:noteId/edit", element: <EditNote /> },
                  { path: "/notes/:noteId/processing", element: <Processing /> },
                  { path: "/notes/:noteId/review", element: <ReviewTranscription /> },
                  { path: "/notes/:noteId/review/figures", element: <ReviewFigures /> },
                  { path: "/notes/:noteId/publish", element: <ReviewPublish /> },
                  { path: "/notes/:noteId/published", element: <Published /> },
                  { path: "/my-notes", element: <MyNotes /> },
                  { path: "/search", element: <Search /> },
                  { path: "/settings", element: <Settings /> },
                  {
                    path: "/upload",
                    element: <UploadLayout />,
                    children: [
                      { index: true, element: <UploadFiles /> },
                      { path: "details", element: <UploadDetails /> },
                    ],
                  },
                  { path: "*", element: <NotFound /> },
                ],
              },
            ],
          },
        ],
      },

      // Sample-data mode only: an index of every Figma screen, and the 11.6 pattern sheet.
      ...(API_MODE === "mock"
        ? [
            { path: "/dev/screens", element: <DevScreens /> },
            { path: "/dev/patterns", element: <DevPatterns /> },
          ]
        : []),

      {
        element: <InfoLayout />,
        children: [
          { path: "/help", element: <Help /> },
          { path: "/accessibility", element: <AccessibilityStatement /> },
          { path: "/privacy", element: <Privacy /> },
        ],
      },
    ],
  },
]);

export default function App() {
  return (
    <ApiProvider>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </ApiProvider>
  );
}
