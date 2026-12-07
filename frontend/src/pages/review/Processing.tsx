import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useProcessingStatus, useRetryProcessing } from "../../api/hooks";
import type { ProcessingStatus, ProcessingStep } from "../../api/types";
import { Button } from "../../components/Button";
import { ChoiceTiles, type Choice } from "../../components/ChoiceTiles";
import { DeleteNoteDialog } from "../../components/DeleteNoteDialog";
import { ReplaceFileDialog } from "../../components/ReplaceFileDialog";
import { Illus } from "../../components/Illus";
import { QueryBoundary } from "../../components/QueryBoundary";
import { Stepper } from "../../components/Stepper";
import { Tick } from "../../components/Tick";
import { UPLOAD_STEPS } from "../upload/UploadFlow";
import u from "../upload/Upload.module.css";
import s from "./Review.module.css";
import { ReviewHeader } from "./ReviewShared";

/**
 * Figma 7.1 Processing and 7.5 Processing failed. The page asks for news
 * every couple of seconds, so the steps move on without a reload.
 */
export function Processing() {
  const noteId = Number(useParams().noteId);
  const status = useProcessingStatus(noteId);
  return (
    <QueryBoundary queries={[status]} loadingLabel="Loading your note">
      {() => {
        const data = status.data!;
        if (data.note.status === "published") return <Navigate to={`/notes/${noteId}`} replace />;
        return data.note.status === "failed" ? <Failed status={data} /> : <Steps status={data} />;
      }}
    </QueryBoundary>
  );
}

const STATE_WORD: Record<ProcessingStep["state"], string> = { done: "Done", active: "In progress", waiting: "Waiting", failed: "Stopped" };

function Steps({ status }: { status: ProcessingStatus }) {
  const { note, steps } = status;
  const ready = note.status === "needs_review";
  const transcribes = note.sourceType === "image_pipeline";
  const active = steps.find((step) => step.state === "active");

  return (
    <div className={u.page}>
      <div className={u.column}>
        <Stepper steps={UPLOAD_STEPS} current={ready ? UPLOAD_STEPS.length : 2} label="Upload steps" />
        <ReviewHeader
          note={note}
          subtitle={
            ready
              ? "Your note is ready for you to check."
              : transcribes
                ? "We are turning your photos into a typeset, accessible note. This usually takes a few minutes."
                : "We are turning your file into an accessible web page and PDF. This usually takes a few minutes."
          }
          decoration={<Illus name="sticker/hourglass" width={60} rotate={-8} className={s.hourglass} />}
        />

        <ol className={s.steps} aria-label="Processing steps">
          {steps.map((step) => (
            <li key={step.id} className={s.step}>
              <span className={`${s.stepMark} ${step.state === "done" ? s.stepMarkDone : ""}`} aria-hidden="true">
                {step.state === "done" ? <Tick size={10} /> : step.state === "active" ? "…" : ""}
              </span>
              <span className={s.stepMain}>
                <span className={step.state === "waiting" ? s.stepTitleWaiting : s.stepTitle}>{step.label}</span>
                {step.detail && <span className={s.stepDetail}>{step.detail}</span>}
              </span>
              <span className={s.stepState}>{STATE_WORD[step.state]}</span>
            </li>
          ))}
        </ol>
        {/* Read out politely whenever the work moves on. */}
        <p className="visually-hidden" role="status">
          {ready ? "Processing finished. Your note is ready for review." : active ? `${active.label}${active.detail ? `, ${active.detail}` : ""}` : ""}
        </p>

        <p className={s.note}>
          {ready
            ? "Nobody else can see the note until you publish it."
            : 'You can leave this page. The note stays in My notes and will be marked "Needs review" when it is ready for you.'}
        </p>

        <div className={s.processingFooter}>
          {ready ? (
            <Button variant="primary" to={`/notes/${note.id}/${transcribes ? "review" : "publish"}`}>
              Review note
            </Button>
          ) : (
            <Button variant="primary" to="/my-notes">
              Go to My notes
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

type WayForward = "fix" | "retry" | "replace";

function Failed({ status }: { status: ProcessingStatus }) {
  const { note } = status;
  const failure = status.failure ?? { title: "Processing stopped before it finished", detail: "Something went wrong on our side.", line: null };
  const navigate = useNavigate();
  const retry = useRetryProcessing(note.id);
  const [choice, setChoice] = useState<WayForward>(failure.line !== null ? "fix" : "retry");
  const [deleting, setDeleting] = useState(false);
  const [replacing, setReplacing] = useState(false);

  const options: Array<Choice<WayForward>> = [
    ...(failure.line !== null
      ? [{ value: "fix" as const, title: "Fix it in the LaTeX editor", description: `Opens the source at line ${failure.line}.` }]
      : []),
    { value: "retry", title: "Try processing again", description: "Useful if this looks like a temporary problem." },
    { value: "replace", title: "Replace the files", description: "Upload a clearer photo or a corrected file." },
  ];

  function go() {
    if (choice === "fix") navigate(`/notes/${note.id}/review?mode=edit&line=${failure.line}`);
    else if (choice === "replace") setReplacing(true);
    else retry.mutate();
  }

  return (
    <div className={u.page}>
      <div className={`${u.column} ${s.failedColumn}`}>
        <ReviewHeader note={note} subtitle="We could not finish processing this note. Your files are safe." />

        <section className={s.errorBox} aria-labelledby="what-went-wrong">
          <h2 className={s.errorLabel} id="what-went-wrong">
            What went wrong
          </h2>
          <p className="heading h20">{failure.title}</p>
          <p className={s.errorDetail}>{failure.detail}</p>
        </section>

        <ChoiceTiles ariaLabel="What would you like to do?" value={choice} options={options} onChange={setChoice} />

        {retry.isError && (
          <p className={u.formError} role="alert">
            Processing could not be started again. Your files are still safe. Try again in a moment.
          </p>
        )}

        <div className={u.footer}>
          <Button onClick={() => setDeleting(true)}>Delete this note</Button>
          <Button variant="primary" onClick={go} disabled={retry.isPending}>
            Continue
          </Button>
        </div>

        <Illus name="mule/sad" width={80} rotate={-4} className={s.sadMule} />
        <DeleteNoteDialog note={note} open={deleting} onClose={() => setDeleting(false)} />
        <ReplaceFileDialog note={note} open={replacing} onClose={() => setReplacing(false)} />
      </div>
    </div>
  );
}
