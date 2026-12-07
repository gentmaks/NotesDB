import s from "./DetailRows.module.css";

interface DetailRowsProps {
  rows: ReadonlyArray<{ label: string; value: string }>;
  /** Taller rows, as drawn in first-time setup (2.1). Settings (10.1) uses the default. */
  roomy?: boolean;
}

/** Read-only label and value rows (name, Colby email, role) with a hairline under each. */
export function DetailRows({ rows, roomy = false }: DetailRowsProps) {
  return (
    <dl className={`${s.list} ${roomy ? s.roomyList : ""}`}>
      {rows.map((row) => (
        <div key={row.label} className={`${s.row} ${roomy ? s.roomy : ""}`}>
          <dt className={s.label}>{row.label}</dt>
          <dd className={s.value}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
