import type { CSSProperties } from "react";
import { useReducedMotion } from "../lib/motion";

const animated = import.meta.glob<string>("../assets/illustrations/animated/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});
const still = import.meta.glob<string>("../assets/illustrations/static/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

function fileFor(name: IllusName): string {
  return name.replace("sticker/", "").replace("scene/", "scene_").replace("mule/reading", "mule").replace("mule/", "mule_").replace(/ /g, "_");
}

/** Names follow the Figma components on the "Illustrations" page (Sticker/…, Scene/…, Mule/…). */
export type IllusName =
  | `sticker/${
      | "backpack" | "badge" | "bell" | "books" | "bulb" | "chat" | "compass" | "eye" | "figure" | "folder"
      | "glasses" | "gradcap" | "headphones" | "highlighter" | "hourglass" | "lock" | "magnifier" | "medal"
      | "mug" | "notebook" | "offline" | "pencil" | "plane" | "sliders" | "snap" | "stickies" | "tags"
      | "texfile" | "trash" | "upload"}`
  | `scene/${
      | "empty courses" | "empty notes" | "failed" | "locked" | "no results" | "not found" | "offline"
      | "processing" | "published" | "signin" | "training" | "upload"}`
  | "mule/reading"
  | "mule/listen"
  | "mule/sad";

/** The file for an illustration: animated, or the still version when motion should be avoided. */
export function illusUrl(name: IllusName, reducedMotion: boolean): string {
  const file = fileFor(name);
  const moving = animated[`../assets/illustrations/animated/${file}.svg`];
  return (reducedMotion ? still[`../assets/illustrations/static/${file}.svg`] : moving) ?? moving ?? "";
}

interface IllusProps {
  name: IllusName;
  /** Rendered width in px. Stickers and the mule are square; scenes are 4:3. */
  width: number;
  height?: number;
  /** Clockwise rotation in degrees. */
  rotate?: number;
  /** When given, the illustration is absolutely positioned at this point of its parent. */
  x?: number;
  y?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * One of the hand-inked NotesDB illustrations. They are decorative, so they are
 * hidden from assistive technology. The animated file is used unless the person
 * asked for reduced motion (system setting or the NotesDB preference).
 */
export function Illus({ name, width, height, rotate, x, y, className, style }: IllusProps) {
  const reduced = useReducedMotion();
  const src = illusUrl(name, reduced);
  const h = height ?? (name.startsWith("scene/") ? Math.round(width * 0.75 * 100) / 100 : width);
  const positioned = x !== undefined && y !== undefined;
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={width}
      height={h}
      draggable={false}
      className={className}
      style={{
        width,
        height: h,
        ...(positioned ? { position: "absolute", left: x, top: y, pointerEvents: "none" } : null),
        ...(rotate ? { transform: `rotate(${rotate}deg)` } : null),
        ...style,
      }}
    />
  );
}
