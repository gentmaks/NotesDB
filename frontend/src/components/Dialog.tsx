import { useEffect, useId, useRef, type ReactNode } from "react";
import s from "./Dialog.module.css";

interface DialogProps {
  open: boolean;
  title: string;
  /** Called when the person presses Escape, clicks outside, or picks the keep/cancel action. */
  onClose: () => void;
  children: ReactNode;
  /** Buttons, right-aligned; put the safe choice first. */
  actions: ReactNode;
}

/**
 * Figma 5.4: the confirmation dialog over a dimmed page. Built on the native
 * <dialog>, so focus moves in, stays in, and returns to the button that
 * opened it when the dialog closes.
 */
export function Dialog({ open, title, onClose, children, actions }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={s.dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className={s.body}>
          <h2 id={titleId} className="heading h28">
            {title}
          </h2>
          <div className={s.text}>{children}</div>
          <div className={s.actions}>{actions}</div>
        </div>
      )}
    </dialog>
  );
}
