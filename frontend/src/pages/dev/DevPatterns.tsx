import { TextField } from "../../components/Field";
import { SessionCard } from "../../components/SessionTimeout";
import timeout from "../../components/SessionTimeout.module.css";
import { ToastMessage } from "../../components/Toast";
import s from "./Dev.module.css";

/**
 * Sample-data mode only: the Figma sheet 11.6, "Feedback patterns used
 * across the app", built from the real components so they can be checked
 * side by side with the design.
 */
export function DevPatterns() {
  return (
    <main className={s.sheet}>
      <h1 className="heading h28">Feedback patterns used across the app</h1>

      <div className={s.pattern}>
        <span className={s.patternName}>Success message</span>
        <ToastMessage toast={{ message: 'Visibility changed to "Only me".', action: { label: "Undo", onAction: () => {} } }} />
      </div>

      <div className={s.pattern}>
        <span className={s.patternName}>Error message</span>
        <ToastMessage
          toast={{ kind: "error", message: "We couldn't save that change. Check your connection and try again.", action: { label: "Try again", onAction: () => {} } }}
        />
      </div>

      <div className={s.pattern}>
        <span className={s.patternName}>Field error</span>
        <TextField label="Title" className={s.field} defaultValue="" error="Enter a title so classmates can find this note." />
      </div>

      <div className={s.pattern}>
        <span className={s.patternName}>Session about to end</span>
        <div className={timeout.inline}>
          <SessionCard minutes={2} onStay={() => {}} onSignOut={() => {}} />
        </div>
      </div>
    </main>
  );
}
