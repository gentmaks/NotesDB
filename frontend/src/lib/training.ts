import type { TrainingProgress } from "../api/types";

/** True once every accessibility-training module is finished, which unlocks uploading. */
export function trainingComplete(training: TrainingProgress): boolean {
  return training.completedModuleIds.length >= training.totalModules;
}

/** "1 of 3 modules complete" */
export function trainingProgressLabel(training: TrainingProgress): string {
  return `${Math.min(training.completedModuleIds.length, training.totalModules)} of ${training.totalModules} modules complete`;
}
