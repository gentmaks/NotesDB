import type { ReactNode } from "react";
import { Navigate, useParams } from "react-router";
import { isApiError } from "../../api/errors";
import { useReview } from "../../api/hooks";
import type { NoteSummary, ReviewDraft } from "../../api/types";
import { Badge } from "../../components/Badge";
import { Breadcrumb } from "../../components/Breadcrumb";
import { QueryBoundary } from "../../components/QueryBoundary";
import { Stepper } from "../../components/Stepper";
import { statusLabel } from "../../lib/notes";
import s from "./Review.module.css";

/** Breadcrumb, title with its status badge and an optional sentence, shared by 7.1 to 7.5. */
export function ReviewHeader({ note, subtitle, decoration }: { note: NoteSummary; subtitle?: string; decoration?: ReactNode }) {
  const tone = note.status === "needs_review" ? "gold" : note.status === "failed" ? "navy" : "default";
  return (
    <header className={s.header}>
      <Breadcrumb items={[{ label: "My notes", to: "/my-notes" }, { label: note.title }]} />
      <div className={s.titleRow}>
        <h1 className="heading h34">{note.title}</h1>
        <Badge tone={tone}>{statusLabel(note.status)}</Badge>
      </div>
      {subtitle && <p className={s.subtitle}>{subtitle}</p>}
      {decoration}
    </header>
  );
}

export type ReviewStepId = "transcription" | "figures" | "publish";

interface ReviewStep {
  id: ReviewStepId;
  label: string;
  /** Path of the step's page. */
  to: string;
}

/**
 * The review steps this note needs. Typeset uploads have nothing to
 * transcribe, and notes without figures skip the alt-text step.
 */
export function reviewSteps(draft: ReviewDraft): ReviewStep[] {
  const base = `/notes/${draft.note.id}`;
  const steps: ReviewStep[] = [];
  if (draft.pages.length > 0) steps.push({ id: "transcription", label: "Check transcription", to: `${base}/review` });
  if (draft.pages.length > 0 && draft.figures.length > 0) steps.push({ id: "figures", label: "Check figures", to: `${base}/review/figures` });
  steps.push({ id: "publish", label: "Publish", to: `${base}/publish` });
  return steps;
}

/** Where the step after `current` lives, and the one before it. */
export function neighbours(draft: ReviewDraft, current: ReviewStepId) {
  const steps = reviewSteps(draft);
  const index = steps.findIndex((step) => step.id === current);
  return { previous: steps[index - 1]?.to ?? null, next: steps[index + 1]?.to ?? null };
}

export function ReviewStepper({ draft, current }: { draft: ReviewDraft; current: ReviewStepId }) {
  const steps = reviewSteps(draft);
  if (steps.length < 2) return null;
  return <Stepper steps={steps.map((step) => step.label)} current={steps.findIndex((step) => step.id === current)} label="Review steps" />;
}

/** What "Save and finish later" tells the next page to say. */
export const SAVED_FOR_LATER = { toast: "Saved. Your note is waiting in My notes." };

/**
 * Loads the review draft for the note in the address. A note that is not
 * waiting for review (still processing, already published) is sent to the
 * page that fits its state.
 */
export function ReviewBoundary({ children }: { children: (draft: ReviewDraft) => ReactNode }) {
  const noteId = Number(useParams().noteId);
  const review = useReview(noteId);
  if (review.isError && isApiError(review.error) && review.error.status === 409) {
    return <Navigate to={`/notes/${noteId}/processing`} replace />;
  }
  return (
    <QueryBoundary queries={[review]} loadingLabel="Loading your note">
      {() => children(review.data!)}
    </QueryBoundary>
  );
}
