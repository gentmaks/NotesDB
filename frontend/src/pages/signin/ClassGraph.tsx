import { useReducedMotion } from "../../lib/motion";
import { illusUrl, type IllusName } from "../../components/Illus";
import s from "./SignIn.module.css";

/**
 * The picture on the sign-in page (Figma "Class graph"): one clean note in
 * the middle, linked to six classmates drawn with our stickers, with small
 * gold pulses travelling out along the links. With reduced motion it is the
 * still drawing from Figma.
 *
 * Coordinates are in the drawing's own 690 by 520 space, so it scales with
 * its container (740px wide in Figma).
 */
const HUB = { x: 300, y: 235, r: 78 };

const NODES: ReadonlyArray<{ icon: IllusName; x: number; y: number; size: number }> = [
  { icon: "sticker/notebook", x: 70, y: 80, size: 74 },
  { icon: "sticker/snap", x: 528, y: 66, size: 70 },
  { icon: "sticker/glasses", x: 585, y: 287, size: 62 },
  { icon: "sticker/backpack", x: 452, y: 452, size: 70 },
  { icon: "sticker/pencil", x: 139, y: 441, size: 62 },
  { icon: "sticker/headphones", x: 15, y: 266, size: 64 },
];

/** Dotted links between neighbouring classmates. */
const NEIGHBOURS: ReadonlyArray<[number, number]> = [
  [0, 5],
  [1, 2],
  [3, 4],
];

/** The control point of a gently bowed curve from a to b; `bow` is the bulge as a share of the distance. */
function control(a: { x: number; y: number }, b: { x: number; y: number }, bow: number) {
  return { x: Math.round((a.x + b.x) / 2 + (b.y - a.y) * bow), y: Math.round((a.y + b.y) / 2 - (b.x - a.x) * bow) };
}

function curve(a: { x: number; y: number }, b: { x: number; y: number }, bow: number) {
  const c = control(a, b, bow);
  return { d: `M${a.x} ${a.y}Q${c.x} ${c.y} ${b.x} ${b.y}`, c };
}

/** A point part-way along a curve, for the still pulses. */
function pointOn(a: { x: number; y: number }, c: { x: number; y: number }, b: { x: number; y: number }, t: number) {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

export function ClassGraph() {
  const reduced = useReducedMotion();
  const edges = NODES.map((node, i) => curve(node, HUB, i % 2 ? 0.16 : -0.16));

  return (
    <svg className={s.graph} viewBox="-45 0 690 520" role="img" aria-label="One note shared with a class">
      {NEIGHBOURS.map(([a, b]) => (
        <path key={`${a}-${b}`} d={curve(NODES[a]!, NODES[b]!, 0.12).d} fill="none" stroke="#c9d6f5" strokeWidth="1.4" strokeDasharray="3 6" strokeLinecap="round" />
      ))}
      {edges.map((edge, i) => (
        <path key={i} id={`class-graph-edge-${i}`} d={edge.d} fill="none" stroke="#6f93ee" strokeWidth="1.6" strokeLinecap="round" />
      ))}

      {reduced
        ? [0, 2, 4].map((i) => {
            const at = pointOn(NODES[i]!, edges[i]!.c, HUB, 0.45);
            return <circle key={i} cx={at.x} cy={at.y} r="4.5" fill="#eeb808" />;
          })
        : edges.map((_, i) => (
            <circle key={i} r="4.5" fill="#eeb808">
              <animateMotion dur="2.6s" begin={`-${(i * 0.45).toFixed(2)}s`} repeatCount="indefinite" keyPoints="1;0" keyTimes="0;1" calcMode="linear">
                <mpath href={`#class-graph-edge-${i}`} />
              </animateMotion>
            </circle>
          ))}

      {reduced ? (
        <circle cx={HUB.x} cy={HUB.y} r="96" fill="none" stroke="#eeb808" strokeOpacity="0.25" strokeWidth="1.4" />
      ) : (
        <circle className={s.ring} cx={HUB.x} cy={HUB.y} r={HUB.r} fill="none" stroke="#eeb808" strokeWidth="2" />
      )}
      <circle cx={HUB.x} cy={HUB.y} r={HUB.r} fill="#fff" stroke="#eeb808" strokeWidth="2.5" />
      <image href={illusUrl("sticker/texfile", reduced)} x={HUB.x - 56} y={HUB.y - 56} width="112" height="112" />

      {NODES.map((node) => (
        <g key={node.icon}>
          <circle cx={node.x} cy={node.y} r={node.size / 2 + 12} fill="#fff" stroke="#d6e0f5" strokeWidth="1.5" />
          <image href={illusUrl(node.icon, reduced)} x={node.x - node.size / 2} y={node.y - node.size / 2} width={node.size} height={node.size} />
        </g>
      ))}
    </svg>
  );
}
