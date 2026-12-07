/**
 * The accessibility training everyone completes once before uploading
 * (screens 2.3 and 2.4). The words live here, in the frontend; the server
 * only remembers which module ids a person has finished.
 */

export interface TrainingExample {
  /** What the example is about, e.g. "Figure: an ER diagram". */
  label: string;
  /** Two versions to compare, weaker first. */
  rows: ReadonlyArray<{ tag: string; text: string }>;
}

export interface TrainingCheck {
  question: string;
  options: readonly string[];
  /** Index of the best answer in `options`. */
  correct: number;
  /** Shown after answering, whichever option was picked. */
  explanation: string;
}

export interface TrainingModule {
  id: string;
  title: string;
  minutes: number;
  /** "Reading" or "Reading and one exercise". */
  format: string;
  /** The sentence under the title. */
  summary: string;
  /** One or two short paragraphs. */
  paragraphs: readonly string[];
  example: TrainingExample;
  /** The exercise. Reading-only modules have none. */
  check: TrainingCheck | null;
}

export const TRAINING_MODULES: readonly TrainingModule[] = [
  {
    id: "why-accessible-notes",
    title: "Why accessible notes matter",
    minutes: 3,
    format: "Reading",
    summary:
      "NotesDB turns every upload into a web page and a PDF that work with screen readers, zoom and a keyboard. Here is why that matters to your classmates.",
    paragraphs: [
      "Some classmates listen to notes with a screen reader. Some enlarge text to twice its size, and some cannot use a mouse. A photo of handwriting works for none of them: it cannot be read aloud, searched or resized.",
      "An accessible note is real text with real headings, maths a screen reader can speak, and a description for every figure. It is also easier for everyone else to search and skim.",
    ],
    example: {
      label: "The same line, two ways",
      rows: [
        { tag: "As a photo", text: "A screen reader says “image” and moves on." },
        { tag: "As an accessible note", text: "It reads “x equals negative b, plus or minus the square root of b squared minus four a c, all over two a”." },
      ],
    },
    check: null,
  },
  {
    id: "alt-text",
    title: "Writing useful alt text for figures",
    minutes: 4,
    format: "Reading and one exercise",
    summary: "Alt text is what a screen reader says in place of a figure. A good description lets someone follow the note without seeing it.",
    paragraphs: [
      "Say what kind of figure it is, then the one thing a reader should take from it. Leave out “image of” and anything the text around the figure already says.",
    ],
    example: {
      label: "Figure: an ER diagram from the lecture",
      rows: [
        { tag: "Too thin", text: "Diagram of tables." },
        { tag: "Useful", text: "ER diagram with two entities, Student and Course, joined by a many-to-many Enrolls relationship that carries a grade." },
      ],
    },
    check: {
      question: "Which description is most useful for a graph of y = x²?",
      options: ["A graph", "Parabola opening upward with its lowest point at the origin", "Figure 2"],
      correct: 1,
      explanation: "It names the shape and the one feature that matters. “A graph” and “Figure 2” tell a listener nothing about what is drawn.",
    },
  },
  {
    id: "checking-a-transcription",
    title: "Checking a transcription before you publish",
    minutes: 3,
    format: "Reading and one exercise",
    summary: "Handwriting recognition is good, not perfect. A short check before you publish keeps a wrong symbol from reaching the whole class.",
    paragraphs: [
      "Start with the lines NotesDB flags as unsure. Then skim subscripts, superscripts, signs and look-alike symbols. Compare each one with your photo, not with what you meant to write.",
    ],
    example: {
      label: "A flagged line",
      rows: [
        { tag: "Transcribed", text: "X → Y is trivial when Y ⊂ X." },
        { tag: "Your photo", text: "The symbol is ⊆. Open Edit LaTeX and change \\subset to \\subseteq." },
      ],
    },
    check: {
      question: "NotesDB flags a line as unsure. What should you do first?",
      options: ["Publish, and fix it if someone notices", "Compare the line with your photo and correct it if needed", "Delete the line"],
      correct: 1,
      explanation: "Your photo is the source of truth. A quick comparison catches the mistake before your classmates study from it.",
    },
  },
];

export const TRAINING_MODULE_IDS: readonly string[] = TRAINING_MODULES.map((module) => module.id);

export function trainingMeta(module: TrainingModule): string {
  return `${module.minutes} min · ${module.format}`;
}
