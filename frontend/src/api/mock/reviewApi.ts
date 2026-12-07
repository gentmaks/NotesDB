import type { ReviewApi } from "../client";
import { ApiError } from "../errors";
import type {
  AccessibilityCheck,
  AccessibilityReport,
  CompileError,
  PhotoRegion,
  ProcessingFailure,
  ProcessingStatus,
  ProcessingStep,
  ReviewDraft,
  ReviewFigure,
  ReviewTopic,
} from "../types";
import { call, notePhotos, ownNote, toSummary, topicById } from "./db";
import { buildSampleTex } from "./sampleFiles";
import * as seed from "./seed";
import type { SeedNote } from "./seed";
import { getMockState } from "./state";
import { checkTex, texToBlocks } from "./tex";

/* ---- Processing (7.1, 7.5) ---- */

/** How long each stage appears to take. Real processing takes minutes; the demo takes seconds. */
const STAGE_MS = { transcribePage: 5000, compile: 3500, topics: 2500, accessibility: 2500 };

interface Run {
  startedAt: number;
  pages: number;
}
const runs = new Map<number, Run>();

function pageCount(note: SeedNote): number {
  if (note.id === seed.SAMPLE.reviewNoteId || note.id === seed.SAMPLE.processingNoteId) return 2;
  return Math.max(1, notePhotos.get(note.id)?.length ?? 1);
}

function runFor(note: SeedNote): Run {
  let run = runs.get(note.id);
  if (!run) {
    const pages = pageCount(note);
    // The sample note is first seen part-way through, as drawn: "Page 2 of 2".
    const head = note.id === seed.SAMPLE.processingNoteId ? STAGE_MS.transcribePage * (pages - 1) : 0;
    run = { startedAt: Date.now() - head, pages };
    runs.set(note.id, run);
  }
  return run;
}

function failureOf(note: SeedNote): ProcessingFailure {
  const error = checkTex(stateFor(note).texSource)[0];
  if (error) return { title: "The LaTeX did not compile", detail: `Line ${error.line}: ${error.message}`, line: error.line };
  return {
    title: "Processing stopped before it finished",
    detail: note.failureMessage ?? "Something went wrong on our side while processing this note.",
    line: null,
  };
}

/** Moves a processing note along its timeline, and on to "needs review" (or "failed") at the end. */
function advance(note: SeedNote): { stage: number; page: number } {
  const transcribes = note.sourceType === "image_pipeline";
  if (note.status !== "processing" && note.status !== "queued") return { stage: note.status === "failed" ? -1 : 99, page: 0 };
  const run = runFor(note);
  const elapsed = Date.now() - run.startedAt;
  const transcription = transcribes ? STAGE_MS.transcribePage * run.pages : 0;
  const marks = [transcription, transcription + STAGE_MS.compile, transcription + STAGE_MS.compile + STAGE_MS.topics];
  const total = marks[2]! + STAGE_MS.accessibility;
  if (elapsed >= marks[1]! && checkTex(stateFor(note).texSource).length > 0) {
    note.status = "failed";
    runs.delete(note.id);
    return { stage: -1, page: 0 };
  }
  if (elapsed >= total) {
    note.status = "needs_review";
    runs.delete(note.id);
    return { stage: 99, page: 0 };
  }
  // Stage 1 = transcription, 2 = compile, 3 = topics, 4 = accessibility.
  const stage = elapsed < marks[0]! ? 1 : elapsed < marks[1]! ? 2 : elapsed < marks[2]! ? 3 : 4;
  return { stage, page: Math.min(run.pages, Math.floor(elapsed / STAGE_MS.transcribePage) + 1) };
}

