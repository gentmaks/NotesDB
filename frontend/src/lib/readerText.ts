import { useSyncExternalStore } from "react";

/**
 * The A− / A+ controls on a note. They change the size of the note's own text
 * (web page and LaTeX views) and are remembered in this browser. The app-wide
 * "Text size" setting is separate and multiplies with this.
 */
const STEPS = [0.875, 1, 1.125, 1.25, 1.5];
const DEFAULT_STEP = 1;
const KEY = "notesdb.reader.textStep";

function read(): number {
  try {
    const stored = Number(localStorage.getItem(KEY));
    return Number.isInteger(stored) && stored >= 0 && stored < STEPS.length && localStorage.getItem(KEY) !== null ? stored : DEFAULT_STEP;
  } catch {
    return DEFAULT_STEP;
  }
}

let step = read();
const listeners = new Set<() => void>();

function setStep(next: number) {
  if (next < 0 || next >= STEPS.length || next === step) return;
  step = next;
  try {
    localStorage.setItem(KEY, String(step));
  } catch {
    // Private windows may refuse storage; the choice then lasts until the page closes.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useReaderTextScale() {
  const current = useSyncExternalStore(
    subscribe,
    () => step,
    () => DEFAULT_STEP,
  );
  return {
    scale: STEPS[current] ?? 1,
    canShrink: current > 0,
    canGrow: current < STEPS.length - 1,
    smaller: () => setStep(current - 1),
    larger: () => setStep(current + 1),
  };
}
