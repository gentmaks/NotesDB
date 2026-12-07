import s from "./Stepper.module.css";
import { Tick } from "./Tick";

/** The numbered steps above the upload and review screens. `current` counts from 0. */
export function Stepper({ steps, current, label }: { steps: string[]; current: number; label: string }) {
  return (
    <ol className={s.stepper} aria-label={label}>
      {steps.map((step, index) => {
        const state = index < current ? "done" : index === current ? "current" : "next";
        return (
          <li key={step} className={s.step} aria-current={state === "current" ? "step" : undefined}>
            <span className={`${s.dot} ${state === "next" ? "" : s.dotOn}`} aria-hidden="true">
              {state === "done" ? <Tick /> : index + 1}
            </span>
            <span className={state === "current" ? s.labelOn : s.label}>
              {step}
              {state === "done" && <span className="visually-hidden"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
