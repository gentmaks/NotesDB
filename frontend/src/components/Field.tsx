import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { dateMedium } from "../lib/format";
import { Caret } from "./Caret";
import { Dropdown, MenuItem } from "./Dropdown";
import s from "./Field.module.css";

interface FieldShellProps {
  label: string;
  /** Plain-words help under the field. */
  help?: ReactNode;
  /** Plain-words error under the field; also marks the control invalid. */
  error?: string | null;
  className?: string;
  children: (ids: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode;
}

/** Figma: Input. A label above an outlined box, with optional help or error underneath. */
export function FieldShell({ label, help, error, className, children }: FieldShellProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const hasNote = Boolean(error || help);
  return (
    <div className={`${s.field} ${className ?? ""}`}>
      <label htmlFor={id} className={s.label}>
        {label}
      </label>
      {children({ id, describedBy: hasNote ? noteId : undefined, invalid: Boolean(error) })}
      {error ? (
        <p id={noteId} className={s.error} role="alert">
          {error}
        </p>
      ) : (
        help && (
          <p id={noteId} className={s.help}>
            {help}
          </p>
        )
      )}
    </div>
  );
}

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "id"> & Pick<FieldShellProps, "label" | "help" | "error" | "className">;

export function TextField({ label, help, error, className, ...input }: TextFieldProps) {
  return (
    <FieldShell label={label} help={help} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <input id={id} className={s.box} aria-describedby={describedBy} aria-invalid={invalid || undefined} {...input} />
      )}
    </FieldShell>
  );
}

interface SelectFieldProps<T extends string | number> extends Pick<FieldShellProps, "label" | "help" | "error" | "className"> {
  value: T | null;
  options: ReadonlyArray<{ value: T; label: string }>;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  onChange: (value: T) => void;
  disabled?: boolean;
}

/** A one-of-many choice drawn as an input box: the chosen value, then the small caret, as in Figma. */
export function SelectField<T extends string | number>({ label, help, error, className, value, options, placeholder, onChange, disabled }: SelectFieldProps<T>) {
  const current = options.find((option) => option.value === value);
  return (
    <FieldShell label={label} help={help} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <Dropdown
          label={label}
          className={s.selectWrap}
          minWidth="100%"
          trigger={(props) => (
            <button
              {...props}
              id={id}
              className={`${s.box} ${s.select} ${current ? "" : s.placeholder}`}
              disabled={disabled}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
            >
              <span className={s.selectText}>{current?.label ?? placeholder ?? "Choose"}</span>
              {!disabled && <Caret wide />}
            </button>
          )}
        >
          {options.map((option) => (
            <MenuItem key={option.value} selected={option.value === value} onSelect={() => onChange(option.value)}>
              {option.label}
            </MenuItem>
          ))}
        </Dropdown>
      )}
    </FieldShell>
  );
}

interface DateFieldProps extends Pick<FieldShellProps, "label" | "help" | "error" | "className"> {
  /** ISO date, YYYY-MM-DD, or "". */
  value: string;
  onChange: (value: string) => void;
  max?: string;
  min?: string;
  /** Shown while no date is chosen. */
  placeholder?: string;
}

/**
 * A date input that reads "Nov 18, 2026" at rest, as drawn, and turns into
 * the browser's own date control while it has focus.
 */
export function DateField({ label, help, error, className, value, onChange, max, min, placeholder = "Choose a date" }: DateFieldProps) {
  return (
    <FieldShell label={label} help={help} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <span className={s.dateWrap}>
          <input
            id={id}
            type="date"
            className={`${s.box} ${s.date}`}
            value={value}
            max={max}
            min={min}
            onChange={(event) => onChange(event.target.value)}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
          />
          <span className={`${s.dateText} ${value ? "" : s.placeholder}`} aria-hidden="true">
            {value ? dateMedium(value) : placeholder}
          </span>
        </span>
      )}
    </FieldShell>
  );
}
