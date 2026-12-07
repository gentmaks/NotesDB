import { TRAINING_MODULE_IDS } from "../../content/trainingModules";
import { defaultPreferences } from "../mock/state";
import type { DisplayPreferences, TrainingProgress } from "../types";

/**
 * Interim home for the parts of a person's profile the backend has no
 * endpoint for yet: display preferences (users.accessibility_preferences),
 * training progress (users.training_completed_at) and whether first-time
 * setup is done. They are kept in this browser only. Replace this file with
 * fields on GET /me plus PATCH /me/preferences, POST /me/training/{module_id}
 * and POST /me/setup-complete when those exist (see
 * frontend/docs/backend-mapping.md).
 *
 * Until then everyone counts as set up and trained, so the app is usable
 * against the development backend straight away.
 */
const KEY = "notesdb.profile.v1";

interface LocalProfile {
  preferences: DisplayPreferences;
  completedModuleIds: string[];
  trainingCompletedAt: string | null;
  setupComplete: boolean;
}

const defaults: LocalProfile = {
  preferences: defaultPreferences,
  completedModuleIds: [...TRAINING_MODULE_IDS],
  trainingCompletedAt: null,
  setupComplete: true,
};

function read(): LocalProfile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<LocalProfile>;
      return { ...defaults, ...saved, preferences: { ...defaultPreferences, ...saved.preferences } };
    }
  } catch {
    // Storage unavailable: use defaults.
  }
  return defaults;
}

function write(next: LocalProfile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Ignore: the change still applies for this page load through the cache.
  }
}

export function readLocalProfile(): { preferences: DisplayPreferences; training: TrainingProgress; setupComplete: boolean } {
  const profile = read();
  return {
    preferences: profile.preferences,
    training: {
      completedModuleIds: profile.completedModuleIds,
      totalModules: TRAINING_MODULE_IDS.length,
      completedAt: profile.trainingCompletedAt,
    },
    setupComplete: profile.setupComplete,
  };
}

export function saveLocalPreferences(patch: Partial<DisplayPreferences>) {
  const profile = read();
  write({ ...profile, preferences: { ...profile.preferences, ...patch } });
}

export function saveLocalTrainingModule(moduleId: string) {
  const profile = read();
  if (profile.completedModuleIds.includes(moduleId)) return;
  const completedModuleIds = [...profile.completedModuleIds, moduleId];
  const allDone = TRAINING_MODULE_IDS.every((id) => completedModuleIds.includes(id));
  write({ ...profile, completedModuleIds, trainingCompletedAt: allDone ? new Date().toISOString() : null });
}

export function saveLocalSetupComplete() {
  write({ ...read(), setupComplete: true });
}
