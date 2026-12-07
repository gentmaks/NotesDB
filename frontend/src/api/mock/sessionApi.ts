import { TRAINING_MODULE_IDS } from "../../content/trainingModules";
import type { HelpApi, SessionApi, SetupApi } from "../client";
import { ApiError } from "../errors";
import { call, currentUser } from "./db";
import { getMockState, setMockState } from "./state";

export const sessionApi: SessionApi & SetupApi & HelpApi = {
  getCurrentUser: () => call(currentUser, { steady: true }),

  signIn: () =>
    call(
      () => {
        const state = getMockState();
        if (state.wrongAccount) throw new ApiError(403, "pwu27@gmail.com");
        if (state.signInFails) throw new ApiError(502, "Colby sign-in did not finish.");
        setMockState({ signedOut: false });
      },
      { needsSession: false },
    ),

  updatePreferences: (patch) =>
    call(() => {
      setMockState({ preferences: { ...getMockState().preferences, ...patch } });
      return currentUser();
    }),

  signOut: () =>
    call(
      () => {
        setMockState({ signedOut: true });
      },
      { needsSession: false },
    ),

  completeTrainingModule: (moduleId) =>
    call(() => {
      if (!TRAINING_MODULE_IDS.includes(moduleId)) throw new ApiError(404, "training module not found");
      const state = getMockState();
      if (!state.completedModules.includes(moduleId)) {
        const completedModules = [...state.completedModules, moduleId];
        const allDone = TRAINING_MODULE_IDS.every((id) => completedModules.includes(id));
        setMockState({ completedModules, trainingCompletedAt: allDone ? new Date().toISOString() : null });
      }
      return currentUser();
    }),

  completeSetup: () =>
    call(() => {
      setMockState({ firstTime: false });
      return currentUser();
    }),

  reportProblem: (report) =>
    call(() => {
      if (!report.message.trim()) throw new ApiError(422, "Describe the problem before sending.");
    }),
};
