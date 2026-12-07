/**
 * Wire types: the exact JSON the FastAPI backend sends and accepts today.
 *
 * These are copied field for field from the Pydantic models in
 * backend/app/api.py. Keep them in step with that file. Nothing outside
 * src/api/http/ should import from here; the rest of the app uses the
 * camelCase models in ./types.ts.
 */

export type WireRole = "student" | "professor" | "admin";
export type WireSourceType = "typeset" | "image_pipeline";
export type WireNoteStatus = "queued" | "processing" | "needs_review" | "published" | "failed";
export type WireVisibility = "private" | "course" | "public";
export type WireFileKind = "original_image" | "tex_source" | "compiled_pdf" | "accessible_html";
export type WireUploadState = "pending" | "verified" | "failed" | "expired";

/** GET /me */
export interface WireCurrentUser {
  id: number;
  name: string;
  email: string;
  role: WireRole;
}

/** GET /courses, POST /courses */
export interface WireCourseSummary {
  id: number;
  code: string;
  title: string;
  term: string;
  owner_professor_id: number;
}

/** GET /courses/{course_id}/notes, GET /notes/{note_id} */
export interface WireNote {
  id: number;
  author_id: number;
  course_id: number;
  title: string;
  /** ISO date (YYYY-MM-DD) or null. */
  lecture_date: string | null;
  source_type: WireSourceType;
  status: WireNoteStatus;
  visibility: WireVisibility;
  /** Only sent to the note's author, and only when status is "failed". */
  failure_message: string | null;
}

export interface WireNoteFile {
  id: number;
  note_id: number;
  kind: WireFileKind;
  original_filename: string;
  bucket: string;
  object_key: string;
  sha256: string;
  mime_type: string;
  size_bytes: number;
  upload_state: WireUploadState;
  upload_expires_at: string | null;
  upload_verified_at: string | null;
  upload_failure_reason: string | null;
}

/** POST /notes request body. */
export interface WireCreateNoteRequest {
  course_id: number;
  title: string;
  lecture_date?: string | null;
  source_type: WireSourceType;
  file: {
    kind: Exclude<WireFileKind, "accessible_html">;
    filename: string;
    mime_type: string;
    size_bytes: number;
    /** Lowercase hex SHA-256 of the file bytes. */
    sha256: string;
  };
}

export interface WireUploadTarget {
  url: string;
  headers: Record<string, string>;
  expires_in: number;
  expires_at: string;
}

/** POST /notes response (201). */
export interface WireCreateNoteResponse {
  note: WireNote;
  file: WireNoteFile;
  upload: WireUploadTarget;
}

/** POST /note-files/{file_id}/complete */
export interface WireCompleteUploadResponse {
  note: WireNote;
  file: WireNoteFile;
}

/** GET /note-files/{file_id}/download */
export interface WireNoteFileDownload {
  note: WireNote;
  file: WireNoteFile;
  download_url: string;
  expires_in: number;
}

/** POST /courses/{course_id}/enrollments, GET /courses/{course_id}/enrollments */
export interface WireEnrollment {
  user_id: number;
  course_id: number;
}

/** Every FastAPI error body: {"detail": "..."} (or a validation list for 422). */
export interface WireError {
  detail: string | Array<{ loc: Array<string | number>; msg: string; type: string }>;
}
