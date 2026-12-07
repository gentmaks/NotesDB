import { useEffect } from "react";
import { useLocation } from "react-router";
import { useCompleteSetup, useCurrentUser } from "../../api/hooks";
import { Button } from "../../components/Button";
import { Illus } from "../../components/Illus";
import { trainingComplete } from "../../lib/training";
import { SetupPage } from "./SetupLayout";
import s from "./Setup.module.css";

/**
 * Figma 2.5: shown once, when setup ends. With the training done it reads
 * "You're ready to upload"; if the training was left for later it reads
 * "You're ready to browse" and offers to finish it.
 */
export function SetupComplete() {
  const user = useCurrentUser().data;
  const completeSetup = useCompleteSetup();
  const returnTo = (useLocation().state as { returnTo?: string } | null)?.returnTo;
  const needsSaving = user ? !user.setupComplete : false;

  // Arriving here is what ends first-time setup.
  useEffect(() => {
    if (needsSaving) completeSetup.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsSaving]);

  if (!user) return null;
  const trained = trainingComplete(user.training);

  return (
    <SetupPage
      waves
      step="Setup complete"
      title={trained ? "You're ready to upload" : "You're ready to browse"}
      intro={
        trained
          ? "Training is complete and your preferences are saved. Your courses are waiting."
          : "Your preferences are saved and your courses are waiting. Finish the accessibility training whenever you want to upload."
      }
      art={<Illus name="scene/training" width={270} height={202.5} className={s.art} style={{ position: "absolute", left: "calc(100% - 15px)", top: -19.25 }} />}
    >
      <div className={s.buttonRow}>
        <Button variant="primary" to="/">
          Go to your courses
        </Button>
        {trained ? <Button to={returnTo ?? "/upload"}>Upload your first note</Button> : <Button to="/setup/training">Finish training</Button>}
      </div>
    </SetupPage>
  );
}
