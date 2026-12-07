import type { ReactNode } from "react";
import s from "./EmptyState.module.css";
import { Illus, type IllusName } from "./Illus";

interface EmptyStateProps {
  scene: IllusName;
  title: string;
  /** Max width of the explanation in px (the design uses 520 or 560). */
  textWidth?: number;
  children: ReactNode;
  action?: ReactNode;
}

/** The outlined empty-state box: scene, title, explanation, one action. */
export function EmptyState({ scene, title, textWidth = 560, children, action }: EmptyStateProps) {
  return (
    <div className={s.box}>
      <Illus name={scene} width={220} height={165} />
      <h2 className="heading h26">{title}</h2>
      <p className={s.text} style={{ maxWidth: textWidth }}>
        {children}
      </p>
      {action}
    </div>
  );
}
