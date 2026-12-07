import { useEffect, useSyncExternalStore } from "react";
import { useCurrentUser } from "../api/hooks";
import type { DisplayPreferences, TextSize } from "../api/types";
import { setReducedMotionPreference } from "./motion";

/** How much each text-size choice enlarges the app. */
export const TEXT_SCALE: Record<TextSize, number> = { default: 1, large: 1.125, larger: 1.25 };

const contrastQuery = typeof window !== "undefined" && "matchMedia" in window ? window.matchMedia("(prefers-contrast: more)") : null;

function subscribeContrast(listener: () => void) {
  contrastQuery?.addEventListener("change", listener);
  return () => contrastQuery?.removeEventListener("change", listener);
}

/** True when the device itself asks for more contrast. */
export function useSystemHighContrast(): boolean {
  return useSyncExternalStore(
    subscribeContrast,
    () => contrastQuery?.matches ?? false,
    () => false,
  );
}

/** The contrast actually in use: the person's choice, or the device setting until they choose. */
export function resolveContrast(preferences: DisplayPreferences, systemHigh: boolean): "standard" | "high" {
  if (preferences.contrast === "system") return systemHigh ? "high" : "standard";
  return preferences.contrast;
}

/**
 * Puts display preferences into effect for the whole page. Text size uses
 * `zoom` on <html>, so every size in the app (drawn in px, as in Figma)
 * grows together. Contrast swaps colour tokens (styles/tokens.css) and
 * motion goes through lib/motion.ts. `null` restores the defaults.
 */
export function applyDisplayPreferences(preferences: DisplayPreferences | null, systemHighContrast: boolean) {
  const root = document.documentElement;
  const scale = preferences ? TEXT_SCALE[preferences.textSize] : 1;
  root.style.setProperty("zoom", scale === 1 ? "" : String(scale));
  root.style.setProperty("--app-zoom", String(scale));
  root.dataset.contrast = preferences ? resolveContrast(preferences, systemHighContrast) : systemHighContrast ? "high" : "standard";
  const motion = preferences?.reduceMotion ?? "system";
  setReducedMotionPreference(motion === "reduce" ? true : motion === "full" ? false : null);
}

/**
 * Applies the signed-in person's display preferences. Rendered once around
 * every signed-in page; signing out restores the defaults.
 */
export function PreferencesEffect() {
  const preferences = useCurrentUser().data?.preferences ?? null;
  const systemHigh = useSystemHighContrast();
  useEffect(() => {
    applyDisplayPreferences(preferences, systemHigh);
  }, [preferences, systemHigh]);
  useEffect(() => () => applyDisplayPreferences(null, contrastQuery?.matches ?? false), []);
  return null;
}