function processingStatus(note: SeedNote): ProcessingStatus {
  const { stage, page } = advance(note);
  const transcribes = note.sourceType === "image_pipeline";
  const pages = pageCount(note);
  const stateOf = (index: number): ProcessingStep["state"] => (stage === -1 ? "waiting" : stage > index ? "done" : stage === index ? "active" : "waiting");
  const steps: ProcessingStep[] = [
    { id: "received", label: "Files received", detail: transcribes ? `${pages} ${pages === 1 ? "page" : "pages"}` : "1 file", state: "done" },
  ];
  if (transcribes) {
    steps.push({
      id: "transcription",
      label: "Transcribing handwriting to LaTeX",
      detail: stage === 1 ? `Page ${page} of ${pages}` : null,
      state: stage === -1 ? "done" : stateOf(1),
    });
  }
  steps.push(
    { id: "compile", label: "Compiling PDF and web page", detail: null, state: stage === -1 ? "failed" : stateOf(2) },
    { id: "topics", label: "Suggesting topics", detail: null, state: stateOf(3) },
    { id: "accessibility", label: "Accessibility check", detail: null, state: stateOf(4) },
  );
  return { note: toSummary(note), steps, failure: note.status === "failed" ? failureOf(note) : null };
}

/* ---- Review (7.2 to 7.4) ---- */

interface Flag {
  sourceLine: string;
  message: string;
  page: number;
  region: PhotoRegion | null;
}

interface ReviewState {
  texSource: string;
  flags: Flag[];
  figures: ReviewFigure[];
  /** Topic ids proposed by topic tagging that the author has not confirmed. */
  suggested: Set<number>;
  extraChecks: AccessibilityCheck[];
}
const reviews = new Map<number, ReviewState>();
let sampleBroken: boolean | null = null;

function stateFor(note: SeedNote): ReviewState {
  const isSample = note.id === seed.SAMPLE.reviewNoteId;
  // The "failedNote" switch swaps the sample's source for the one that does not compile.
  const broken = isSample && getMockState().failedNote;
  if (isSample && sampleBroken !== broken) {
    sampleBroken = broken;
    reviews.delete(note.id);
  }
  let state = reviews.get(note.id);
  if (!state) {
    state = isSample
      ? {
          texSource: broken ? seed.REVIEW_SAMPLE.brokenTexSource : seed.REVIEW_SAMPLE.texSource,
          flags: seed.REVIEW_SAMPLE.flags.map((flag) => ({ ...flag })),
          figures: seed.REVIEW_SAMPLE.figures.map((figure) => ({ ...figure })),
          suggested: new Set([-1]),
          extraChecks: seed.REVIEW_SAMPLE.extraChecks,
        }
      : { texSource: note.texSource ?? buildSampleTex(note.title, note.lectureDate), flags: [], figures: [], suggested: new Set(), extraChecks: [] };
    reviews.set(note.id, state);
  }
  return state;
}

function reviewTopics(note: SeedNote, state: ReviewState): ReviewTopic[] {
  return toSummary(note).topics.map((topic) => ({ ...topic, suggested: state.suggested.has(topic.id) }));
}

function accessibilityReport(note: SeedNote, state: ReviewState, errors: CompileError[]): AccessibilityReport {
  const figuresDone = state.figures.every((figure) => figure.decorative || figure.status === "author_verified");
  const checks: AccessibilityCheck[] = [
    { label: "Headings in order", result: "passed" },
    { label: "All figures have verified alt text", result: figuresDone ? "passed" : "review" },
    { label: "Equations readable as MathML", result: "passed" },
    { label: "Tagged PDF structure", result: errors.length > 0 ? "failed" : "passed" },
    ...state.extraChecks,
  ];
  const passed = checks.every((check) => check.result !== "failed");
  const open = checks.filter((check) => check.result !== "passed").length;
  const summary = !passed
    ? "Not passed. Fix what is marked below before publishing."
    : open === 0
      ? "Passed. Nothing needs your attention."
      : open === 1
        ? "Passed. One thing you may want to improve."
        : `Passed. ${open} things you may want to improve.`;
  return { score: note.accessibilityScore ?? 0.94, passed, summary, checks };
}

