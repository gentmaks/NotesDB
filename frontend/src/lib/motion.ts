import { useSyncExternalStore } from "react";

const query = typeof window !== "undefined" && "matchMedia" in window ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

let override: boolean | null = null;
const listeners = new Set<() => void>();

function snapshot() {
  return override ?? query?.matches ?? false;
}

/** Keeps <html data-motion="reduce|full"> in step, which styles/base.css reads to switch transitions off. */
function publish() {
  document.documentElement.dataset.motion = snapshot() ? "reduce" : "full";
  listeners.forEach((listener) => listener());
}

/**
 * The NotesDB "Reduce motion" preference. `null` follows the device setting,
 * `true` / `false` force it. Called by lib/preferences.ts.
 */
export function setReducedMotionPreference(value: boolean | null) {
  override = value;
  publish();
}

if (typeof document !== "undefined") {
  publish();
  query?.addEventListener("change", publish);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True when animation should be avoided. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
