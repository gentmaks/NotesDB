/** Date and label formatting shared across pages. Dates are ISO strings from the API. */

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function parts(iso: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]) - 1, d: Number(match[3]) };
}

/** "Nov 18" */
export function dateShort(iso: string | null): string {
  const p = iso ? parts(iso) : null;
  return p ? `${MONTHS_SHORT[p.m]} ${p.d}` : "";
}

/** "Nov 18, 2026" */
export function dateMedium(iso: string | null): string {
  const p = iso ? parts(iso) : null;
  return p ? `${MONTHS_SHORT[p.m]} ${p.d}, ${p.y}` : "";
}

/** "November 18, 2026" */
export function dateLong(iso: string | null): string {
  const p = iso ? parts(iso) : null;
  return p ? `${MONTHS_LONG[p.m]} ${p.d}, ${p.y}` : "";
}

/** Words shown for users.role. */
export const ROLE_WORD = { student: "Student", professor: "Professor", admin: "Administrator" } as const;

/** "PO" for "Papa Owusu". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

/** "1 note" / "24 notes" */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

const FORMAT_LABEL = { html: "HTML", pdf: "PDF", tex: "LaTeX" } as const;

/** "HTML · PDF" */
export function formatList(formats: ReadonlyArray<keyof typeof FORMAT_LABEL>): string {
  return formats.map((format) => FORMAT_LABEL[format]).join(" · ");
}

/** Joins the parts that exist with the middle dot used throughout the design. */
export function dotJoin(values: Array<string | null | undefined | false>): string {
  return values.filter((value): value is string => Boolean(value)).join(" · ");
}

/** "today", "yesterday" or "Nov 19" for an upload time, in the person's own time zone. */
export function uploadedLabel(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return dateShort(iso);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return `${MONTHS_SHORT[date.getMonth()]} ${date.getDate()}`;
}
