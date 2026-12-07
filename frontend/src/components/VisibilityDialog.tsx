import { useEffect, useState } from "react";
import { useUpdateNote } from "../api/hooks";
import type { NoteSummary, Visibility } from "../api/types";
import { audienceLabel, visibilityChoices } from "../lib/notes";
import { Button } from "./Button";
import { ChoiceTiles } from "./ChoiceTiles";
import { Dialog } from "./Dialog";
import { useToast } from "./Toast";

interface VisibilityDialogProps {
  note: Pick<NoteSummary, "id" | "status" | "visibility" | "courseCode">;
  open: boolean;
  onClose: () => void;
}

/**
 * "Change visibility" on a note the person wrote: the same dialog pattern as
 * the delete confirmation (Figma 5.4). The change is confirmed at the bottom
 * of the screen with Undo, and a failed save offers Try again (Figma 11.6).
 */
export function VisibilityDialog({ note, open, onClose }: VisibilityDialogProps) {
  const [choice, setChoice] = useState<Visibility>(note.visibility);
  const update = useUpdateNote(note.id);
  const toast = useToast();
  const code = note.courseCode ?? "this course";

  // Start from the note's current audience every time the dialog opens.
  useEffect(() => {
    if (open) setChoice(note.visibility);
  }, [open, note.visibility]);

  function save(next: Visibility, previous: Visibility, offerUndo: boolean) {
    update.mutate(
      { visibility: next },
      {
        onSuccess: () => {
          onClose();
          toast.show({
            message: `Visibility changed to "${audienceLabel({ ...note, visibility: next })}".`,
            action: offerUndo ? { label: "Undo", onAction: () => save(previous, next, false) } : undefined,
          });
        },
        onError: () => {
          onClose();
          toast.error("We couldn't save that change. Check your connection and try again.", {
            label: "Try again",
            onAction: () => save(next, previous, offerUndo),
          });
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      title="Who can see this note?"
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={update.isPending || choice === note.visibility} onClick={() => save(choice, note.visibility, true)}>
            Save
          </Button>
        </>
      }
    >
      <ChoiceTiles
        ariaLabel="Visibility"
        value={choice}
        onChange={setChoice}
        options={visibilityChoices(code).map((option) => ({ value: option.value, title: option.label, description: option.hint }))}
      />
    </Dialog>
  );
}
