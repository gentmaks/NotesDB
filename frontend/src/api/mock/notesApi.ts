import type { NotesApi } from "../client";
import { ApiError } from "../errors";
import type { FileLink, NoteDetail, NoteStatus } from "../types";
import { call, courseById, enrolledIds, isListed, notes, ownNote, readableNotes, toSummary, topicById, userById } from "./db";
import { buildSampleHtml, buildSamplePdf, buildSampleTex, slug } from "./sampleFiles";
import * as seed from "./seed";
import type { SeedNote } from "./seed";

const LINK_LIFETIME_SECONDS = 300;

/** Order of "My notes": what needs the author first, then newest upload. */
const STATUS_RANK: Record<NoteStatus, number> = { needs_review: 0, failed: 1, processing: 2, queued: 2, published: 3 };

function readable(noteId: number): SeedNote {
  const note = readableNotes().find((candidate) => candidate.id === noteId);
  // Missing and not-allowed look the same on purpose (see screen 11.1).
  if (!note) throw new ApiError(404, "note not found");
  return note;
}

function fallbackRelated(note: SeedNote) {
  return readableNotes()
    .filter((other) => other.id !== note.id && other.courseId === note.courseId && isListed(other))
    .filter((other) => other.topicIds.some((id) => note.topicIds.includes(id)))
    .slice(0, 3)
    .map((other) => ({ id: other.id, title: other.title }));
}

/** Placeholder body for sample notes that have no hand-written content. */
function genericContent(note: SeedNote): NoteDetail["content"] {
  const topic = topicById.get(note.topicIds[0] ?? -1)?.name ?? "this topic";
  const course = courseById.get(note.courseId)?.code ?? "the course";
  const overview =
    `These are lecture notes on ${note.title.toLowerCase()} from ${course}. They follow the order of the lecture: the main idea first, ` +
    `then the definitions we need, then one worked example. The notes belong to the ${topic} unit, so earlier notes in that unit are assumed.`;
  const terms =
    "Key terms are introduced in the order they came up in class. Where the board work skipped a step, the step is filled in here so the argument can be followed without the recording.";
  const example =
    "The example below is the one solved in lecture. Try it yourself before reading the solution, then compare each line. Questions that came up in class are answered at the end.";
  if (note.headings?.length) {
    return note.headings.flatMap((text, index) => [
      { type: "heading" as const, text: `${index + 1}. ${text}` },
      { type: "paragraph" as const, text: index === 0 ? overview : index === note.headings!.length - 1 ? example : terms },
    ]);
  }
  return [
    { type: "heading", text: "1. Overview" },
    { type: "paragraph", text: overview },
    { type: "paragraph", text: terms },
    { type: "heading", text: "2. Worked example" },
    { type: "paragraph", text: example },
  ];
}

function toDetail(note: SeedNote): NoteDetail {
  const course = courseById.get(note.courseId);
  const related = (note.relatedIds ?? [])
    .map((id) => notes.find((candidate) => candidate.id === id))
    .filter((candidate): candidate is SeedNote => candidate !== undefined)
    .map((candidate) => ({ id: candidate.id, title: candidate.title }));
  return {
    ...toSummary(note),
    courseTitle: course?.title ?? null,
    uploadedAt: note.createdAt,
    accessibility: {
      score: note.accessibilityScore ?? null,
      passed: note.accessibilityScore !== undefined ? note.accessibilityScore >= 0.8 : null,
      altTextVerified: true,
      checkedAt: note.createdAt,
    },
    content: note.content ?? genericContent(note),
    texSource: note.texSource ?? buildSampleTex(note.title, note.lectureDate),
    related: related.length > 0 ? related : fallbackRelated(note),
    isOwn: note.authorId === seed.ME,
  };
}

const blobUrls = new Map<string, string>();

export const notesApi: NotesApi = {
  listRecentNotes: (limit) =>
    call(() =>
      readableNotes()
        .filter((note) => isListed(note) && enrolledIds().includes(note.courseId))
        .sort((a, b) => (b.publishedAt ?? b.createdAt).localeCompare(a.publishedAt ?? a.createdAt))
        .slice(0, limit)
        .map(toSummary),
    ),

  listMyNotes: () =>
    call(() =>
      readableNotes()
        .filter((note) => note.authorId === seed.ME)
        .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || b.createdAt.localeCompare(a.createdAt))
        .map(toSummary),
    ),

  getNote: (noteId) => call(() => toDetail(readable(noteId))),

  getNoteFileLink: (noteId, format) =>
    call((): FileLink => {
      const note = readable(noteId);
      const key = `${noteId}:${format}`;
      const detail = toDetail(note);
      const byline = [userById.get(note.authorId)?.name, courseById.get(note.courseId)?.code, note.lectureDate].filter(Boolean).join(" · ");
      let url = blobUrls.get(key);
      if (!url) {
        const blob =
          format === "pdf"
            ? buildSamplePdf(note.title, byline, detail.content)
            : format === "html"
              ? buildSampleHtml(note.title, byline, detail.content)
              : new Blob([detail.texSource ?? ""], { type: "application/x-tex" });
        url = URL.createObjectURL(blob);
        blobUrls.set(key, url);
      }
      return { url, filename: `${slug(note.title)}.${format}`, expiresIn: LINK_LIFETIME_SECONDS };
    }),

  updateNote: (noteId, patch) =>
    call(() => {
      const note = ownNote(noteId);
      if (patch.title !== undefined) note.title = patch.title;
      if (patch.lectureDate !== undefined && patch.lectureDate !== null) note.lectureDate = patch.lectureDate;
      if (patch.visibility !== undefined) note.visibility = patch.visibility;
      if (patch.topicIds !== undefined) note.topicIds = patch.topicIds;
      if (patch.tags !== undefined) note.tags = patch.tags;
      return toDetail(note);
    }),

  deleteNote: (noteId) =>
    call(() => {
      const note = ownNote(noteId);
      notes.splice(notes.indexOf(note), 1);
    }),
};
