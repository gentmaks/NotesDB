/**
 * A very small stand-in for the server's LaTeX compile step, so the review
 * screens behave believably with no backend: it reports unbalanced
 * environments and turns simple LaTeX into the blocks the preview shows.
 * It understands only what the sample notes use. The real preview comes from
 * the backend's compiled, accessible HTML.
 */
import type { CompileError, NoteBlock } from "../types";

const SYMBOLS: Record<string, string> = {
  to: "→", rightarrow: "→", leftarrow: "←", Rightarrow: "⇒", Leftarrow: "⇐", iff: "⟺", implies: "⟹",
  forall: "∀", exists: "∃", in: "∈", notin: "∉", subseteq: "⊆", subset: "⊂", supseteq: "⊇", supset: "⊃",
  cup: "∪", cap: "∩", emptyset: "∅", ne: "≠", neq: "≠", le: "≤", leq: "≤", ge: "≥", geq: "≥", approx: "≈",
  times: "×", cdot: "·", pm: "±", infty: "∞", sum: "∑", prod: "∏", int: "∫", partial: "∂", nabla: "∇",
  land: "∧", lor: "∨", neg: "¬", bowtie: "⋈", sigma: "σ", pi: "π", rho: "ρ", lambda: "λ", alpha: "α",
  beta: "β", gamma: "γ", delta: "δ", theta: "θ", mu: "μ", omega: "ω", Delta: "Δ", Sigma: "Σ", Omega: "Ω",
};
const LETTERS = new Set(["sigma", "pi", "rho", "lambda", "alpha", "beta", "gamma", "delta", "theta", "mu", "omega", "Delta", "Sigma", "Omega", "emptyset", "infty"]);
const SPACES: Record<string, string> = { ";": "0.5em", ",": "0.25em", ":": "0.4em", quad: "1em", qquad: "2em", " ": "0.4em" };
const SUPERSCRIPTS: Record<string, string> = { "+": "⁺", "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", n: "ⁿ", "*": "*" };
const SUBSCRIPTS: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", i: "ᵢ", j: "ⱼ", n: "ₙ" };

const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Display maths as MathML. Unknown commands are shown as written. */
export function texToMathml(tex: string): string {
  const tokens = tex.match(/\\[a-zA-Z]+|\\.|[0-9]+(?:\.[0-9]+)?|[a-zA-Z]|\S/g) ?? [];
  let at = 0;

  function atom(): string {
    const token = tokens[at++];
    if (token === undefined) return "<mrow/>";
    if (token === "{") return `<mrow>${row("}")}</mrow>`;
    if (/^[0-9]/.test(token)) return `<mn>${token}</mn>`;
    if (/^[a-zA-Z]$/.test(token)) return `<mi>${token}</mi>`;
    if (token.startsWith("\\")) {
      const name = token.slice(1);
      const space = SPACES[name];
      if (space) return `<mspace width="${space}"/>`;
      const symbol = SYMBOLS[name];
      if (symbol) return LETTERS.has(name) ? `<mi>${symbol}</mi>` : `<mo>${symbol}</mo>`;
      if (/^[a-zA-Z]+$/.test(name)) return `<mtext>${escapeXml(token)}</mtext>`;
      return `<mo>${escapeXml(name)}</mo>`;
    }
    return `<mo>${escapeXml(token)}</mo>`;
  }

  function row(until?: string): string {
    const parts: string[] = [];
    while (at < tokens.length) {
      const token = tokens[at]!;
      if (token === until) {
        at++;
        break;
      }
      if (token === "_" || token === "^") {
        at++;
        const base = parts.pop() ?? "<mrow/>";
        const script = atom();
        parts.push(token === "_" ? `<msub>${base}${script}</msub>` : `<msup>${base}${script}</msup>`);
        continue;
      }
      parts.push(atom());
    }
    return parts.join("");
  }

  return `<math display="block"><mrow>${row()}</mrow></math>`;
}

