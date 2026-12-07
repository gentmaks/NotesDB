import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { useSaveTranscription } from "../../api/hooks";
import type { CompileError, NoteBlock, ReviewBlock, ReviewDraft } from "../../api/types";
import { Button } from "../../components/Button";
import { Segmented } from "../../components/Segmented";
import u from "../upload/Upload.module.css";
import s from "./Review.module.css";
import { neighbours, ReviewBoundary, ReviewHeader, ReviewStepper, SAVED_FOR_LATER } from "./ReviewShared";

type Mode = "preview" | "edit";

const ZOOM_STEPS = [50, 75, 100, 125, 150, 200, 300];

/** Figma 7.2 Review, check the transcription: the photo beside what we read from it. */
export function ReviewTranscription() {
  return <ReviewBoundary>{(draft) => <Transcription draft={draft} />}</ReviewBoundary>;
}

function Transcription({ draft }: { draft: ReviewDraft }) {
  const { note } = draft;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const save = useSaveTranscription(note.id);
  const hasPhoto = draft.pages.length > 0;
  const broken = draft.compileErrors.length > 0;

  const mode: Mode = params.get("mode") === "edit" || broken ? "edit" : "preview";
  const [source, setSource] = useState(draft.texSource);
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [line, setLine] = useState<number | null>(() => Number(params.get("line")) || null);
  const dirty = source !== draft.texSource;

  const flagged = draft.blocks.filter((block) => block.flag);
  const selectedBlock = draft.blocks.find((block) => block.id === selected) ?? null;
  const { next } = neighbours(draft, "transcription");

  // Typeset uploads have nothing to transcribe: straight to the publish step, unless the source needs fixing.
  if (!hasPhoto && !broken && params.get("mode") !== "edit") return <Navigate to={`/notes/${note.id}/publish`} replace />;

  function setMode(nextMode: Mode) {
    if (nextMode === "edit") {
      if (selectedBlock) setLine(selectedBlock.texLine);
    } else if (dirty) {
      // Leaving the editor compiles what was typed, so the preview is never stale.
      save.mutate(source);
    }
    const nextParams = new URLSearchParams(params);
    if (nextMode === "edit") nextParams.set("mode", "edit");
    else nextParams.delete("mode");
    nextParams.delete("line");
    setParams(nextParams, { replace: true, preventScrollReset: true });
  }

  function select(block: ReviewBlock) {
    setSelected(block.id);
    if (block.flag) setPage(block.flag.page);
  }

  /** Saves any edits, then leaves, unless the LaTeX no longer compiles. */
  function leave(to: string, state?: unknown) {
    if (!dirty && !broken) {
      navigate(to, { state });
      return;
    }
    save.mutate(source, {
      onSuccess: (saved) => {
        if (saved.compileErrors.length === 0 || state !== undefined) navigate(to, { state });
      },
    });
  }

  const hint =
    flagged.length === 0
      ? "Nothing was flagged. Read the transcription once against your photo before you continue."
      : flagged.length === 1
        ? "1 line needs a closer look. Click the flagged line to jump to it in the photo and fix it."
        : `${flagged.length} lines need a closer look. Click a flagged line to jump to it in the photo and fix it.`;

  return (
    <div className={s.page}>
      <ReviewHeader note={note} />
      <ReviewStepper draft={draft} current="transcription" />

      <div className={s.compare}>
        {hasPhoto && (
          <Photo
            draft={draft}
            page={page}
            zoom={zoom}
            highlight={selectedBlock?.flag?.page === page ? selectedBlock.flag.region : null}
            onPage={setPage}
            onZoom={setZoom}
          />
        )}

        <section className={s.pane} aria-labelledby="transcription-title">
          <div className={s.paneHead}>
            <h2 className={s.paneTitle} id="transcription-title">
              {hasPhoto ? "Our transcription" : "LaTeX source"}
            </h2>
            <Segmented
              label="View"
              value={mode}
              options={[
                { value: "preview", label: "Preview", disabled: broken && !dirty },
                { value: "edit", label: "Edit LaTeX" },
              ]}
              onChange={setMode}
            />
          </div>

          {mode === "preview" ? (
            <Preview blocks={draft.blocks} selected={selected} onSelect={select} busy={save.isPending} />
          ) : (
            <Editor source={source} errors={dirty ? [] : draft.compileErrors} line={line} onChange={setSource} />
          )}
        </section>
      </div>

      {mode === "edit" && !dirty && broken ? (
        <ul className={s.errors} role="alert">
          {draft.compileErrors.map((error) => (
            <li key={`${error.line}-${error.message}`}>
              <button type="button" className={s.errorLine} onClick={() => setLine(error.line)}>
                Line {error.line}
              </button>
              : {error.message}
            </li>
          ))}
        </ul>
      ) : (
        <p className={s.note}>{mode === "edit" ? "Your changes are compiled when you go back to Preview or continue." : hint}</p>
      )}

      {save.isError && (
        <p className={u.formError} role="alert">
          Your changes could not be saved. They are still in the editor. Try again.
        </p>
      )}

      <div className={u.footer}>
        <Button onClick={() => leave("/my-notes", SAVED_FOR_LATER)} disabled={save.isPending}>
          Save and finish later
        </Button>
        <Button variant="primary" onClick={() => next && leave(next)} disabled={save.isPending || (broken && !dirty)}>
          Looks right, continue
        </Button>
      </div>
    </div>
  );
}

interface PhotoProps {
  draft: ReviewDraft;
  page: number;
  zoom: number;
  highlight: { x: number; y: number; width: number; height: number } | null;
  onPage: (page: number) => void;
  onZoom: (zoom: number) => void;
}

