import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useApi } from "../api/ApiProvider";
import { useReplaceNoteFiles } from "../api/hooks";
import type { NoteSummary } from "../api/types";
import { plural } from "../lib/format";
import { acceptAttribute, fileSize, isAcceptedType, rejectionReason } from "../lib/uploadRules";
import { Button } from "./Button";
import { Chip } from "./Chip";
import { Dialog } from "./Dialog";
import s from "./ReplaceFileDialog.module.css";

interface ReplaceFileDialogProps {
  note: Pick<NoteSummary, "id" | "title" | "sourceType" | "status" | "visibility">;
  open: boolean;
  onClose: () => void;
}

/**
 * "Replace file" on a note the person wrote. Same dialog pattern as the
 * delete confirmation (Figma 5.4). The new files are uploaded, the note is
 * processed again, and the person lands on the processing page to follow it.
 */
export function ReplaceFileDialog({ note, open, onClose }: ReplaceFileDialogProps) {
  const api = useApi();
  const navigate = useNavigate();
  const replace = useReplaceNoteFiles(note.id);
  const [files, setFiles] = useState<File[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const photos = note.sourceType === "image_pipeline";
  const shared = note.status === "published" && note.visibility !== "private";

  // Start clean every time the dialog opens.
  useEffect(() => {
    if (open) {
      setFiles([]);
      setProblem(null);
    }
  }, [open]);

  function choose(list: FileList | null) {
    const chosen = Array.from(list ?? []);
    if (input.current) input.current.value = "";
    if (chosen.length === 0) return;
    let accepted = 0;
    for (const file of chosen) {
      const reason = isAcceptedType(file, note.sourceType)
        ? rejectionReason(file, note.sourceType, accepted)
        : photos
          ? "This note is made from photos. Choose JPG, PNG or HEIC files."
          : "This note is a typeset file. Choose a .tex or .pdf file.";
      if (reason) {
        setFiles([]);
        setProblem(`${file.name}: ${reason}`);
        return;
      }
      accepted++;
    }
    setProblem(null);
    setFiles(chosen);
  }

  async function submit() {
    setBusy(true);
    setProblem(null);
    try {
      const staged = [];
      for (const file of files) staged.push(await api.uploadFile(file, { sourceType: note.sourceType }));
      await replace.mutateAsync(staged.map((file) => file.id));
      onClose();
      navigate(`/notes/${note.id}/processing`);
    } catch {
      setProblem("The new file could not be uploaded, so nothing was changed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const chosenText =
    files.length === 1 ? `${files[0]!.name} · ${fileSize(files[0]!.size)}` : `${plural(files.length, "file")} · ${fileSize(files.reduce((sum, file) => sum + file.size, 0))}`;

  return (
    <Dialog
      open={open}
      title="Replace this note's file?"
      onClose={busy ? () => undefined : onClose}
      actions={
        <>
          <Button onClick={onClose} disabled={busy}>
            Keep current file
          </Button>
          <Button variant="primary" disabled={busy || files.length === 0} onClick={submit}>
            {busy ? "Uploading" : "Replace file"}
          </Button>
        </>
      }
    >
      <p>
        "{note.title}" will be processed again from the new {photos ? "photos" : "file"}, and you review it before it is published.
        {shared ? " Classmates will not see the note until then." : ""}
      </p>
      <div className={s.picker}>
        <input
          ref={input}
          type="file"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          accept={acceptAttribute(note.sourceType)}
          multiple={photos}
          onChange={(event) => choose(event.target.files)}
        />
        <Chip onClick={() => input.current?.click()} aria-describedby={hintId} disabled={busy}>
          {files.length > 0 ? "Choose again" : photos ? "Choose photos" : "Choose a file"}
        </Chip>
        <span id={hintId} className={files.length > 0 ? s.chosen : s.hint}>
          {files.length > 0 ? chosenText : photos ? "JPG, PNG or HEIC · up to 10 files, 25 MB each" : ".tex or .pdf, up to 25 MB"}
        </span>
      </div>
      <p role="alert" className={s.problem}>
        {problem}
      </p>
    </Dialog>
  );
}
