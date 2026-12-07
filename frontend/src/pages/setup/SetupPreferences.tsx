import { Navigate } from "react-router";
import { useCurrentUser } from "../../api/hooks";
import { Button } from "../../components/Button";
import { DisplayPreferenceRows } from "../../components/DisplayPreferenceRows";
import { Illus } from "../../components/Illus";
import { useToast } from "../../components/Toast";
import { SetupFooter, SetupPage } from "./SetupLayout";
import s from "./Setup.module.css";

/** Figma 2.2: the same four choices as Settings. They apply at once, so the whole screen is the preview. */
export function SetupPreferences() {
  const user = useCurrentUser().data;
  const toast = useToast();
  if (!user) return null;
  if (user.setupComplete) return <Navigate to="/settings#display" replace />;

  return (
    <SetupPage
      step="Step 2 of 3"
      title="How do you like to read?"
      intro="These apply across NotesDB. You can change them at any time in Settings."
      art={<Illus name="sticker/glasses" width={64} rotate={8} x={431} y={-12} className={s.art} />}
    >
      <div className={s.rows}>
        <DisplayPreferenceRows
          roomy
          onError={(retry) => toast.error("We couldn't save that change. Check your connection and try again.", { label: "Try again", onAction: retry })}
        />
      </div>

      <div className={s.preview} aria-label="Preview of a sample note with your settings" role="group">
        <span className={s.previewLabel}>Preview · opens as {user.preferences.defaultNoteFormat === "pdf" ? "a PDF" : "a web page"}</span>
        <span className="heading h20">Functional dependencies</span>
        <p className={s.previewText}>A functional dependency X → Y holds when any two rows that agree on X also agree on Y.</p>
        <Illus name="sticker/pencil" width={52} rotate={6} className={s.previewArt} />
      </div>

      <SetupFooter back={<Button to="/setup">Back</Button>}>
        <Button variant="primary" to="/setup/training">
          Continue
        </Button>
      </SetupFooter>
    </SetupPage>
  );
}
