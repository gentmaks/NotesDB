import { useId, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { useCompleteTrainingModule, useCurrentUser } from "../../api/hooks";
import { Button } from "../../components/Button";
import { Illus } from "../../components/Illus";
import { useToast } from "../../components/Toast";
import { TRAINING_MODULES, type TrainingModule } from "../../content/trainingModules";
import { NotFound } from "../system/ErrorPages";
import { SetupFooter, SetupPage } from "./SetupLayout";
import s from "./Setup.module.css";

/** Figma 2.4: one training module on one screen. The quick check answers at once and never blocks. */
export function SetupModule() {
  const { moduleId } = useParams();
  const index = TRAINING_MODULES.findIndex((module) => module.id === moduleId);
  const module = TRAINING_MODULES[index];
  if (!module) return <NotFound frame="standalone" />;
  // The key gives each module its own answer state when moving on to the next one.
  return <ModulePage key={module.id} module={module} index={index} />;
}

function ModulePage({ module, index }: { module: TrainingModule; index: number }) {
  const user = useCurrentUser().data;
  const complete = useCompleteTrainingModule();
  const navigate = useNavigate();
  const toast = useToast();
  const returnTo = (useLocation().state as { returnTo?: string } | null)?.returnTo;
  const state = returnTo ? { returnTo } : undefined;
  const group = useId();

  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [needsAnswer, setNeedsAnswer] = useState(false);
  if (!user) return null;

  const finishedIds = user.training.completedModuleIds;
  const next = TRAINING_MODULES.find((candidate, i) => i > index && !finishedIds.includes(candidate.id));
  const list = "/setup/training";

  function markComplete(then?: () => void) {
    if (finishedIds.includes(module.id)) return then?.();
    complete.mutate(module.id, {
      onSuccess: () => then?.(),
      onError: () => toast.error("We couldn't save your progress. Check your connection and try again.", { label: "Try again", onAction: () => markComplete(then) }),
    });
  }

  function checkAnswer() {
    if (picked === null) return setNeedsAnswer(true);
    setChecked(true);
    markComplete();
  }

  const goOn = () => navigate(next ? `/setup/training/${next.id}` : list, { state });
  const check = module.check;
  const answered = check === null || checked;

  return (
    <SetupPage step={`Module ${index + 1} of ${TRAINING_MODULES.length}`} title={module.title} intro={module.summary}>
      <div className={s.lesson}>
        {module.paragraphs.map((paragraph) => (
          <p key={paragraph} className={s.lessonText}>
            {paragraph}
          </p>
        ))}
        <div className={s.example}>
          <span className={s.exampleLabel}>{module.example.label}</span>
          {module.example.rows.map((row) => (
            <div key={row.tag} className={s.exampleRow}>
              <span className={s.exampleTag}>{row.tag}</span>
              <span className={s.exampleText}>{row.text}</span>
            </div>
          ))}
        </div>
      </div>

      {check && (
        <div className={s.check} role="radiogroup" aria-labelledby={`${group}-question`}>
          <span className={s.checkLabel}>Quick check</span>
          <p id={`${group}-question`} className={s.checkQuestion}>
            {check.question}
          </p>
          {check.options.map((option, i) => (
            <label key={option} className={s.option}>
              <input
                type="radio"
                className={s.optionInput}
                name={group}
                checked={picked === i}
                onChange={() => {
                  setPicked(i);
                  setChecked(false);
                  setNeedsAnswer(false);
                }}
              />
              <span className={s.radio} aria-hidden="true" />
              {option}
            </label>
          ))}
          <div role="status" className={s.checkStatus}>
            {checked && picked !== null && (
              <p className={s.feedback}>
                {picked === check.correct ? "That's right. " : `Not quite. The most useful answer is “${check.options[check.correct]}”. `}
                {check.explanation}
              </p>
            )}
            {needsAnswer && !checked && <p className={s.feedback}>Choose an answer, then check it.</p>}
          </div>
          <Illus name="sticker/bulb" width={54} rotate={-10} className={`${s.bulb} ${s.art}`} />
        </div>
      )}

      {answered && !next ? (
        <SetupFooter>
          <Button variant="primary" disabled={complete.isPending} onClick={() => markComplete(() => navigate(list, { state }))}>
            Back to modules
          </Button>
        </SetupFooter>
      ) : (
        <SetupFooter back={<Button to={list} state={state}>Back to modules</Button>}>
          {check && !checked ? (
            <Button variant="primary" onClick={checkAnswer}>
              Check answer
            </Button>
          ) : (
            <Button variant="primary" disabled={complete.isPending} onClick={() => markComplete(goOn)}>
              Next module
            </Button>
          )}
        </SetupFooter>
      )}
    </SetupPage>
  );
}
