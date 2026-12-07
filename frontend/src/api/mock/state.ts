import { TRAINING_MODULE_IDS } from "../../content/trainingModules";
import type { DisplayPreferences } from "../types";

/**
 * Switches that put the mock API into the situations drawn in Figma
 * (a brand-new student, an empty course, and so on). Set them with a URL
 * parameter, e.g. /courses?mock=noCourses,training1 . "?mock=reset" clears
 * everything. The developer screen list at /dev/screens links to each one.
 */
export interface MockFlags {
  /** Nobody is signed in. */
  signedOut: boolean;
  /** First sign-in: setup (2.1 to 2.5) has not been completed. */
  firstTime: boolean;
  /** The student is not enrolled in any course. */
  noCourses: boolean;
  /** CS 330 has no notes yet. */
  emptyCourse: boolean;
  /** The student has not uploaded anything. */
  noUploads: boolean;
  /** Extra delay in ms added to every call, to see loading states. */
  delayMs: number;
  /** Every call fails with a server error. */
  failing: boolean;
  /** Processing of the student's "Normalization" note failed (screen 7.5). */
  failedNote: boolean;
  /** Show the "You're offline" banner (11.4) without losing the connection. */
  offline: boolean;
  /** Show the "Still there?" card (11.6) straight away. */
  sessionEnding: boolean;
  /** Sign-in ends on "This account can't use NotesDB" (1.3). */
  wrongAccount: boolean;
  /** Sign-in ends on "We couldn't sign you in" (1.4). */
  signInFails: boolean;
}

export interface MockState extends MockFlags {
  preferences: DisplayPreferences;
  /** Ids of the training modules the student has finished ("?mock=training1" sets the first one). */
  completedModules: string[];
  /** When the last module was finished. */
  trainingCompletedAt: string | null;
}

const KEY = "notesdb.mock.v2";

export const defaultPreferences: DisplayPreferences = {
  textSize: "default",
  contrast: "system",
  defaultNoteFormat: "html",
  reduceMotion: "system",
};

const defaults: MockState = {
  signedOut: false,
  firstTime: false,
  noCourses: false,
  emptyCourse: false,
  noUploads: false,
  delayMs: 0,
  failing: false,
  failedNote: false,
  offline: false,
  sessionEnding: false,
  wrongAccount: false,
  signInFails: false,
  preferences: defaultPreferences,
  completedModules: [...TRAINING_MODULE_IDS],
  trainingCompletedAt: "2026-11-02T15:00:00Z",
};

function read(): MockState {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) return { ...defaults, ...(JSON.parse(raw) as Partial<MockState>) };
  } catch {
    // Storage can be unavailable (private mode); fall back to defaults.
  }
  return { ...defaults };
}

let state = read();

export function getMockState(): MockState {
  return state;
}

export function setMockState(patch: Partial<MockState>) {
  state = { ...state, ...patch };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Ignore: the state still lives in memory for this page load.
  }
}

export function resetMockState() {
  state = { ...defaults };
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Ignore.
  }
}

/**
 * Applies a "?mock=" value such as "noCourses,training1" or "reset".
 * Unlisted flags go back to their defaults so each link describes one
 * complete situation.
 */
export function applyMockParam(value: string) {
  const next: MockState = { ...defaults, preferences: state.preferences };
  for (const raw of value.split(",")) {
    const flag = raw.trim();
    if (!flag || flag === "reset") continue;
    const training = /^training(\d)$/.exec(flag);
    const delay = /^delay(\d+)$/.exec(flag);
    if (training) {
      next.completedModules = TRAINING_MODULE_IDS.slice(0, Number(training[1]));
      next.trainingCompletedAt = next.completedModules.length === TRAINING_MODULE_IDS.length ? defaults.trainingCompletedAt : null;
    }
    else if (delay) next.delayMs = Number(delay[1]);
    else if (flag === "signedOut" || flag === "firstTime" || flag === "noCourses" || flag === "emptyCourse" || flag === "noUploads" || flag === "failing" || flag === "failedNote" || flag === "offline" || flag === "sessionEnding" || flag === "wrongAccount" || flag === "signInFails") {
      next[flag] = true;
    }
  }
  if (value.split(",").includes("reset")) next.preferences = defaultPreferences;
  state = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Ignore.
  }
}