function reviewDraft(note: SeedNote): ReviewDraft {
  if (note.status !== "needs_review" && note.status !== "failed") throw new ApiError(409, "This note is not waiting for review.");
  const state = stateFor(note);
  const errors = checkTex(state.texSource);
  const lines = state.texSource.split("\n");
  const photos = notePhotos.get(note.id) ?? [];
  const pages = note.sourceType === "image_pipeline" ? pageCount(note) : 0;
  return {
    note: toSummary(note),
    pages: Array.from({ length: pages }, (_, index) => ({ number: index + 1, imageUrl: photos[index] ?? null })),
    blocks: texToBlocks(state.texSource, state.figures).map((parsed, index) => {
      const flag = state.flags.find((candidate) => lines.slice(parsed.startLine - 1, parsed.endLine).includes(candidate.sourceLine));
      return {
        id: `block-${index}`,
        block: parsed.block,
        texLine: flag ? lines.indexOf(flag.sourceLine) + 1 : parsed.startLine,
        flag: flag ? { message: flag.message, page: flag.page, region: flag.region } : null,
      };
    }),
    texSource: state.texSource,
    compileErrors: errors,
    figures: state.figures,
    topics: reviewTopics(note, state),
    accessibility: accessibilityReport(note, state, errors),
  };
}

export const reviewApi: ReviewApi = {
  getProcessingStatus: (noteId) => call(() => processingStatus(ownNote(noteId))),

  retryProcessing: (noteId) =>
    call(() => {
      const note = ownNote(noteId);
      if (note.status !== "failed") throw new ApiError(409, "This note is not in a failed state.");
      note.status = "processing";
      runs.set(note.id, { startedAt: Date.now(), pages: pageCount(note) });
      return processingStatus(note);
    }),

  getReview: (noteId) => call(() => reviewDraft(ownNote(noteId))),

  saveTranscription: (noteId, texSource) =>
    call(() => {
      const note = ownNote(noteId);
      const state = stateFor(note);
      state.texSource = texSource;
      // A line the author rewrote no longer needs a second look.
      const lines = texSource.split("\n");
      state.flags = state.flags.filter((flag) => lines.includes(flag.sourceLine));
      if (note.status === "failed" && checkTex(texSource).length === 0) note.status = "needs_review";
      return reviewDraft(note);
    }),

  updateFigure: (noteId, figureId, patch) =>
    call(() => {
      const note = ownNote(noteId);
      const figure = stateFor(note).figures.find((candidate) => candidate.id === figureId);
      if (!figure) throw new ApiError(404, "figure not found");
      if (patch.altText !== undefined) figure.altText = patch.altText;
      if (patch.decorative !== undefined) figure.decorative = patch.decorative;
      if (patch.verified !== undefined) figure.status = patch.verified ? "author_verified" : "auto_draft";
      return reviewDraft(note);
    }),

  publishNote: (noteId, input) =>
    call(() => {
      const note = ownNote(noteId);
      const draft = reviewDraft(note);
      if (note.status !== "needs_review" || draft.compileErrors.length > 0 || !draft.accessibility.passed) {
        throw new ApiError(409, "This note is not ready to publish.");
      }
      if (draft.figures.some((figure) => !figure.decorative && figure.status !== "author_verified")) {
        throw new ApiError(422, "Check every figure's alt text before publishing.");
      }
      // Sample topics that are not in the course's list carry negative ids (see toSummary).
      const extras = note.extraTopicNames ?? [];
      note.extraTopicNames = extras.filter((_, index) => input.topicIds.includes(-(index + 1)));
      note.topicIds = input.topicIds.filter((id) => topicById.has(id));
      note.visibility = input.visibility;
      note.status = "published";
      note.publishedAt = new Date().toISOString();
      reviews.delete(note.id);
      return toSummary(note);
    }),
};
