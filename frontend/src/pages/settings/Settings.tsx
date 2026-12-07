import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useCurrentUser, useSignOut } from "../../api/hooks";
import type { User } from "../../api/types";
import { Button } from "../../components/Button";
import { DetailRows } from "../../components/DetailRows";
import { DisplayPreferenceRows } from "../../components/DisplayPreferenceRows";
import { Illus } from "../../components/Illus";
import { QueryBoundary } from "../../components/QueryBoundary";
import { useToast } from "../../components/Toast";
import { dateLong, ROLE_WORD } from "../../lib/format";
import { trainingComplete, trainingProgressLabel } from "../../lib/training";
import s from "./Settings.module.css";

const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "display", label: "Display and accessibility" },
  { id: "training", label: "Accessibility training" },
  { id: "session", label: "Session" },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

/** Figma 10.1. Display choices save as soon as they change; the rest is read-only or a single action. */
export function Settings() {
  const user = useCurrentUser();
  return (
    <QueryBoundary queries={[user]} loadingLabel="Loading settings">
      {() => <SettingsPage user={user.data!} />}
    </QueryBoundary>
  );
}

function SettingsPage({ user }: { user: User }) {
  const toast = useToast();
  const navigate = useNavigate();
  const signOut = useSignOut();
  const { current, goTo } = useSectionNav();
  const done = trainingComplete(user.training);

  return (
    <div className={s.page}>
      <nav className={s.side} aria-label="Settings sections">
        <ul className={s.sideList}>
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className={`${s.sideLink} ${current === section.id ? s.sideCurrent : ""}`}
                aria-current={current === section.id ? "true" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  goTo(section.id);
                }}
              >
                {section.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className={s.main}>
        <div className={s.column}>
          <div className={s.head}>
            <h1 className="heading h44">Settings</h1>
            <Illus name="sticker/sliders" width={56} rotate={8} x={207} y={-5.5} />
          </div>

          <section id="profile" className={s.section} aria-labelledby="profile-title">
            <h2 id="profile-title" className="heading h22" tabIndex={-1}>
              Profile
            </h2>
            <DetailRows
              rows={[
                { label: "Name", value: user.name },
                { label: "Colby email", value: user.email },
                { label: "Role", value: ROLE_WORD[user.role] },
              ]}
            />
            <p className={s.note}>Managed by Colby. Contact ITS to change these.</p>
          </section>

          <section id="display" className={s.section} aria-labelledby="display-title">
            <h2 id="display-title" className="heading h22" tabIndex={-1}>
              Display and accessibility
            </h2>
            <DisplayPreferenceRows
              onSaved={(sentence) => toast.show({ message: sentence })}
              onError={(retry) => toast.error("We couldn't save that change. Check your connection and try again.", { label: "Try again", onAction: retry })}
            />
            <p className={s.note}>Changes save automatically.</p>
          </section>

          <section id="training" className={s.section} aria-labelledby="training-title">
            <h2 id="training-title" className="heading h22" tabIndex={-1}>
              Accessibility training
            </h2>
            <div className={s.trainingRow}>
              <p className={s.trainingText}>
                {done ? (user.training.completedAt ? `Completed on ${dateLong(user.training.completedAt)}` : "Completed") : trainingProgressLabel(user.training)}
              </p>
              <Button to="/setup/training">{done ? "Review modules" : "Continue training"}</Button>
            </div>
          </section>

          <section id="session" className={`${s.section} ${s.session}`} aria-labelledby="session-title">
            <h2 id="session-title" className="heading h22" tabIndex={-1}>
              Session
            </h2>
            <p className={s.sessionText}>Signed in through Colby (Google and Okta).</p>
            <Button disabled={signOut.isPending} onClick={() => signOut.mutate(undefined, { onSuccess: () => navigate("/signed-out") })}>
              Sign out
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}

/**
 * The side list follows the section being read and jumps to a section when
 * one is chosen (or named in the address, e.g. /settings#display).
 */
function useSectionNav() {
  const location = useLocation();
  const [current, setCurrent] = useState<SectionId>("profile");
  /** While a chosen section is being scrolled to, the list keeps showing that choice. */
  const heldUntil = useRef(0);

  function goTo(id: SectionId, focus = true) {
    const section = document.getElementById(id);
    if (!section) return;
    heldUntil.current = Date.now() + 900;
    setCurrent(id);
    section.scrollIntoView({ block: "start" });
    if (focus) section.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    window.history.replaceState(window.history.state, "", `#${id}`);
  }

  useEffect(() => {
    const id = location.hash.slice(1);
    if (SECTIONS.some((section) => section.id === id)) goTo(id as SectionId, false);
    // Runs once for the address the page was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onScroll() {
      if (Date.now() < heldUntil.current) return;
      const line = 140;
      let found: SectionId = "profile";
      for (const { id } of SECTIONS) {
        const top = document.getElementById(id)?.getBoundingClientRect().top ?? Infinity;
        if (top <= line) found = id;
      }
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (atEnd && window.scrollY > 0) found = "session";
      setCurrent(found);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return { current, goTo };
}