/** Maths as plain characters, for running text and for what a screen reader is told. */
function mathToText(tex: string): string {
  return tex
    .replace(/\^\{?([^{}\s])\}?/g, (_, c: string) => SUPERSCRIPTS[c] ?? `^${c}`)
    .replace(/_\{?([^{}\s\\])\}?/g, (_, c: string) => SUBSCRIPTS[c] ?? `_${c}`)
    .replace(/\\([a-zA-Z]+)/g, (whole, name: string) => SYMBOLS[name] ?? (name in SPACES ? " " : whole))
    .replace(/\\[;,: ]/g, " ")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Running text with its inline maths and simple commands turned into characters. */
function toPlainText(tex: string): string {
  return tex
    .replace(/\$([^$]*)\$/g, (_, inner: string) => mathToText(inner))
    .replace(/\\(?:textbf|textit|emph|texttt|underline)\{([^{}]*)\}/g, "$1")
    .replace(/\\([_&%#$])/g, "$1")
    .replace(/~/g, " ")
    .replace(/``|''/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/** Finds environments that are opened but not closed, or closed but never opened. */
export function checkTex(source: string): CompileError[] {
  const errors: CompileError[] = [];
  const open: Array<{ name: string; line: number }> = [];
  source.split("\n").forEach((text, index) => {
    const line = index + 1;
    const code = text.replace(/(^|[^\\])%.*/, "$1");
    for (const match of code.matchAll(/\\(begin|end)\{([^}]*)\}/g)) {
      const name = match[2]!;
      if (match[1] === "begin") {
        open.push({ name, line });
        continue;
      }
      const last = open[open.length - 1];
      if (last?.name === name) {
        open.pop();
      } else if (open.some((entry) => entry.name === name)) {
        // Something opened after `name` was left open.
        while (open.length > 0 && open[open.length - 1]!.name !== name) {
          const entry = open.pop()!;
          errors.push({ line: entry.line, message: "an environment was opened but never closed." });
        }
        open.pop();
      } else {
        errors.push({ line, message: `\\end{${name}} has no matching \\begin{${name}}.` });
      }
    }
  });
  for (const entry of open) errors.push({ line: entry.line, message: "an environment was opened but never closed." });
  return errors.sort((a, b) => a.line - b.line);
}

export interface ParsedBlock {
  block: NoteBlock;
  /** First and last source line of the block, counted from 1. */
  startLine: number;
  endLine: number;
}

interface FigureInfo {
  id: number;
  label: string;
  altText: string;
  imageUrl: string | null;
}

/** Turns the body of a simple LaTeX document into preview blocks, keeping each block's source lines. */
export function texToBlocks(source: string, figures: ReadonlyArray<FigureInfo>): ParsedBlock[] {
  const lines = source.split("\n");
  const blocks: ParsedBlock[] = [];
  const begin = lines.findIndex((line) => line.includes("\\begin{document}"));
  let section = 0;
  let figure = 0;
  let paragraph: { start: number; text: string[] } | null = null;

  const closeParagraph = (endLine: number) => {
    if (!paragraph) return;
    const text = toPlainText(paragraph.text.join(" "));
    if (text) blocks.push({ block: { type: "paragraph", text }, startLine: paragraph.start, endLine });
    paragraph = null;
  };

  /** Lines from `from` up to the one containing `closer` (or the end of the document). */
  const until = (from: number, closer: string) => {
    let end = from;
    while (end < lines.length - 1 && !lines[end]!.includes(closer)) end++;
    return end;
  };

  for (let i = begin + 1; i < lines.length; i++) {
    const line = lines[i]!.trim();
    const number = i + 1;
    if (line === "" || line.startsWith("%")) {
      closeParagraph(i);
      continue;
    }
    if (line.startsWith("\\end{document}")) break;
    if (line.startsWith("\\maketitle")) continue;

    const heading = /^\\(?:sub)*section\*?\{(.*)\}/.exec(line);
    if (heading) {
      closeParagraph(i);
      blocks.push({ block: { type: "heading", text: `${++section}. ${toPlainText(heading[1]!)}` }, startLine: number, endLine: number });
      continue;
    }

    const environment = /^\\begin\{([^}]*)\}/.exec(line);
    if (line.startsWith("\\[") || environment) {
      closeParagraph(i);
      const name = environment?.[1];
      const closer = name ? `\\end{${name}}` : "\\]";
      const end = line.includes(closer) ? i : until(i + 1, closer);
      const inner = lines
        .slice(i, end + 1)
        .join(" ")
        .replace(/\\\[|\\\]|\\(?:begin|end)\{[^}]*\}(?:\[[^\]]*\])?/g, " ");
      if (name === "figure") {
        const info = figures[figure++];
        const caption = toPlainText(/\\caption\{([^{}]*)\}/.exec(inner)?.[1] ?? "");
        const label = info?.label ?? `Figure ${figure}`;
        blocks.push({
          block: { type: "figure", figureId: info?.id ?? -figure, label, caption: caption ? `${label}. ${caption}` : label, altText: info?.altText ?? "", imageUrl: info?.imageUrl ?? null },
          startLine: number,
          endLine: end + 1,
        });
      } else {
        const maths = inner.replace(/\\\\|&/g, " ").trim();
        blocks.push({ block: { type: "equation", mathml: texToMathml(maths), spoken: mathToText(maths) }, startLine: number, endLine: end + 1 });
      }
      i = end;
      continue;
    }

    if (!paragraph) paragraph = { start: number, text: [] };
    paragraph.text.push(line);
  }
  closeParagraph(lines.length);
  return blocks;
}
