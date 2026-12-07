import type { UploadApi } from "../client";
import { ApiError } from "../errors";
import type { StagedFile } from "../types";
import { call, courseById, enrolledIds, notePhotos, notes, ownNote, sleep, toSummary } from "./db";
import * as seed from "./seed";
import type { SeedNote } from "./seed";

const staged = new Map<string, StagedFile>();
/** Previews of staged photos, so the review step can show "Your photo". */
const stagedPhotos = new Map<string, string>();

/** Moves the staged files onto a note: remembers its photos and forgets the staging entries. */
function attach(noteId: number, fileIds: string[]) {
  const photos = fileIds.map((id) => stagedPhotos.get(id)).filter((url): url is string => url !== undefined);
  notePhotos.set(noteId, photos);
  fileIds.forEach((id) => {
    staged.delete(id);
    stagedPhotos.delete(id);
  });
}

function requireStaged(fileIds: string[]) {
  if (fileIds.length === 0 || fileIds.some((id) => !staged.has(id))) {
    throw new ApiError(422, "Add at least one file before continuing.");
  }
}

export const uploadApi: UploadApi = {
  // Pretends to send the file: progress climbs over about a second.
  uploadFile: async (file, { onProgress, signal }) => {
    const steps = 8;
    for (let step = 1; step <= steps; step++) {
      await sleep(140);
      if (signal?.aborted) throw new DOMException("Upload cancelled.", "AbortError");
      if (!navigator.onLine) throw new ApiError(0, "The server could not be reached.");
      onProgress?.(step / steps);
    }
    const entry: StagedFile = { id: `staged-${seed.nextIds.file++}`, filename: file.name, sizeBytes: file.size };
    staged.set(entry.id, entry);
    if (/^image\/(jpeg|png|webp)$/.test(file.type)) stagedPhotos.set(entry.id, URL.createObjectURL(file));
    return entry;
  },

  createNote: (input) =>
    call(() => {
      if (!courseById.has(input.courseId) || !enrolledIds().includes(input.courseId)) throw new ApiError(403, "course access denied");
      if (!input.title.trim()) throw new ApiError(422, "A title is required.");
      requireStaged(input.fileIds);
      const now = new Date().toISOString();
      const note: SeedNote = {
        id: seed.nextIds.note++,
        title: input.title.trim(),
        authorId: seed.ME,
        courseId: input.courseId,
        lectureDate: input.lectureDate ?? now.slice(0, 10),
        createdAt: now,
        sourceType: input.sourceType,
        status: "processing",
        visibility: input.visibility,
        topicIds: input.topicIds,
        tags: input.tags,
        formats: ["html", "pdf"],
      };
      notes.push(note);
      attach(note.id, input.fileIds);
      return toSummary(note);
    }),

  replaceNoteFiles: (noteId, fileIds) =>
    call(() => {
      const note = ownNote(noteId);
      requireStaged(fileIds);
      attach(note.id, fileIds);
      note.status = "processing";
      note.createdAt = new Date().toISOString();
      return toSummary(note);
    }),
};
