import { useCurrentUser, useUpdatePreferences } from "../api/hooks";
import type { DisplayPreferences } from "../api/types";
import { useReducedMotion } from "../lib/motion";
import { resolveContrast, useSystemHighContrast } from "../lib/preferences";
import { Segmented } from "./Segmented";
import s from "./DisplayPreferenceRows.module.css";

interface DisplayPreferenceRowsProps {
  /** Taller rows, as drawn in first-time setup (2.2). Settings (10.1) uses the default. */
  roomy?: boolean;
  /** Called after a change has been saved, with a sentence such as "Text size set to Large." */
  onSaved?: (sentence: string) => void;
  /** Called when a change could not be saved; `retry` repeats it. */
  onError?: (retry: () => void) => void;
}

/**
 * The four display choices shared by first-time setup (2.2) and Settings
 * (10.1). Each is a labelled radio group that saves as soon as it changes.
 * Contrast and motion follow the device until the person chooses here.
 */
export function DisplayPreferenceRows({ roomy = false, onSaved, onError }: DisplayPreferenceRowsProps) {
  const preferences = useCurrentUser().data?.preferences;
  const update = useUpdatePreferences();
  const systemHigh = useSystemHighContrast();
  const reducedMotion = useReducedMotion();
  if (!preferences) return null;

  function save(patch: Partial<DisplayPreferences>, sentence: string) {
    update.mutate(patch, { onSuccess: () => onSaved?.(sentence), onError: () => onError?.(() => save(patch, sentence)) });
  }

  const row = `${s.row} ${roomy ? s.roomy : ""}`;
  return (
    <>
      <div className={row}>
        <div className={s.words}>
          <span className={s.title}>Text size</span>
          <span className={s.hint}>Scales all text in the app and in accessible notes.</span>
        </div>
        <Segmented
          label="Text size"
          value={preferences.textSize}
          options={[
            { value: "default", label: "Default" },
            { value: "large", label: "Large" },
            { value: "larger", label: "Larger" },
          ]}
          onChange={(textSize) => save({ textSize }, `Text size set to ${{ default: "Default", large: "Large", larger: "Larger" }[textSize]}.`)}
        />
      </div>
      <div className={row}>
        <div className={s.words}>
          <span className={s.title}>Contrast</span>
          <span className={s.hint}>High contrast uses pure black and white with stronger outlines.</span>
        </div>
        <Segmented
          label="Contrast"
          value={resolveContrast(preferences, systemHigh)}
          options={[
            { value: "standard", label: "Standard" },
            { value: "high", label: "High" },
          ]}
          onChange={(contrast) => save({ contrast }, `Contrast set to ${contrast === "high" ? "High" : "Standard"}.`)}
        />
      </div>
      <div className={row}>
        <div className={s.words}>
          <span className={s.title}>Preferred note format</span>
          <span className={s.hint}>Which version opens first when you open a note.</span>
        </div>
        <Segmented
          label="Preferred note format"
          value={preferences.defaultNoteFormat === "pdf" ? "pdf" : "html"}
          options={[
            { value: "html", label: "Web page" },
            { value: "pdf", label: "PDF" },
          ]}
          onChange={(defaultNoteFormat) => save({ defaultNoteFormat }, `Notes will open as ${defaultNoteFormat === "pdf" ? "a PDF" : "a web page"}.`)}
        />
      </div>
      <div className={row}>
        <div className={s.words}>
          <span className={s.title}>Reduce motion</span>
          <span className={s.hint}>Turns off animations and transitions.</span>
        </div>
        <Segmented
          label="Reduce motion"
          value={reducedMotion ? "on" : "off"}
          options={[
            { value: "off", label: "Off" },
            { value: "on", label: "On" },
          ]}
          onChange={(value) => save({ reduceMotion: value === "on" ? "reduce" : "full" }, `Reduce motion turned ${value}.`)}
        />
      </div>
    </>
  );
}
