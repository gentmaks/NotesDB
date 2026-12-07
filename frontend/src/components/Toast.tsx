import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import s from "./Toast.module.css";

export interface ToastOptions {
  message: string;
  /** "success" is the navy confirmation; "error" is the outlined message that says what to do next. */
  kind?: "success" | "error";
  /** One follow-up, e.g. Undo or Try again. */
  action?: { label: string; onAction: () => void };
}

interface ToastApi {
  show: (toast: ToastOptions) => void;
  /** Shorthand for an error message. */
  error: (message: string, action?: ToastOptions["action"]) => void;
  dismiss: () => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/** How long a message stays. Messages with an action stay longer, and waiting pauses while the pointer or focus is on them. */
const SHOW_MS = 5000;
const SHOW_WITH_ACTION_MS = 9000;

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside <ToastProvider>.");
  return api;
}

/** How one message looks (Figma 11.6, "Success message" and "Error message"). */
export function ToastMessage({ toast, onAction, onPause }: { toast: ToastOptions; onAction?: () => void; onPause?: (paused: boolean) => void }) {
  return (
    <div
      className={`${s.toast} ${toast.kind === "error" ? s.error : s.success}`}
      onMouseEnter={() => onPause?.(true)}
      onMouseLeave={() => onPause?.(false)}
      onFocus={() => onPause?.(true)}
      onBlur={() => onPause?.(false)}
    >
      <span className={s.message}>{toast.message}</span>
      {toast.action && (
        <button type="button" className={s.action} onClick={onAction}>
          {toast.action.label}
        </button>
      )}
    </div>
  );
}

/**
 * Shows one message at a time at the bottom of the screen and announces it
 * to screen readers.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastOptions & { key: number }) | null>(null);
  const [paused, setPaused] = useState(false);
  const nextKey = useRef(0);

  const dismiss = useCallback(() => setToast(null), []);
  const show = useCallback((options: ToastOptions) => {
    nextKey.current += 1;
    setPaused(false);
    setToast({ ...options, key: nextKey.current });
  }, []);
  const api = useMemo<ToastApi>(() => ({ show, dismiss, error: (message, action) => show({ message, action, kind: "error" }) }), [show, dismiss]);

  useEffect(() => {
    if (!toast || paused) return;
    const timer = setTimeout(dismiss, toast.action ? SHOW_WITH_ACTION_MS : SHOW_MS);
    return () => clearTimeout(timer);
  }, [toast, paused, dismiss]);

  const isError = toast?.kind === "error";
  const body = toast && (
    <ToastMessage
      key={toast.key}
      toast={toast}
      onPause={setPaused}
      onAction={() => {
        const { onAction } = toast.action!;
        dismiss();
        onAction();
      }}
    />
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* Both live regions stay in the page so that a message put into them is announced. */}
      <div className={s.viewport}>
        <div role="status" aria-live="polite">
          {!isError && body}
        </div>
        <div role="alert">{isError && body}</div>
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Shows a message handed over by the previous page, e.g.
 * navigate("/my-notes", { state: { toast: "Note deleted." } }). Rendered once
 * inside the router. The message is removed from the history entry so Back
 * and Reload do not repeat it.
 */
export function RouteToast() {
  const location = useLocation();
  const navigate = useNavigate();
  const { show } = useToast();
  const state = location.state as { toast?: unknown } | null;
  const message = typeof state?.toast === "string" ? state.toast : null;

  useEffect(() => {
    if (!message) return;
    show({ message });
    const { toast: _shown, ...rest } = state as Record<string, unknown>;
    navigate(location.pathname + location.search + location.hash, { replace: true, state: Object.keys(rest).length ? rest : null });
    // Only a new message should run this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message, location.key]);

  return null;
}
