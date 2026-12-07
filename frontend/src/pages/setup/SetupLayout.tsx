import type { ReactNode } from "react";
import { Link, Outlet, useNavigate } from "react-router";
import { useSignOut } from "../../api/hooks";
import wordmark from "../../assets/logo/notesdb-wordmark-color.svg";
import { OfflineBanner } from "../../components/OfflineBanner";
import { Waves } from "../../components/Waves";
import s from "./Setup.module.css";

/** Frame for first-time setup and training (2.1 to 2.5): a quiet header instead of the top bar. */
export function SetupLayout() {
  return (
    <div className={s.app}>
      <a href="#main" className={s.skip}>
        Skip to content
      </a>
      <Outlet />
    </div>
  );
}

interface SetupPageProps {
  /** The words in the middle of the header, e.g. "Step 1 of 3". */
  step: string;
  title: string;
  /** The sentence under the title. */
  intro: ReactNode;
  /** A sticker or scene placed relative to the 640px column. */
  art?: ReactNode;
  /** The wave lines of the "Setup complete" screen. */
  waves?: boolean;
  children: ReactNode;
}

/** One setup screen: header with the step, then a 640px column with the title, intro and content. */
export function SetupPage({ step, title, intro, art, waves = false, children }: SetupPageProps) {
  const signOut = useSignOut();
  const navigate = useNavigate();
  return (
    <>
      {waves && <Waves side="right" className={s.waves} />}
      <header className={s.header}>
        <Link to="/" aria-label="NotesDB home">
          <img src={wordmark} alt="" width={131.72} height={24} />
        </Link>
        <p className={s.step}>{step}</p>
        <button type="button" className={s.signOut} onClick={() => signOut.mutate(undefined, { onSuccess: () => navigate("/signed-out") })}>
          Sign out
        </button>
      </header>
      <OfflineBanner />
      <main id="main" className={s.main} tabIndex={-1}>
        <div className={s.column}>
          <div className={s.head}>
            <h1 className="heading h36">{title}</h1>
            <p className={s.intro}>{intro}</p>
          </div>
          {children}
          {art}
        </div>
      </main>
    </>
  );
}

/** The row of buttons at the foot of a setup screen: Back on the left, the main action on the right. */
export function SetupFooter({ back, children }: { back?: ReactNode; children: ReactNode }) {
  return (
    <div className={s.footer}>
      {back ?? <span />}
      {children}
    </div>
  );
}
