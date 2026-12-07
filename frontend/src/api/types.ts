/**
 * Domain models used by every page and component.
 *
 * They are camelCase versions of the backend's tables and API responses
 * (see ./wire.ts), plus a few display fields the screens need that the API
 * does not send yet. Each of those is marked "needs backend" and listed in
 * frontend/docs/backend-mapping.md. Optional display fields are `null` when
 * the server did not provide them, and the UI hides them gracefully.
 */

export type Role = "student" | "professor" | "admin";

/** notes.source_type */
export type SourceType = "typeset" | "image_pipeline";

/** notes.status */
export type NoteStatus = "queued" | "processing" | "needs_review" | "published" | "failed";

/** notes.visibility: private = only me, course = everyone in the course, public = anyone signed in at Colby. */
export type Visibility = "private" | "course" | "public";

/** note_files.kind */
export type FileKind = "original_image" | "tex_source" | "compiled_pdf" | "accessible_html";

/** The three ways a reader can open a note. */
export type NoteFormat = "html" | "pdf" | "tex";

export type TextSize = "default" | "large" | "larger";
/** "system" follows the device's own setting until the person chooses in NotesDB. */
export type Contrast = "system" | "standard" | "high";
/** "system" follows the device's own setting until the person chooses in NotesDB. */
export type MotionPreference = "system" | "reduce" | "full";

/** users.accessibility_preferences (jsonb). Needs backend: not exposed by any endpoint yet. */
export interface DisplayPreferences {
  textSize: TextSize;
  contrast: Contrast;
  defaultNoteFormat: NoteFormat;
  reduceMotion: MotionPreference;
}

export interface TrainingProgress {
  /** Ids of the modules the person has finished (see src/content/trainingModules.ts). */
  completedModuleIds: string[];
  totalModules: number;
  /** users.training_completed_at; null until every module is done. */
  completedAt: string | null;
}

/** GET /me, plus setup/training state that needs backend support. */
export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  /** Needs backend. */
  department: string | null;
  /** Needs backend. */
  classYear: string | null;
  /** False until first-time setup (2.1 to 2.5) has been completed. Needs backend. */
  setupComplete: boolean;
  preferences: DisplayPreferences;
  training: TrainingProgress;
}

/** GET /courses rows, plus display counts. */
export interface Course {
  id: number;
  code: string;
  title: string;
  term: string;
  ownerProfessorId: number;
  /** Needs backend: GET /courses returns only owner_professor_id. */
  professorName: string | null;
  /** Needs backend. */
  noteCount: number | null;
  /** Needs backend. Notes published in the last seven days. */
  newNotesThisWeek: number | null;
  /** Needs backend. */
  studentCount: number | null;
}

/** topics table. Topics are set by the professor; students only pick from them. */
export interface Topic {
  id: number;
  courseId: number;
  name: string;
  parentTopicId: number | null;
  /** Notes the current person may read under this topic, sub-topics included. */
  noteCount: number;
}

export interface TopicRef {
  id: number;
  name: string;
  /** Names from the root topic down to this one, e.g. ["SQL", "Joins"]. */
  path: string[];
}

/** One row in a note list. Built from GET /courses/{id}/notes rows plus joins the API does not send yet. */
export interface NoteSummary {
  id: number;
  title: string;
  authorId: number;
  /** Needs backend: note rows carry author_id only. */
  authorName: string | null;
  courseId: number;
  /** Needs backend (or join client-side with GET /courses). */
  courseCode: string | null;
  /** ISO date, YYYY-MM-DD. */
  lectureDate: string | null;
  sourceType: SourceType;
  status: NoteStatus;
  visibility: Visibility;
  /** Needs backend: note_topics join. First entry is the primary topic. */
  topics: TopicRef[];
  /** Needs backend: note_tags join. */
  tags: string[];
  /** Which formats can be opened. Needs backend: derive from verified note_files. */
  formats: NoteFormat[];
  /** ISO timestamp. Needs backend: notes.created_at is not in the response. */
  createdAt: string | null;
  /** Only for the author of a failed note. */
  failureMessage: string | null;
}

