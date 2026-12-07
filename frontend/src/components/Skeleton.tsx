import type { CSSProperties } from "react";
import s from "./Skeleton.module.css";

/** One pale placeholder block (Figma 11.5). Give a width, or leave it out to fill the row. */
export function Skeleton({ width, height, style }: { width?: number; height: number; style?: CSSProperties }) {
  return <span className={s.block} style={{ width: width ?? "100%", maxWidth: "100%", height, ...style }} />;
}
