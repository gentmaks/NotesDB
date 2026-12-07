import s from "./Waves.module.css";

/**
 * Figma: Deco/Waves/Left and Deco/Waves/Right. Three long thin lines (gold,
 * sky, pale azure) behind near-empty message pages. Drawn for a 1440 by 900
 * frame and stretched to the page, like the Figma instance.
 */
interface WavesProps {
  side?: "left" | "right";
  /**
   * Height in px of whatever sits above the section the waves are placed in
   * (75 for the top bar). The drawing then starts at the top of the screen,
   * as in Figma, and the part above the section is clipped by it.
   */
  offsetTop?: number;
  className?: string;
}

export function Waves({ side = "left", offsetTop = 0, className }: WavesProps) {
  return (
    <svg
      className={`${s.waves} ${side === "right" ? s.right : ""} ${className ?? ""}`}
      style={offsetTop ? { top: -offsetTop, height: `calc(100% + ${offsetTop}px)` } : undefined}
      viewBox="0 0 1440 900"
      preserveAspectRatio="none"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M-60 210C200 330 180 700 500 730C800 758 1040 560 1500 600" stroke="#eeb808" />
      <path d="M-60 330C140 420 250 760 560 790C860 820 1080 640 1500 690" stroke="#6d97f2" />
      <path d="M-60 470C120 520 300 850 640 840C960 830 1150 700 1500 780" stroke="#0646c3" strokeOpacity="0.35" />
    </svg>
  );
}
