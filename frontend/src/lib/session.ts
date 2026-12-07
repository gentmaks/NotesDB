/**
 * How long a signed-in person can be inactive before NotesDB signs them out,
 * and how long before that the "Still there?" card appears. The real limit
 * belongs to the backend's session; set VITE_SESSION_IDLE_MINUTES to match it.
 */
const configured = Number(import.meta.env.VITE_SESSION_IDLE_MINUTES);

const idleMs = (Number.isFinite(configured) && configured > 0 ? configured : 30) * 60_000;

export const sessionTiming = {
  idleMs,
  warnMs: 2 * 60_000,
};

/** Sample-data "sessionEnding" scenario: the card appears straight away, once. */
export function endSessionSoonForDemo() {
  sessionTiming.idleMs = sessionTiming.warnMs;
}

/** Back to the configured limit (after "Stay signed in" in the demo scenario). */
export function restoreSessionTiming() {
  sessionTiming.idleMs = idleMs;
}
