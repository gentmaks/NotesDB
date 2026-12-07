import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { useUpdateFigure } from "../../api/hooks";
import type { FigurePatch, ReviewDraft, ReviewFigure } from "../../api/types";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import u from "../upload/Upload.module.css";
import s from "./Review.module.css";
import { neighbours, ReviewBoundary, ReviewHeader, ReviewStepper, SAVED_FOR_LATER } from "./ReviewShared";

/** Figma 7.3 Review, check figures and alt text. Nothing counts as verified until the author says so. */
export function ReviewFigures() {
  return <ReviewBoundary>{(draft) => <Figures draft={draft} />}</ReviewBoundary>;
}

const isSettled = (figure: ReviewFigure) => figure.decorative || figure.status === "author_verified";

function Figures({ draft }: { draft: ReviewDraft }) {
  const { note, figures } = draft;
  const navigate = useNavigate();
  const update = useUpdateFigure(note.id);
  const { previous, next } = neighbours(draft, "figures");

  if (note.status !== "needs_review") return <Navigate to={`/notes/${note.id}/processing`} replace />;
  // Notes without figures skip this step.
  if (figures.length === 0) return <Navigate to={`/notes/${note.id}/publish`} replace />;

  const described = figures.filter((figure) => !figure.decorative);
  const verified = described.filter((figure) => figure.status === "author_verified").length;
  const summary =
    described.length === 0
      ? "Every figure is marked as decorative, so screen readers will skip them."
      : `${verified} of ${described.length} ${described.length === 1 ? "figure" : "figures"} verified. Alt text is what a screen reader says in place of each figure.`;

  return (
    <div className={s.page}>
      <ReviewHeader note={note} />
      <ReviewStepper draft={draft} current="figures" />

      <p className={s.summary} role="status">
        {summary}
      </p>

      {figures.map((figure) => (
        <FigureCard key={figure.id} figure={figure} busy={update.isPending} onChange={(patch) => update.mutate({ figureId: figure.id, patch })} />
      ))}

      {update.isError && (
        <p className={u.formError} role="alert">
          That change could not be saved. Try again.
        </p>
      )}

      <div className={u.footer}>
        <Button onClick={() => previous && navigate(previous)}>Back</Button>
        <div className={s.footerGroup}>
          <Button to="/my-notes" state={SAVED_FOR_LATER}>
            Save and finish later
          </Button>
          <Button variant="primary" disabled={!figures.every(isSettled)} onClick={() => next && navigate(next)}>
            Continue to publish
          </Button>
        </div>
      </div>
    </div>
  );
}

function FigureCard({ figure, busy, onChange }: { figure: ReviewFigure; busy: boolean; onChange: (patch: FigurePatch) => void }) {
  const [text, setText] = useState(figure.altText);
  const verified = figure.status === "author_verified";
  const labelId = `figure-${figure.id}-label`;

  return (
    <section className={s.figureCard} aria-labelledby={labelId}>
      <div className={s.thumb}>{figure.imageUrl ? <img src={figure.imageUrl} alt="" /> : figure.label}</div>
      <div className={s.figureMain}>
        <div className={s.figureHead}>
          <h2 className={s.paneTitle} id={labelId}>
            {figure.label}
          </h2>
          {figure.decorative ? (
            <Badge>Decorative</Badge>
          ) : verified ? (
            <Badge>Verified by you</Badge>
          ) : (
            <Badge tone="gold">Draft, needs your check</Badge>
          )}
        </div>

        {figure.decorative ? (
          <p className={s.altBox}>Marked as decorative. Screen readers will skip this figure.</p>
        ) : verified ? (
          <p className={s.altBox}>{figure.altText}</p>
        ) : (
          <textarea
            className={s.altBox}
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={Math.max(1, Math.ceil(text.length / 100))}
            aria-label={`Alt text for ${figure.label}`}
            placeholder="Describe what the figure shows, in a sentence or two."
          />
        )}

        <div className={s.figureActions}>
          {figure.decorative ? (
            <Button disabled={busy} onClick={() => onChange({ decorative: false })}>
              Describe it instead
            </Button>
          ) : verified ? (
            <Button disabled={busy} onClick={() => onChange({ verified: false })}>
              Edit
            </Button>
          ) : (
            <Button variant="primary" disabled={busy || text.trim() === ""} onClick={() => onChange({ altText: text.trim(), verified: true })}>
              Mark as verified
            </Button>
          )}
          {!figure.decorative && (
            <button type="button" className={s.textAction} disabled={busy} onClick={() => onChange({ decorative: true })}>
              This figure is decorative
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
