import type { ReactNode } from "react";
import s from "./Segmented.module.css";

interface SegmentedProps<T extends string> {
  /** Accessible name of the group, e.g. "Format". */
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: ReactNode; disabled?: boolean }>;
  onChange: (value: T) => void;
  className?: string;
}

/** The outlined one-of-many switch (format tabs, status filter). */
export function Segmented<T extends string>({ label, value, options, onChange, className }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={`${s.group} ${className ?? ""}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          disabled={option.disabled}
          className={`${s.segment} ${option.value === value ? s.selected : ""}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
