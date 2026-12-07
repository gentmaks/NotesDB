/**
 * Builds stand-in files for sample notes so the PDF tab and the Download menu
 * work with no backend: a small real PDF, a standalone web page and the .tex.
 */
import type { NoteBlock } from "../types";

/** Characters the PDF's built-in Helvetica cannot draw, mapped to plain text. */
function ascii(text: string): string {
  return text
    .replace(/→/g, "->")
    .replace(/⁺/g, "+")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—·]/g, "-")
    .replace(/[^\x20-\x7e]/g, "?");
}

function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if (line && line.length + word.length + 1 > width) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const pdfText = (text: string) => ascii(text).replace(/[\\()]/g, (c) => `\\${c}`);

/** A minimal, valid, text-only PDF (US Letter, Helvetica). */
export function buildSamplePdf(title: string, byline: string, blocks: NoteBlock[]): Blob {
  type Line = { text: string; font: "F1" | "F2"; size: number; gap: number };
  const lines: Line[] = [
    { text: title, font: "F2", size: 20, gap: 26 },
    { text: byline, font: "F1", size: 10, gap: 30 },
  ];
  for (const block of blocks) {
    if (block.type === "heading") lines.push({ text: block.text, font: "F2", size: 14, gap: 24 });
    else if (block.type === "paragraph") {
      wrap(ascii(block.text), 86).forEach((text) => lines.push({ text, font: "F1", size: 11, gap: 16 }));
      lines.push({ text: "", font: "F1", size: 11, gap: 8 });
    } else if (block.type === "equation") {
      wrap(ascii(block.spoken), 80).forEach((text) => lines.push({ text: `    ${text}`, font: "F1", size: 11, gap: 16 }));
      lines.push({ text: "", font: "F1", size: 11, gap: 8 });
    } else {
      lines.push({ text: `[${block.label}] ${ascii(block.caption)}`.slice(0, 100), font: "F1", size: 10, gap: 22 });
    }
  }

  // Lay lines out on pages, top to bottom.
  const pages: string[] = [];
  let y = 0;
  let stream = "";
  const flush = () => {
    if (stream) pages.push(`BT\n${stream}ET`);
    stream = "";
  };
  for (const line of lines) {
    if (!stream || y - line.gap < 72) {
      flush();
      y = 720;
      stream += `/${line.font} ${line.size} Tf\n1 0 0 1 72 ${y} Tm\n(${pdfText(line.text)}) Tj\n`;
    } else {
      stream += `/${line.font} ${line.size} Tf\n1 0 0 1 72 ${y} Tm\n(${pdfText(line.text)}) Tj\n`;
    }
    y -= line.gap;
  }
  flush();

  const objects: string[] = [];
  const pageIds = pages.map((_, i) => 5 + i * 2);
  objects[1] = "<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>";
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>";
  pages.forEach((content, i) => {
    const id = 5 + i * 2;
    objects[id] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${id + 1} 0 R >>`;
    objects[id + 1] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });

  // The viewer shows this title instead of the file's address.
  const infoId = objects.length;
  objects[infoId] = `<< /Title (${pdfText(title)}) >>`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Blob([pdf], { type: "application/pdf" });
}

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The note as one accessible, standalone web page. */
export function buildSampleHtml(title: string, byline: string, blocks: NoteBlock[]): Blob {
  const body = blocks
    .map((block) => {
      if (block.type === "heading") return `<h2>${esc(block.text)}</h2>`;
      if (block.type === "paragraph") return `<p>${esc(block.text)}</p>`;
      if (block.type === "equation") return `<p role="math" aria-label="${esc(block.spoken)}">${block.mathml}</p>`;
      return `<figure><div role="img" aria-label="${esc(block.altText)}">${esc(block.label)}</div><figcaption>${esc(block.caption)}</figcaption></figure>`;
    })
    .join("\n");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<style>body{max-width:720px;margin:48px auto;padding:0 24px;font:16px/1.6 system-ui,sans-serif;color:#0f1b3d}h1,h2{color:#012169}</style>
</head>
<body>
<h1>${esc(title)}</h1>
<p>${esc(byline)}</p>
${body}
</body>
</html>
`;
  return new Blob([html], { type: "text/html" });
}

/** "Normalization: 1NF to BCNF" -> "normalization-1nf-to-bcnf" */
export function slug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "note"
  );
}

/** A short .tex file for sample notes that have no hand-written source. */
export function buildSampleTex(title: string, lectureDate: string): string {
  return String.raw`\documentclass{article}
\title{${title}}
\date{${lectureDate}}

\begin{document}
\maketitle

\section{Overview}
Lecture notes on ${title.toLowerCase()}.

\section{Worked example}
The example solved in lecture.

\end{document}
`;
}
