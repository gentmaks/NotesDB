import { useLocation } from "react-router";
import { Button } from "../../components/Button";
import { MessagePage, sceneArt } from "../../components/MessagePage";
import { plural } from "../../lib/format";

/** About how long one training module takes, for the "about 7 minutes" estimate. */
const MINUTES_PER_MODULE = 3.5;

/** Figma 6.4: any upload button leads here until training is complete. */
export function UploadLocked({ modulesLeft }: { modulesLeft: number }) {
  const minutes = Math.max(1, Math.round(modulesLeft * MINUTES_PER_MODULE));
  // After the last module the person comes back to the upload they started (for example "Upload to this course").
  const location = useLocation();
  const returnTo = `${location.pathname}${location.search}`;
  return (
    <MessagePage
      title="Finish training to upload"
      art={sceneArt("scene/locked")}
      actions={
        <>
          <Button variant="primary" to="/setup/training" state={{ returnTo }}>
            Continue training
          </Button>
          <Button to="/">Back to courses</Button>
        </>
      }
    >
      Everyone who uploads completes a short accessibility training first. You have {plural(modulesLeft, "module")} left, about{" "}
      {plural(minutes, "minute")}. You can keep reading notes in the meantime.
    </MessagePage>
  );
}
