import type { NoteStatus, NoteSummary, SourceType, Visibility } from "../api/types";

/** Words shown for notes.status. */
export function statusLabel(status: NoteStatus): string {
  switch (status) {
    case "queued":
    case "processing":
      return "Processing";
    case "needs_review":
      return "Needs review";
    case "published":
      return "Published";
    case "failed":
      return "Failed";
  }
}

/** Words shown for notes.visibility. */
export function visibilityLabel(visibility: Visibility): string {
  switch (visibility) {
    case "private":
      return "Private";
    case "course":
      return "Course";
    case "public":
      return "Public";
  }
}

/** Words shown for notes.source_type. */
export function sourceLabel(source: SourceType): string {
  return source === "image_pipeline" ? "Handwritten, transcribed" : "Typeset";
}

/** Short source word for list rows: "Handwritten" or "Typeset". */
export function sourceShort(source: SourceType): string {
  return source === "image_pipeline" ? "Handwritten" : "Typeset";
}

/** Who can see a note, as shown in "My notes". */
export function audienceLabel(note: Pick<NoteSummary, "status" | "visibility" | "courseCode">): string {
  if (note.status !== "published") return "Not visible yet";
  if (note.visibility === "private") return "Only me";
  if (note.visibility === "public") return "Everyone at Colby";
  return `Everyone in ${note.courseCode ?? "the course"}`;
}

/** The second sentence of the author bar on a note. */
export function audienceSentence(note: Pick<NoteSummary, "status" | "visibility">, courseCode: string): string {
  if (note.status !== "published") return "It is not visible to anyone else yet.";
  if (note.visibility === "private") return "It is visible only to you.";
  if (note.visibility === "public") return "It is visible to anyone signed in at Colby.";
  return `It is visible to everyone in ${courseCode}.`;
}

/** The three visibility options, in the words used across upload and review. */
export function visibilityChoices(courseCode: string): Array<{ value: Visibility; label: string; hint: string }> {
  return [
    { value: "course", label: "Course", hint: `Everyone in ${courseCode}` },
    { value: "public", label: "Public", hint: "Anyone signed in at Colby" },
    { value: "private", label: "Private", hint: "Only me" },
  ];
}