export interface AccessibilitySummary {
  /** notes.accessibility_score, 0 to 1. */
  score: number | null;
  passed: boolean | null;
  /** True once every figure's alt text is author_verified. */
  altTextVerified: boolean | null;
  checkedAt: string | null;
}

/** A figure inside a note (a note_files row of kind original_image, with alt text). */
export interface NoteFigure {
  id: number;
  label: string;
  caption: string;
  altText: string;
  altTextStatus: "missing" | "auto_draft" | "author_verified";
  /** Short-lived image URL, when the server provides one. */
  imageUrl: string | null;
}

/** One block of a note's accessible HTML, already split for rendering. */
export type NoteBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "equation"; mathml: string; spoken: string }
  | { type: "figure"; figureId: number; label: string; caption: string; altText: string; imageUrl: string | null };

/** Everything the note reader shows. */
export interface NoteDetail extends NoteSummary {
  courseTitle: string | null;
  uploadedAt: string | null;
  accessibility: AccessibilitySummary;
  /** Accessible HTML content, split into blocks. Needs backend. */
  content: NoteBlock[];
  /** LaTeX source for the "LaTeX source" tab. Needs backend. */
  texSource: string | null;
  related: Array<{ id: number; title: string }>;
  /** True when the current person wrote the note (author bar, edit, delete). */
  isOwn: boolean;
}

/** A short-lived link to one of a note's files (GET /note-files/{file_id}/download). */
export interface FileLink {
  url: string;
  filename: string;
  /** Seconds until the link stops working; ask for a new one after that. */
  expiresIn: number;
}

/** What the author can change after upload (owner bar on the note page, screen 6.3). */
export interface NotePatch {
  title?: string;
  lectureDate?: string | null;
  visibility?: Visibility;
  topicIds?: number[];
  tags?: string[];
}

export type NoteSort = "newest" | "oldest" | "title";

export interface CourseNotesQuery {
  /** Topic id; includes its sub-topics. */
  topicId?: number;
  /** Search text, kept inside this course. */
  q?: string;
  tag?: string;
  authorId?: number;
  format?: NoteFormat;
  /** Only lectures on or after this ISO date. */
  since?: string;
  sort?: NoteSort;
  /** How many rows to return, counted from the first. */
  limit?: number;
}

export interface Page<T> {
  items: T[];
  /** Total matches, of which `items` is the first slice. */
  total: number;
}

/** GET /courses/{id} with everything the course page header and sidebar show. */
export interface CourseDetail extends Course {
  topics: Topic[];
  /** Tags used by notes in this course. */
  tags: string[];
  /** People with at least one readable note in the course, for the Author filter. */
  authors: Array<{ id: number; name: string }>;
}

/** A file the server has received and checked, waiting to be attached to a note. */
export interface StagedFile {
  id: string;
  filename: string;
  sizeBytes: number;
}

/** Everything screen 6.3 collects, plus the files from 6.1 in page order. */
export interface NewNoteInput {
  courseId: number;
  title: string;
  /** ISO date, YYYY-MM-DD. */
  lectureDate: string | null;
  sourceType: SourceType;
  topicIds: number[];
  tags: string[];
  visibility: Visibility;
  fileIds: string[];
}

export interface UploadOptions {
  sourceType: SourceType;
  /** Called with 0 to 1 as bytes are sent. */
  onProgress?: (fraction: number) => void;
  /** Aborting cancels the transfer (the person pressed Remove). */
  signal?: AbortSignal;
}

/* ---- Processing and review (screens 7.1 to 7.6) ---- */

/** The stages a new upload goes through, in order (processing_jobs.stage, grouped for display). */
export type ProcessingStepId = "received" | "transcription" | "compile" | "topics" | "accessibility";

export interface ProcessingStep {
  id: ProcessingStepId;
  label: string;
  /** A short extra line such as "Page 2 of 2", when there is one. */
  detail: string | null;
  state: "done" | "active" | "waiting" | "failed";
}

/** Why processing stopped (7.5), in words a student can act on. Never a raw error code. */
export interface ProcessingFailure {
  title: string;
  detail: string;
  /** Line of the LaTeX source to open, when the problem is in the source. */
  line: number | null;
}

