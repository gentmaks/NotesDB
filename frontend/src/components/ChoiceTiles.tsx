import { useId, type ReactNode } from "react";
import s from "./ChoiceTiles.module.css";

export interface Choice<T extends string> {
  value: T;
  title: string;
  description?: ReactNode;
}

interface ChoiceTilesProps<T extends string> {
  /** Visible question above the tiles; when omitted, `ariaLabel` names the group. */
  legend?: string;
  ariaLabel?: string;
  value: T;
  options: ReadonlyArray<Choice<T>>;
  onChange: (value: T) => void;
  /** "row" places the tiles side by side (upload type); "column" stacks them (visibility). */
  direction?: "row" | "column";
  /** "label" is the small field label; "section" is the larger section title used on the publish step. */
  legendStyle?: "label" | "section";
}

/** One-of-many choice drawn as outlined tiles with a radio mark, title and explanation. */
export function ChoiceTiles<T extends string>({ legend, ariaLabel, value, options, onChange, direction = "column", legendStyle = "label" }: ChoiceTilesProps<T>) {
  const name = useId();
  return (
    <fieldset className={s.group} aria-label={legend ? undefined : ariaLabel}>
      {legend && <legend className={legendStyle === "section" ? s.legendSection : s.legend}>{legend}</legend>}
      <div className={direction === "row" ? s.row : s.column}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label key={option.value} className={`${s.tile} ${checked ? s.on : ""}`}>
              <input type="radio" className={s.input} name={name} value={option.value} checked={checked} onChange={() => onChange(option.value)} />
              <span className={s.mark} aria-hidden="true" />
              <span className={s.text}>
                <span className={s.title}>{option.title}</span>
                {option.description && <span className={s.description}>{option.description}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
