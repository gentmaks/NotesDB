import type {
  Course,
  CourseDetail,
  CourseNotesQuery,
  DisplayPreferences,
  FigurePatch,
  FileLink,
  NewNoteInput,
  NoteDetail,
  NoteFormat,
  NotePatch,
  NoteSummary,
  Page,
  ProcessingStatus,
  ProblemReport,
  PublishInput,
  ReviewDraft,
  SearchQuery,
  SearchResults,
  StagedFile,
  UploadOptions,
  User,
} from "./types";

/**
 * Every operation the student-side UI needs from a server.
 *
 * Two implementations exist: ./mock (sample data in memory) and ./http (the
 * FastAPI backend). Pages never call fetch themselves; they use the hooks in
 * ./hooks.ts, which call whichever implementation <ApiProvider> was given.
 * Adding a backend endpoint therefore means filling in one method in
 * ./http/httpApi.ts and nothing else.
 */

export interface SessionApi {
  /** The signed-in person. Rejects with ApiError 401 when nobody is signed in. */
  getCurrentUser(): Promise<User>;
  /**
   * Start sign-in with the person's Colby account (Google, then Okta).
   * `returnTo` is the in-app path to come back to. With the real backend this
   * leaves the app for Colby's sign-in pages; it rejects with 403 (message =
   * the email used) for a non-Colby account, and anything else when sign-in
   * did not finish.
   */
  signIn(returnTo?: string): Promise<void>;
  signOut(): Promise<void>;
  /** Save display preferences (first-time setup and Settings). */
  updatePreferences(patch: Partial<DisplayPreferences>): Promise<User>;
}

/** First-time setup (2.1 to 2.5) and the accessibility training everyone completes before uploading. */
export interface SetupApi {
  /** Mark one training module as finished. Finishing the last one unlocks uploading. */
  completeTrainingModule(moduleId: string): Promise<User>;
  /** The person has been through first-time setup and is not sent there again. */
  completeSetup(): Promise<User>;
}

export interface CoursesApi {
  /** Courses the person is enrolled in (or owns). */
  listCourses(): Promise<Course[]>;
  /** One course with its topic tree and tags. 403 when not enrolled, 404 when missing. */
  getCourse(courseId: number): Promise<CourseDetail>;
  /** Notes in a course the person may read, filtered and sorted. */
  listCourseNotes(courseId: number, query?: CourseNotesQuery): Promise<Page<NoteSummary>>;
}

export interface NotesApi {
  /** Newest notes across the person's courses ("New in your courses"). */
  listRecentNotes(limit: number): Promise<NoteSummary[]>;
  /** Everything the person has uploaded, in any state. Notes needing review come first. */
  listMyNotes(): Promise<NoteSummary[]>;
  /** One note with content. 404 when missing or not visible to this person. */
  getNote(noteId: number): Promise<NoteDetail>;
  /** A short-lived link to the note in one format, for the PDF tab and Download. */
  getNoteFileLink(noteId: number, format: NoteFormat): Promise<FileLink>;
  /** Author only: change details or who can see the note. */
  updateNote(noteId: number, patch: NotePatch): Promise<NoteDetail>;
  /** Author only: remove the note and its files for everyone. */
  deleteNote(noteId: number): Promise<void>;
}

export interface UploadApi {
  /** Step 1 (6.1, 6.2): send one file. Resolves once the server has received and checked it. */
  uploadFile(file: File, options: UploadOptions): Promise<StagedFile>;
  /** Step 2 (6.3): create the note from the uploaded files and start processing. */
  createNote(input: NewNoteInput): Promise<NoteSummary>;
  /** Author only: swap a note's files for new ones. The note is processed and reviewed again. */
  replaceNoteFiles(noteId: number, fileIds: string[]): Promise<NoteSummary>;
}

/** Author only: what happens between upload and publication (7.1 to 7.6). */
export interface ReviewApi {
  /** Where processing stands. The page asks again every few seconds until the note leaves "processing". */
  getProcessingStatus(noteId: number): Promise<ProcessingStatus>;
  /** Run processing again after a failure. */
  retryProcessing(noteId: number): Promise<ProcessingStatus>;
  /** The transcription, figures, suggested topics and accessibility report waiting for the author. */
  getReview(noteId: number): Promise<ReviewDraft>;
  /** Save edited LaTeX. The server compiles it and returns the new preview and any compile errors. */
  saveTranscription(noteId: number, texSource: string): Promise<ReviewDraft>;
  /** Change a figure's alt text, mark it verified, or mark it decorative. */
  updateFigure(noteId: number, figureId: number, patch: FigurePatch): Promise<ReviewDraft>;
  /** Finish the review: the note goes live with these topics and this audience. */
  publishNote(noteId: number, input: PublishInput): Promise<NoteSummary>;
}

export interface SearchApi {
  /** Full-text search over the notes the person may read, with filter counts. */
  searchNotes(query: SearchQuery): Promise<SearchResults>;
}

export interface HelpApi {
  /** Send a problem report from the Help page, optionally about one note. */
  reportProblem(report: ProblemReport): Promise<void>;
}

export interface NotesDbApi extends SessionApi, SetupApi, CoursesApi, NotesApi, UploadApi, ReviewApi, SearchApi, HelpApi {
  /** Human-readable name for logs and the developer screen list. */
  readonly kind: "mock" | "http";
}
