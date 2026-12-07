import type { NotesDbApi } from "../client";
import { NotImplementedError } from "../errors";
import { extensionOf, mimeTypeFor } from "../../lib/uploadRules";
import { ApiError } from "../errors";
import type { CourseDetail, NoteDetail, NoteSummary, Page, ProcessingFailure, ProcessingStatus, ProcessingStep, StagedFile } from "../types";
import type {
  WireCompleteUploadResponse,
  WireCourseSummary,
  WireCreateNoteRequest,
  WireCreateNoteResponse,
  WireCurrentUser,
  WireNote,
} from "../wire";
import { saveLocalPreferences, saveLocalSetupComplete, saveLocalTrainingModule } from "./localProfile";
import { toCourse, toNoteSummary, toUser } from "./mappers";
import { request } from "./request";

/**
 * The real backend (backend/app/api.py).
 *
 * Methods that map to an existing route call it. Methods the backend cannot
 * serve yet throw NotImplementedError naming the route the frontend expects;
 * frontend/docs/backend-mapping.md has the full list with request and
 * response shapes. Fill these in one at a time as endpoints land.
 */
/** Lowercase hex SHA-256 of a file, as POST /notes requires. */
async function sha256Hex(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * The processing steps, as far as the note's status alone can tell: everything
 * is waiting while queued, the first working stage is active while processing,
 * and everything is done afterwards.
 */
function coarseSteps(note: NoteSummary): ProcessingStep[] {
  const transcribes = note.sourceType === "image_pipeline";
  const labels: Array<[ProcessingStep["id"], string]> = [
    ["received", "Files received"],
    ...(transcribes ? ([["transcription", "Transcribing handwriting to LaTeX"]] as Array<[ProcessingStep["id"], string]>) : []),
    ["compile", "Compiling PDF and web page"],
    ["topics", "Suggesting topics"],
    ["accessibility", "Accessibility check"],
  ];
  return labels.map(([id, label], index) => {
    let state: ProcessingStep["state"] = "waiting";
    if (index === 0 || note.status === "needs_review" || note.status === "published") state = "done";
    else if (note.status === "processing" && index === 1) state = "active";
    return { id, label, detail: null, state };
  });
}

/**
 * What belongs in a course's list: finished notes shared with the course or
 * with Colby. The backend's read policy does not look at a note's status yet,
 * so the author's own unfinished and private notes are left out here; they
 * live under "My notes".
 */
function isListed(note: NoteSummary): boolean {
  return note.status === "published" && note.visibility !== "private";
}

function coarseFailure(note: NoteSummary): ProcessingFailure | null {
  if (note.status !== "failed") return null;
  return {
    title: "Processing stopped before it finished",
    detail: note.failureMessage ?? "Something went wrong on our side while processing this note.",
    line: null,
  };
}

export function createHttpApi(): NotesDbApi {
  async function courseRows(): Promise<WireCourseSummary[]> {
    return request<WireCourseSummary[]>("/courses");
  }

  /**
   * The backend creates a note and its upload target in one call, and needs
   * the course and title first. So files chosen in step 1 wait here (already
   * hashed) and are sent when step 2 calls createNote.
   */
  const waiting = new Map<string, { file: File; sha256: string }>();

  return {
    kind: "http",

    // GET /me
    getCurrentUser: async () => toUser(await request<WireCurrentUser>("/me")),

    // Needs backend: production sign-in (Google, then Colby Okta) is not chosen yet.
    // Once GET /auth/login exists this becomes a full-page redirect:
    //   window.location.assign(`${API_BASE_URL}/auth/login?return_to=${encodeURIComponent(returnTo ?? "/")}`)
    signIn: async () => {
      throw new NotImplementedError("GET /auth/login");
    },
    signOut: async () => {
      throw new NotImplementedError("POST /auth/logout");
    },

    // Needs backend: PATCH /me/preferences. Kept in this browser until then.
    updatePreferences: async (patch) => {
      saveLocalPreferences(patch);
      return toUser(await request<WireCurrentUser>("/me"));
    },

    // Needs backend: POST /me/training/{module_id}. Kept in this browser until then.
    completeTrainingModule: async (moduleId) => {
      saveLocalTrainingModule(moduleId);
      return toUser(await request<WireCurrentUser>("/me"));
    },

    // Needs backend: POST /me/setup-complete. Kept in this browser until then.
    completeSetup: async () => {
      saveLocalSetupComplete();
      return toUser(await request<WireCurrentUser>("/me"));
    },

    // Needs backend.
    reportProblem: async () => {
      throw new NotImplementedError("POST /problem-reports");
    },

    // GET /courses
    listCourses: async () => (await courseRows()).map(toCourse),

    // There is no GET /courses/{id}; find the course in the list. Topics and
    // tags need new endpoints, so the sidebar is empty until they exist.
    getCourse: async (courseId): Promise<CourseDetail> => {
      const rows = await courseRows();
      const row = rows.find((course) => course.id === courseId);
      if (!row) {
        // Raises the backend's own 403 or 404 for this course.
        await request<WireNote[]>(`/courses/${courseId}/notes`);
        throw new NotImplementedError("GET /courses/{course_id}");
      }
      return { ...toCourse(row), topics: [], tags: [], authors: [] };
    },

    // GET /courses/{course_id}/notes returns every visible note, newest first.
    // Filtering, search and paging happen here until the API supports them.
    listCourseNotes: async (courseId, query = {}): Promise<Page<NoteSummary>> => {
      const [rows, courses] = await Promise.all([request<WireNote[]>(`/courses/${courseId}/notes`), courseRows()]);
      const code = courses.find((course) => course.id === courseId)?.code ?? null;
      let items = rows.map((row) => toNoteSummary(row, code)).filter(isListed);
      const q = query.q?.trim().toLowerCase();
      if (q) items = items.filter((note) => note.title.toLowerCase().includes(q));
      if (query.since) items = items.filter((note) => (note.lectureDate ?? "") >= query.since!);
      if (query.sort === "title") items = [...items].sort((a, b) => a.title.localeCompare(b.title));
      if (query.sort === "oldest") items = [...items].reverse();
      const total = items.length;
      return { items: items.slice(0, query.limit ?? total), total };
    },

    // Needs backend: a cross-course feed. Built here from each course's list.
    listRecentNotes: async (limit) => {
      const courses = await courseRows();
      const lists = await Promise.all(
        courses.map(async (course) =>
          (await request<WireNote[]>(`/courses/${course.id}/notes`)).map((row) => toNoteSummary(row, course.code)).filter(isListed),
        ),
      );
      // Note ids grow with creation time, so the highest ids are the newest.
      return lists
        .flat()
        .sort((a, b) => b.id - a.id)
        .slice(0, limit);
    },

    // GET /notes/{note_id} returns metadata only. Content, files, topics and
    // the accessibility report need new endpoints.
    getNote: async (noteId): Promise<NoteDetail> => {
      const [row, user, courses] = await Promise.all([
        request<WireNote>(`/notes/${noteId}`),
        request<WireCurrentUser>("/me"),
        courseRows(),
      ]);
      const course = courses.find((candidate) => candidate.id === row.course_id);
      return {
        ...toNoteSummary(row, course?.code ?? null),
        courseTitle: course?.title ?? null,
        uploadedAt: null,
        accessibility: { score: null, passed: null, altTextVerified: null, checkedAt: null },
        content: [],
        texSource: null,
        related: [],
        isOwn: row.author_id === user.id,
      };
    },

    // Needs backend: a list of the person's own notes in every state.
    listMyNotes: async () => {
      throw new NotImplementedError("GET /me/notes");
    },

    // GET /note-files/{file_id}/download exists, but nothing tells the client
    // which file ids a note has. Needs backend: files on GET /notes/{note_id}.
    getNoteFileLink: async () => {
      throw new NotImplementedError("GET /notes/{note_id}/files/{format}");
    },

    // Needs backend.
    updateNote: async () => {
      throw new NotImplementedError("PATCH /notes/{note_id}");
    },
    deleteNote: async () => {
      throw new NotImplementedError("DELETE /notes/{note_id}");
    },

    uploadFile: async (file, { onProgress }): Promise<StagedFile> => {
      const sha256 = await sha256Hex(file);
      const id = crypto.randomUUID();
      waiting.set(id, { file, sha256 });
      onProgress?.(1);
      return { id, filename: file.name, sizeBytes: file.size };
    },

    // POST /notes, PUT to the presigned URL, then POST /note-files/{file_id}/complete.
    // Needs backend: POST /notes takes one file and no topics, tags or
    // visibility, so only the first file and the basic details are sent.
    createNote: async (input) => {
      const first = waiting.get(input.fileIds[0] ?? "");
      if (!first) throw new ApiError(422, "Add at least one file before continuing.");
      const { file, sha256 } = first;
      const kind =
        input.sourceType === "image_pipeline" ? "original_image" : extensionOf(file.name) === "pdf" ? "compiled_pdf" : "tex_source";
      const body: WireCreateNoteRequest = {
        course_id: input.courseId,
        title: input.title,
        lecture_date: input.lectureDate,
        source_type: input.sourceType,
        file: { kind, filename: file.name, mime_type: mimeTypeFor(file.name), size_bytes: file.size, sha256 },
      };
      const created = await request<WireCreateNoteResponse>("/notes", { method: "POST", body });
      const put = await fetch(created.upload.url, { method: "PUT", headers: created.upload.headers, body: file }).catch(() => null);
      if (!put?.ok) throw new ApiError(put?.status ?? 0, "The file could not be sent to storage.");
      const done = await request<WireCompleteUploadResponse>(`/note-files/${created.file.id}/complete`, { method: "POST" });
      input.fileIds.forEach((id) => waiting.delete(id));
      return toNoteSummary(done.note);
    },

    // Needs backend.
    replaceNoteFiles: async () => {
      throw new NotImplementedError("PUT /notes/{note_id}/files");
    },

    // GET /notes/{note_id} gives the overall status only. Needs backend: the
    // note's processing_jobs rows, so each stage can be shown on its own.
    getProcessingStatus: async (noteId): Promise<ProcessingStatus> => {
      const [row, courses] = await Promise.all([request<WireNote>(`/notes/${noteId}`), courseRows()]);
      const note = toNoteSummary(row, courses.find((course) => course.id === row.course_id)?.code ?? null);
      return { note, steps: coarseSteps(note), failure: coarseFailure(note) };
    },

    // Needs backend.
    retryProcessing: async () => {
      throw new NotImplementedError("POST /notes/{note_id}/retry");
    },
    getReview: async () => {
      throw new NotImplementedError("GET /notes/{note_id}/review");
    },
    saveTranscription: async () => {
      throw new NotImplementedError("PUT /notes/{note_id}/tex-source");
    },
    updateFigure: async () => {
      throw new NotImplementedError("PATCH /note-files/{file_id}");
    },
    publishNote: async () => {
      throw new NotImplementedError("POST /notes/{note_id}/publish");
    },

    // Needs backend: full-text search with filter counts.
    searchNotes: async () => {
      throw new NotImplementedError("GET /search");
    },
  };
}
