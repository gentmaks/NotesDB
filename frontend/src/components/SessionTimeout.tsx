import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { queryKeys, useSignOut } from "../api/hooks";
import { restoreSessionTiming, sessionTiming } from "../lib/session";
import { Button } from "./Button";
import s from "./SessionTimeout.module.css";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

/**
 * Figma 11.6, "Session about to end". After a period with no activity the
 * card asks "Still there?" two minutes before signing the person out, so
 * nobody loses their place without warning. Rendered once for signed-in pages.
 */
export function SessionTimeout() {
  const [msLeft, setMsLeft] = useState<number | null>(null);
  const lastActivity = useRef(Date.now());
  const warning = msLeft !== null;
  const dialog = useRef<HTMLDialogElement>(null);
  const signOut = useSignOut();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  function leave(remember: boolean) {
    setMsLeft(null);
    const state = remember ? { from: location.pathname + location.search } : undefined;
    signOut.mutate(undefined, { onSettled: () => navigate("/signed-out", { state }) });
  }

  function stay() {
    restoreSessionTiming();
    lastActivity.current = Date.now();
    setMsLeft(null);
    // Any request tells the server the person is still here.
    void queryClient.invalidateQueries({ queryKey: queryKeys.me });
  }

  // Activity counts until the card is showing; after that only its buttons do.
  useEffect(() => {
    if (warning) return;
    const touch = () => {
      lastActivity.current = Date.now();
    };
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, touch, { passive: true }));
    return () => ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, touch));
  }, [warning]);

  useEffect(() => {
    const check = () => {
      const left = sessionTiming.idleMs - (Date.now() - lastActivity.current);
      if (left <= 0) leave(true);
      else setMsLeft(left <= sessionTiming.warnMs ? left : null);
    };
    check();
    const timer = setInterval(check, 1000);
    return () => clearInterval(timer);
    // `leave` only reads refs and the current location.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (warning && !element.open) element.showModal();
    if (!warning && element.open) element.close();
  }, [warning]);

  const minutes = msLeft === null ? 0 : Math.ceil(msLeft / 60_000);
  return (
    <dialog
      ref={dialog}
      className={s.card}
      aria-labelledby="session-timeout-title"
      aria-describedby="session-timeout-text"
      onCancel={(event) => {
        event.preventDefault();
        stay();
      }}
    >
      {warning && <SessionCard minutes={minutes} onStay={stay} onSignOut={() => leave(false)} />}
    </dialog>
  );
}

/** What the card says (Figma 11.6, "Session about to end"). */
export function SessionCard({ minutes, onStay, onSignOut }: { minutes: number; onStay: () => void; onSignOut: () => void }) {
  return (
    <div className={s.body}>
      <h2 id="session-timeout-title" className="heading h20">
        Still there?
      </h2>
      <p id="session-timeout-text" className={s.text}>
        You'll be signed out in {minutes <= 1 ? "1 minute" : `${minutes} minutes`} to keep your account safe.
      </p>
      <div className={s.actions}>
        <Button variant="primary" onClick={onStay}>
          Stay signed in
        </Button>
        <Button onClick={onSignOut}>Sign out</Button>
      </div>
    </div>
  );
}
