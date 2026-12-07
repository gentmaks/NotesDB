import { Outlet } from "react-router";
import s from "./AppLayout.module.css";
import { OfflineBanner } from "./OfflineBanner";
import { TopBar } from "./TopBar";

/** Frame for every signed-in page: top bar, then the page. */
export function AppLayout() {
  return (
    <div className={s.app}>
      <a href="#main" className={s.skip}>
        Skip to content
      </a>
      <TopBar />
      <OfflineBanner />
      <main id="main" className={s.main} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
