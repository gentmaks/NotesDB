import { Link, Outlet } from "react-router";
import { useCurrentUser } from "../../api/hooks";
import wordmark from "../../assets/logo/notesdb-wordmark-color.svg";
import { AppLayout } from "../../components/AppLayout";
import { RouteToast } from "../../components/Toast";
import { PreferencesEffect } from "../../lib/preferences";
import s from "./Info.module.css";

/**
 * Frame for pages anyone may read (Help, Accessibility statement). Signed-in
 * people get the usual top bar; everyone else gets the wordmark and a way to
 * sign in.
 */
export function InfoLayout() {
  const user = useCurrentUser();
  if (user.isPending) return null;
  if (user.data) {
    return (
      <>
        <PreferencesEffect />
        <RouteToast />
        <AppLayout />
      </>
    );
  }
  return (
    <div className={s.app}>
      <header className={s.header}>
        <Link to="/signin" aria-label="NotesDB home">
          <img src={wordmark} alt="" width={131.72} height={24} />
        </Link>
        <Link to="/signin" className={s.signIn}>
          Sign in
        </Link>
      </header>
      <main id="main" className={s.main}>
        <Outlet />
      </main>
    </div>
  );
}
