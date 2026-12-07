/**
 * The small "▾" drawn after menu triggers. An SVG (sized in em so it follows
 * the text) so it looks the same on every system. `wide` leaves the larger
 * gap used inside form boxes ("CS 330 · Database Design  ▾").
 */
export function Caret({ wide = false }: { wide?: boolean }) {
  return (
    <svg
      viewBox="0 0 4 4"
      aria-hidden="true"
      style={{ display: "inline-block", position: "relative", top: "0.04em", width: "0.31em", height: "0.31em", marginLeft: wide ? "0.58em" : "0.31em", verticalAlign: "middle", flexShrink: 0 }}
    >
      <path d="M0 0.2h4L2 4z" fill="currentColor" />
    </svg>
  );
}
