import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useCurrentUser, useMyNotes } from "../../api/hooks";
import type { NoteSummary } from "../../api/types";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { DeleteNoteDialog } from "../../components/DeleteNoteDialog";
import { Dropdown, MenuItem } from "../../components/Dropdown";
import { EmptyState } from "../../components/EmptyState";
import { Illus } from "../../components/Illus";
import { NoteList, NoteRow } from "../../components/NoteRow";
import { QueryBoundary } from "../../components/QueryBoundary";
import { Segmented } from "../../components/Segmented";
import { VisibilityDialog } from "../../components/VisibilityDialog";
import { dotJoin, plural, uploadedLabel } from "../../lib/format";
import { audienceLabel, sourceShort, statusLabel } from "../../lib/notes";
import s from "./MyNotes.module.css";

type Filter = "all" | "review" | "processing" | "published" | "private" | "failed";

/** Each note falls in exactly one group, so the counts add up to the total. */
function groupOf(note: NoteSummary): Exclude<Filter, "all"> {
  if (note.status === "needs_review") return "review";
  if (note.status === "failed") return "failed";
  if (note.status !== "published") return "processing";
  return note.visibility === "private" ? "private" : "published";
}

const GROUPS: Array<{ value: Exclude<Filter, "all">; label: string }> = [
  { value: "review", label: "Needs review" },
  { value: "processing", label: "Processing" },
  { value: "published", label: "Published" },
  { value: "private", label: "Private" },
  { value: "failed", label: "Failed" },
];

/** Figma 8.1 My notes and 8.2 My notes, nothing uploaded. */
export function MyNotes() {
  const notes = useMyNotes();
  const user = useCurrentUser();
  const [params, setParams] = useSearchParams();
  const requested = params.get("show") as Filter | null;
  const filter: Filter = requested && GROUPS.some((group) => group.value === requested) ? requested : "all";

  return (
    <QueryBoundary queries={[notes, user]} loadingLabel="Loading your notes">
      {() => {
        const all = notes.data!;
        const count = (group: Filter) => (group === "all" ? all.length : all.filter((note) => groupOf(note) === group).length);
        const training = user.data!.training;
        const trainingDone = training.completedModuleIds.length >= training.totalModules;

        if (all.length === 0) {
          return (
            <div className={s.page}>
              <header className={s.titles}>
                <h1 className="heading h44">My notes</h1>
                <p className={s.sub}>0 notes</p>
              </header>
              <EmptyState
                scene="scene/upload"
                title="You haven't uploaded anything yet"
                textWidth={540}
                action={
                  <Button variant="primary" to="/upload">
                    {trainingDone ? "Upload your first note" : "Finish training to upload"}
                  </Button>
                }
              >
                Share your notes from a lecture. Typeset files and photos of handwritten notes both work, and every note gets an accessible
                version.
              </EmptyState>
            </div>
          );
        }

        const review = count("review");
        const processing = count("processing");
        const rows = filter === "all" ? all : all.filter((note) => groupOf(note) === filter);
        return (
          <div className={s.page}>
            <header className={s.header}>
              <div className={s.titles}>
                <h1 className="heading h44">
                  <span className={s.titleText}>
                    My notes
                    <Illus name="sticker/notebook" width={56} rotate={-8} className={s.notebook} />
                  </span>
                </h1>
                <p className={s.sub}>
                  {dotJoin([
                    plural(all.length, "note"),
                    review > 0 && `${review} ${review === 1 ? "needs" : "need"} your review`,
                    processing > 0 && `${processing} processing`,
                  ])}
                </p>
              </div>
              <Button variant="primary" to="/upload">
                Upload note
              </Button>
            </header>

            <Segmented
              label="Show"
              value={filter}
              className={s.filter}
              options={[{ value: "all" as Filter, label: `All · ${all.length}` }, ...GROUPS.map((group) => ({ value: group.value as Filter, label: `${group.label} · ${count(group.value)}` }))]}
              onChange={(value) => setParams(value === "all" ? {} : { show: value }, { replace: true, preventScrollReset: true })}
            />

            {rows.length > 0 ? (
              <NoteList label="My notes">
                {rows.map((note) => (
                  <MyNoteRow key={note.id} note={note} />
                ))}
              </NoteList>
            ) : (
              <p className={s.none}>No notes here right now.</p>
            )}
          </div>
        );
      }}
    </QueryBoundary>
  );
}

/** Where a note's row leads, and the words for its next action. */
function nextStep(note: NoteSummary): { to: string; label: string } {
  switch (note.status) {
    case "needs_review":
      return { to: `/notes/${note.id}/review`, label: "Review" };
    case "queued":
    case "processing":
      return { to: `/notes/${note.id}/processing`, label: "View status" };
    case "failed":
      return { to: `/notes/${note.id}/processing`, label: "See what happened" };
    case "published":
      return { to: `/notes/${note.id}`, label: "Open" };
  }
}

function MyNoteRow({ note }: { note: NoteSummary }) {
  const step = nextStep(note);
  const [dialog, setDialog] = useState<"visibility" | "delete" | null>(null);
  const close = () => setDialog(null);
  return (
    <NoteRow
      to={step.to}
      title={note.title}
      meta={dotJoin([note.courseCode, note.createdAt && `Uploaded ${uploadedLabel(note.createdAt)}`, sourceShort(note.sourceType)])}
      topic={audienceLabel(note)}
      status={<Badge tone={note.status === "needs_review" ? "gold" : note.status === "failed" ? "navy" : "default"}>{statusLabel(note.status)}</Badge>}
      trailing={
        <Link to={step.to} className={s.action}>
          {step.label}
        </Link>
      }
      menu={
        <>
          <Dropdown
            label={`More actions for ${note.title}`}
            align="end"
            trigger={(props) => (
              <button {...props} className={s.more} aria-label={`More actions for ${note.title}`}>
                <svg viewBox="0 0 16 4" width="16" height="4" aria-hidden="true">
                  <circle cx="2" cy="2" r="1.5" fill="currentColor" />
                  <circle cx="8" cy="2" r="1.5" fill="currentColor" />
                  <circle cx="14" cy="2" r="1.5" fill="currentColor" />
                </svg>
              </button>
            )}
          >
            <MenuItem to={`/notes/${note.id}/edit`}>Edit details</MenuItem>
            {note.status === "published" && <MenuItem onSelect={() => setDialog("visibility")}>Change visibility</MenuItem>}
            <MenuItem onSelect={() => setDialog("delete")}>Delete</MenuItem>
          </Dropdown>
          <VisibilityDialog note={note} open={dialog === "visibility"} onClose={close} />
          <DeleteNoteDialog note={note} open={dialog === "delete"} onClose={close} />
        </>
      }
    />
  );
}
