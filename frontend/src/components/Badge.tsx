import type { ReactNode } from "react";
import s from "./Badge.module.css";

export type BadgeTone = "default" | "navy" | "gold" | "outline";

/** Figma: Badge. "navy" is used for Failed / Not added, "gold" for needs-attention. */
export function Badge({ children, tone = "default" }: { children: ReactNode; tone?: BadgeTone }) {
  return <span className={`${s.badge} ${s[tone]}`}>{children}</span>;
}
