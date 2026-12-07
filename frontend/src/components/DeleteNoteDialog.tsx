import { useNavigate } from "react-router";
import { useDeleteNote } from "../api/hooks";
import type { NoteSummary } from "../api/types";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

interface DeleteNoteDialogProps {
  note: Pick<NoteSummary, "id" | "title" | "status" | "visibility" | "courseCode">;
  open: boolean;
  onClose: () => void;
}

/** Figma 5.4: every destructive action on a note asks first, in the same words. */
export function DeleteNoteDialog({ note, open, onClose }: DeleteNoteDialogProps) {
  const navigate = useNavigate();
  const remove = useDeleteNote(note.id);
  const shared = note.status === "published" && note.visibility !== "private";
  const audience = note.visibility === "public" ? "everyone at Colby" : `everyone in ${note.courseCode ?? "this course"}`;

  return (
    <Dialog
      open={open}
      title="Delete this note?"
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>Keep note</Button>
          <Button
            variant="primary"
            disabled={remove.isPending}
            onClick={() => remove.mutate(undefined, { onSuccess: () => navigate("/my-notes", { state: { toast: "Note deleted." } }) })}
          >
            Delete note
          </Button>
        </>
      }
    >
      <p>
        "{note.title}" and all of its files will be removed{shared ? ` for ${audience}` : ""}. This can't be undone.
      </p>
      {remove.isError && <p role="alert">The note could not be deleted. Nothing was changed. Try again.</p>}
    </Dialog>
  );
}