function Photo({ draft, page, zoom, highlight, onPage, onZoom }: PhotoProps) {
  const total = draft.pages.length;
  const current = draft.pages.find((candidate) => candidate.number === page) ?? draft.pages[0]!;
  const zoomIndex = ZOOM_STEPS.indexOf(zoom);
  const percent = (value: number) => `${value * 100}%`;

  return (
    <section className={s.pane} aria-labelledby="photo-title">
      <div className={s.photoHead}>
        <h2 className={s.paneTitle} id="photo-title">
          Your photo
        </h2>
        <div className={s.photoTools}>
          <div className={s.toolGroup} role="group" aria-label="Page">
            <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
              ‹
            </button>
            <span aria-live="polite">
              Page {current.number} of {total}
            </span>
            <button type="button" onClick={() => onPage(page + 1)} disabled={page >= total} aria-label="Next page">
              ›
            </button>
          </div>
          <div className={s.toolGroup} role="group" aria-label="Zoom">
            <button type="button" onClick={() => onZoom(ZOOM_STEPS[zoomIndex - 1]!)} disabled={zoomIndex <= 0} aria-label="Zoom out">
              −
            </button>
            <span aria-live="polite">{zoom}%</span>
            <button type="button" onClick={() => onZoom(ZOOM_STEPS[zoomIndex + 1]!)} disabled={zoomIndex >= ZOOM_STEPS.length - 1} aria-label="Zoom in">
              +
            </button>
          </div>
        </div>
      </div>

      <div className={s.photoBox} tabIndex={0} aria-label={`Photo of page ${current.number}`}>
        <div className={s.photoSheet} style={{ width: `${zoom}%`, height: current.imageUrl ? undefined : `${zoom}%` }}>
          {current.imageUrl ? (
            <img src={current.imageUrl} alt={`Your photo of page ${current.number}, as uploaded`} />
          ) : (
            <span className={s.photoMissing}>Original photo of the handwritten page</span>
          )}
          {highlight && (
            <span
              className={s.highlight}
              style={{ left: percent(highlight.x), top: percent(highlight.y), width: percent(highlight.width), height: percent(highlight.height) }}
              aria-hidden="true"
            />
          )}
        </div>
      </div>
    </section>
  );
}

function Preview({ blocks, selected, onSelect, busy }: { blocks: ReviewBlock[]; selected: string | null; onSelect: (block: ReviewBlock) => void; busy: boolean }) {
  return (
    <div className={s.preview} tabIndex={0} aria-label="Transcription preview" aria-busy={busy}>
      {blocks.map((entry) =>
        entry.flag ? (
          <button
            key={entry.id}
            type="button"
            className={`${s.flagged} ${selected === entry.id ? s.flaggedOn : ""}`}
            aria-pressed={selected === entry.id}
            onClick={() => onSelect(entry)}
          >
            <svg className={s.flagOutline} aria-hidden="true">
              <rect />
            </svg>
            <span className={s.flagMessage}>Check this line: {entry.flag.message}</span>
            <Block block={entry.block} />
          </button>
        ) : (
          <Block key={entry.id} block={entry.block} />
        ),
      )}
    </div>
  );
}

function Block({ block }: { block: NoteBlock }) {
  switch (block.type) {
    case "heading":
      return <h3 className={s.previewHeading}>{block.text}</h3>;
    case "paragraph":
      return <p className={s.previewText}>{block.text}</p>;
    case "equation":
      return (
        <span
          className={s.previewEquation}
          role="math"
          aria-label={block.spoken}
          // MathML comes from the server's compiled, sanitised HTML.
          dangerouslySetInnerHTML={{ __html: block.mathml }}
        />
      );
    case "figure":
      return (
        <figure className={s.previewFigure}>
          {block.imageUrl ? <img src={block.imageUrl} alt={block.altText} /> : <span className={s.previewFigureBox}>{block.label}</span>}
          <figcaption>{block.caption}</figcaption>
        </figure>
      );
  }
}

const LINE_HEIGHT = 22;

interface EditorProps {
  source: string;
  errors: CompileError[];
  /** Line to bring into view and select. */
  line: number | null;
  onChange: (source: string) => void;
}

/** A plain LaTeX editor with line numbers. Lines with compile errors are marked in the gutter. */
function Editor({ source, errors, line, onChange }: EditorProps) {
  const box = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const lines = source.split("\n");
  const errorLines = new Set(errors.map((error) => error.line));

  useEffect(() => {
    const textarea = area.current;
    if (!textarea || !box.current || line === null) return;
    const all = textarea.value.split("\n");
    const start = all.slice(0, line - 1).reduce((sum, text) => sum + text.length + 1, 0);
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(start, start + (all[line - 1]?.length ?? 0));
    box.current.scrollTop = Math.max(0, (line - 6) * LINE_HEIGHT);
  }, [line]);

  return (
    <div className={s.editor} ref={box}>
      <div className={s.gutter} aria-hidden="true">
        {lines.map((_, index) => (
          <span key={index} className={errorLines.has(index + 1) ? s.gutterError : undefined}>
            {index + 1}
          </span>
        ))}
      </div>
      <textarea
        ref={area}
        className={s.code}
        value={source}
        onChange={(event) => onChange(event.target.value)}
        style={{ height: lines.length * LINE_HEIGHT + 40 }}
        wrap="off"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        aria-label="LaTeX source"
        aria-invalid={errors.length > 0}
      />
    </div>
  );
}
