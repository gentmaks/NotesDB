import { Link, useLocation, useNavigate } from "react-router";
import { useCompleteSetup, useCurrentUser } from "../../api/hooks";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Illus } from "../../components/Illus";
import { TRAINING_MODULES, trainingMeta } from "../../content/trainingModules";
import { trainingComplete, trainingProgressLabel } from "../../lib/training";
import { SetupFooter, SetupPage } from "./SetupLayout";
import s from "./Setup.module.css";

/**
 * Figma 2.3: the list of training modules. It is the third step of
 * first-time setup, and the place "Continue training" and "Review modules"
 * lead to afterwards.
 */
export function SetupTraining() {
  const user = useCurrentUser().data;
  const completeSetup = useCompleteSetup();
  const navigate = useNavigate();
  const returnTo = (useLocation().state as { returnTo?: string } | null)?.returnTo;
  if (!user) return null;

  const { training } = user;
  const done = trainingComplete(training);
  const share = Math.min(1, training.completedModuleIds.length / Math.max(1, training.totalModules));
  /** Someone reviewing modules they finished earlier has nothing left to complete here. */
  const reviewing = user.setupComplete && done && !returnTo;

  function leave(to: string, state?: unknown) {
    if (user!.setupComplete) navigate(to, { state });
    else completeSetup.mutate(undefined, { onSuccess: () => navigate(to, { state }) });
  }

  return (
    <SetupPage
      step={user.setupComplete ? "Accessibility training" : "Step 3 of 3"}
      title="Accessibility training"
      intro="Everyone who uploads notes completes this once. It takes about 10 minutes. You can browse and read notes without it."
      art={<Illus name="sticker/gradcap" width={66} rotate={-8} x={386} y={-13} className={s.art} />}
    >
      <div className={s.progress}>
        <p className={s.progressText}>{trainingProgressLabel(training)}</p>
        <div className={s.bar} role="progressbar" aria-label="Training progress" aria-valuemin={0} aria-valuemax={training.totalModules} aria-valuenow={training.completedModuleIds.length}>
          <div className={s.barFill} style={{ width: `${share * 100}%` }} />
        </div>
      </div>

      <ol className={s.modules}>
        {TRAINING_MODULES.map((module, index) => {
          const finished = training.completedModuleIds.includes(module.id);
          return (
            <li key={module.id} className={s.module}>
              <span className={`heading h28 ${s.moduleNumber}`} aria-hidden="true">
                {index + 1}
              </span>
              <span className={s.moduleWords}>
                <span className={s.moduleTitle}>{module.title}</span>
                <span className={s.moduleMeta}>{trainingMeta(module)}</span>
              </span>
              <Badge>{finished ? "Done" : "Not started"}</Badge>
              <Link to={`/setup/training/${module.id}`} state={returnTo ? { returnTo } : undefined} className={s.moduleAction} aria-label={`${finished ? "Review" : "Start"} module ${index + 1}: ${module.title}`}>
                {finished ? "Review" : "Start"}
              </Link>
            </li>
          );
        })}
      </ol>

      {reviewing ? (
        <SetupFooter>
          <Button variant="primary" to="/settings#training">
            Back to Settings
          </Button>
        </SetupFooter>
      ) : (
        <SetupFooter
          back={
            <Button disabled={completeSetup.isPending} onClick={() => leave("/")}>
              Finish later
            </Button>
          }
        >
          <Button variant="primary" disabled={!done || completeSetup.isPending} onClick={() => leave("/setup/complete", returnTo ? { returnTo } : undefined)}>
            Complete training
          </Button>
        </SetupFooter>
      )}
    </SetupPage>
  );
}