/** What 7.1 shows while a note is being processed. Polled until the note leaves "processing". */
export interface ProcessingStatus {
  note: NoteSummary;
  steps: ProcessingStep[];
  failure: ProcessingFailure | null;
}

/** A rectangle on a page photo, in fractions (0 to 1) of the photo's width and height. */
export interface PhotoRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One of the photos the note was transcribed from. */
export interface ReviewPage {
  number: number;
  /** Short-lived URL of the original photo; null when it cannot be shown. */
  imageUrl: string | null;
}

/** One block of the transcription preview, tied back to the LaTeX source and the photo. */
export interface ReviewBlock {
  id: string;
  block: NoteBlock;
  /** First line of this block in the LaTeX source, counted from 1. */
  texLine: number;
  /** Set when the transcription was unsure and the author should look. */
  flag: {
    /** What we were unsure about, e.g. "we were not sure about the subscript." */
    message: string;
    page: number;
    region: PhotoRegion | null;
  } | null;
}

export interface CompileError {
  line: number;
  message: string;
}

/** A figure waiting for its alt text to be checked (7.3). */
export interface ReviewFigure {
  id: number;
  label: string;
  imageUrl: string | null;
  altText: string;
  /** note_files.alt_text_status */
  status: "missing" | "auto_draft" | "author_verified";
  /** Decorative figures carry no information; screen readers skip them and they need no alt text. */
  decorative: boolean;
}

export interface FigurePatch {
  altText?: string;
  verified?: boolean;
  decorative?: boolean;
}

export interface ReviewTopic extends TopicRef {
  /** True when topic tagging proposed it and the author has not confirmed it yet. */
  suggested: boolean;
}

export interface AccessibilityCheck {
  label: string;
  result: "passed" | "review" | "failed";
}

/** notes.accessibility_report, shaped for the card on 7.4. */
export interface AccessibilityReport {
  /** 0 to 1. */
  score: number;
  /** False when the check failed outright; publishing is then not offered. */
  passed: boolean;
  summary: string;
  checks: AccessibilityCheck[];
}

/** Everything the three review steps (7.2 to 7.4) show for one note. */
export interface ReviewDraft {
  note: NoteSummary;
  pages: ReviewPage[];
  blocks: ReviewBlock[];
  texSource: string;
  compileErrors: CompileError[];
  figures: ReviewFigure[];
  topics: ReviewTopic[];
  accessibility: AccessibilityReport;
}

export interface PublishInput {
  topicIds: number[];
  visibility: Visibility;
}

/* ---- Search (screens 9.1, 9.2) ---- */

export type SearchSort = "relevance" | "newest" | "oldest";

export interface SearchQuery {
  /** What the person typed. Every word must appear in the title, text, topics, tags or author. */
  q: string;
  /** Limit to these courses. Empty means every course the person is in, plus public notes. */
  courseIds?: number[];
  /** Topic names (topics from different courses with the same name are one filter). */
  topics?: string[];
  formats?: NoteFormat[];
  sources?: SourceType[];
  /** Lecture date range, ISO dates, inclusive. */
  from?: string;
  to?: string;
  /** Only notes shared with all of Colby (used when the person has no courses yet). */
  publicOnly?: boolean;
  sort?: SearchSort;
  /** How many results to return, counted from the first. */
  limit?: number;
}

/** A piece of an excerpt. Pieces with `match` are the words that matched and are shown in bold. */
export interface ExcerptPart {
  text: string;
  match: boolean;
}

export interface SearchHit {
  note: NoteSummary;
  /** A sentence or two around the first match; empty when only the title matched. */
  excerpt: ExcerptPart[];
}

/** One checkbox in the filter column, with how many results it would give. */
export interface Facet {
  value: string;
  label: string;
  count: number;
}

export interface SearchResults extends Page<SearchHit> {
  facets: {
    courses: Facet[];
    topics: Facet[];
    formats: Facet[];
    sources: Facet[];
  };
  /** A corrected spelling of the query, offered when nothing matched ("Did you mean ...?"). */
  suggestion: string | null;
}

/** A problem report sent from the Help page. Needs backend. */
export interface ProblemReport {
  /** The note the report is about, when it was opened from a note. */
  noteId: number | null;
  message: string;
}
