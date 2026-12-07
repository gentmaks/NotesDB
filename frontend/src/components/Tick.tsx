/**
 * The check mark inside step circles. Drawn as a shape, not typed as "✓",
 * so it looks the same on every device (the body font has no check mark and
 * each system would substitute its own).
 */
export function Tick({ size = 9 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 9 9" fill="none" aria-hidden="true">
      <path d="M1 5.1 3.3 8 8 0.9" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
