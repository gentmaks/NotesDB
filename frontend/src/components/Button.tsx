import type { ButtonHTMLAttributes, MouseEventHandler, ReactNode, Ref } from "react";
import { Link } from "react-router";
import s from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary";

interface ButtonProps {
  /** "primary" is the soft-navy main action; "secondary" is the clear outlined button. */
  variant?: ButtonVariant;
  /** Render as a router link to this path instead of a <button>. */
  to?: string;
  /** Router location state passed along with `to`. */
  state?: unknown;
  /** Render as a plain external link. */
  href?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: MouseEventHandler<HTMLElement>;
  className?: string;
  children: ReactNode;
  /** Only used when rendered as a <button> (for example as a menu trigger). */
  ref?: Ref<HTMLButtonElement>;
  id?: string;
  onKeyDown?: ButtonHTMLAttributes<HTMLButtonElement>["onKeyDown"];
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-haspopup"?: ButtonHTMLAttributes<HTMLButtonElement>["aria-haspopup"];
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
}

/** Figma: Btn/Primary and Btn/Secondary. */
export function Button({
  variant = "secondary",
  to,
  state,
  href,
  type = "button",
  disabled = false,
  onClick,
  className,
  children,
  ref,
  id,
  onKeyDown,
  ...aria
}: ButtonProps) {
  const cls = [s.btn, s[variant], disabled ? s.disabled : "", className ?? ""].filter(Boolean).join(" ");
  if (to && !disabled) {
    return (
      <Link to={to} state={state} className={cls} onClick={onClick} {...aria}>
        {children}
      </Link>
    );
  }
  if (href && !disabled) {
    return (
      <a href={href} className={cls} onClick={onClick} {...aria}>
        {children}
      </a>
    );
  }
  return (
    <button ref={ref} id={id} type={type} className={cls} disabled={disabled} onClick={onClick} onKeyDown={onKeyDown} {...aria}>
      {children}
    </button>
  );
}
