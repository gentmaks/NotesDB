import type { ReactNode } from "react";
import { Link } from "react-router";
import s from "./Chip.module.css";

interface ChipProps {
  children: ReactNode;
  selected?: boolean;
  onClick?: () => void;
  /** Render as a link to this path. */
  to?: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
  title?: string;
  "aria-describedby"?: string;
}

/** Figma: Chip. A pill used for topics, tags, filters and small actions. */
export function Chip({ children, selected = false, onClick, to, disabled = false, className, ...aria }: ChipProps) {
  const cls = [s.chip, selected ? s.selected : "", className ?? ""].filter(Boolean).join(" ");
  if (to) {
    return (
      <Link to={to} className={`${cls} ${s.action}`} {...aria}>
        {children}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" className={`${cls} ${s.action}`} onClick={onClick} disabled={disabled} aria-pressed={selected || undefined} {...aria}>
        {children}
      </button>
    );
  }
  return (
    <span className={cls} {...aria}>
      {children}
    </span>
  );
}
