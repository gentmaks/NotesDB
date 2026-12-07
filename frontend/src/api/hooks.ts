import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "./ApiProvider";
import type {
  CourseNotesQuery,
  DisplayPreferences,
  FigurePatch,
  NewNoteInput,
  NoteFormat,
  NotePatch,
  ProblemReport,
  ProcessingStatus,
  PublishInput,
  ReviewDraft,
  SearchQuery,
  User,
} from "./types";

/**
 * Data hooks. Every page reads and writes through these, so loading, error
 * and caching behave the same everywhere and no page knows which API
 * implementation is behind them.
 */

export const queryKeys = {
  me: ["me"] as const,
  courses: ["courses"] as const,
  course: (courseId: number) => ["courses", courseId] as const,
  courseNotes: (courseId: number, query: CourseNotesQuery) => ["courses", courseId, "notes", query] as const,
  recentNotes: (limit: number) => ["notes", "recent", limit] as const,
  myNotes: ["notes", "mine"] as const,
  note: (noteId: number) => ["notes", noteId] as const,
  noteFile: (noteId: number, format: NoteFormat) => ["notes", noteId, "file", format] as const,
  processing: (noteId: number) => ["notes", noteId, "processing"] as const,
  review: (noteId: number) => ["notes", noteId, "review"] as const,
  search: (query: SearchQuery) => ["notes", "search", query] as const,
};

export function useCurrentUser() {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.me, queryFn: () => api.getCurrentUser() });
}

export function useSignIn() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (returnTo?: string) => api.signIn(returnTo),
    onSuccess: () => queryClient.resetQueries(),
  });
}

export function useSignOut() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.signOut(),
    onSuccess: () => queryClient.clear(),
  });
}

export function useCompleteTrainingModule() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (moduleId: string) => api.completeTrainingModule(moduleId),
    onSuccess: (user) => queryClient.setQueryData<User>(queryKeys.me, user),
  });
}

export function useCompleteSetup() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.completeSetup(),
    onSuccess: (user) => queryClient.setQueryData<User>(queryKeys.me, user),
  });
}

export function useReportProblem() {
  const api = useApi();
  return useMutation({ mutationFn: (report: ProblemReport) => api.reportProblem(report) });
}

export function useCourses() {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.courses, queryFn: () => api.listCourses() });
}

export function useCourse(courseId: number, enabled = true) {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.course(courseId), queryFn: () => api.getCourse(courseId), enabled });
}

export function useCourseNotes(courseId: number, query: CourseNotesQuery) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.courseNotes(courseId, query),
    queryFn: () => api.listCourseNotes(courseId, query),
    placeholderData: keepPreviousData,
  });
}

export function useRecentNotes(limit: number) {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.recentNotes(limit), queryFn: () => api.listRecentNotes(limit) });
}

export function useNote(noteId: number, enabled = true) {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.note(noteId), queryFn: () => api.getNote(noteId), enabled });
}

export function useMyNotes() {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.myNotes, queryFn: () => api.listMyNotes() });
}

/**
 * A short-lived link to one of the note's files. It is requested again a
 * little before it expires, so a note left open keeps working.
 */
export function useNoteFileLink(noteId: number, format: NoteFormat, enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.noteFile(noteId, format),
    queryFn: () => api.getNoteFileLink(noteId, format),
    enabled,
    staleTime: 60_000,
    refetchInterval: (query) => (query.state.data ? Math.max(30, query.state.data.expiresIn - 30) * 1000 : false),
  });
}

/**
 * Changes to a note touch every list it appears in, so all note and course
 * data is refreshed. `exceptNoteId` leaves one note's own queries alone: after
 * deleting or publishing it, the page still on screen must not ask for it
 * again (the answer would be "not found") before the app has moved on.
 */
function useInvalidateNotes(exceptNoteId?: number) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["notes"],
        predicate: (query) => exceptNoteId === undefined || query.queryKey[1] !== exceptNoteId,
      }),
      queryClient.invalidateQueries({ queryKey: queryKeys.courses }),
    ]);
}

export function useUpdateNote(noteId: number) {
  const api = useApi();
  const invalidate = useInvalidateNotes();
  return useMutation({ mutationFn: (patch: NotePatch) => api.updateNote(noteId, patch), onSuccess: invalidate });
}

export function useDeleteNote(noteId: number) {
  const api = useApi();
  const invalidate = useInvalidateNotes(noteId);
  return useMutation({
    mutationFn: () => api.deleteNote(noteId),
    // Not awaited, so the caller can leave the page straight away.
    onSuccess: () => void invalidate(),
  });
}

/** Saves display preferences. The screen updates at once and rolls back if saving fails. */
export function useUpdatePreferences() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<DisplayPreferences>) => api.updatePreferences(patch),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.me });
      const previous = queryClient.getQueryData<User>(queryKeys.me);
      if (previous) queryClient.setQueryData<User>(queryKeys.me, { ...previous, preferences: { ...previous.preferences, ...patch } });
      return { previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.me, context.previous);
    },
    onSuccess: (user) => queryClient.setQueryData(queryKeys.me, user),
  });
}

export function useCreateNote() {
  const api = useApi();
  const invalidate = useInvalidateNotes();
  return useMutation({ mutationFn: (input: NewNoteInput) => api.createNote(input), onSuccess: invalidate });
}

export function useReplaceNoteFiles(noteId: number) {
  const api = useApi();
  const invalidate = useInvalidateNotes();
  return useMutation({ mutationFn: (fileIds: string[]) => api.replaceNoteFiles(noteId, fileIds), onSuccess: invalidate });
}

/** How often the processing page asks for news while a note is being processed. */
const PROCESSING_POLL_MS = 2000;

/** Where processing stands (7.1). Keeps itself up to date until the note leaves "processing". */
export function useProcessingStatus(noteId: number) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.processing(noteId),
    queryFn: () => api.getProcessingStatus(noteId),
    staleTime: 0,
    refetchInterval: (query) => {
      const status = query.state.data?.note.status;
      return status === "processing" || status === "queued" ? PROCESSING_POLL_MS : false;
    },
  });
}

export function useRetryProcessing(noteId: number) {
  const api = useApi();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateNotes();
  return useMutation({
    mutationFn: () => api.retryProcessing(noteId),
    onSuccess: async (status) => {
      await invalidate();
      queryClient.setQueryData<ProcessingStatus>(queryKeys.processing(noteId), status);
    },
  });
}

/** The author's review draft (7.2 to 7.4). */
export function useReview(noteId: number) {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.review(noteId), queryFn: () => api.getReview(noteId), staleTime: 0 });
}

/** Review changes return the whole updated draft, which replaces the cached one. */
function useReviewMutation<TInput>(noteId: number, mutationFn: (input: TInput) => Promise<ReviewDraft>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (draft) => {
      queryClient.setQueryData<ReviewDraft>(queryKeys.review(noteId), draft);
      // The note may have left "failed", which the lists show.
      void queryClient.invalidateQueries({ queryKey: queryKeys.myNotes });
      void queryClient.invalidateQueries({ queryKey: queryKeys.processing(noteId) });
    },
  });
}

export function useSaveTranscription(noteId: number) {
  const api = useApi();
  return useReviewMutation(noteId, (texSource: string) => api.saveTranscription(noteId, texSource));
}

export function useUpdateFigure(noteId: number) {
  const api = useApi();
  return useReviewMutation(noteId, ({ figureId, patch }: { figureId: number; patch: FigurePatch }) => api.updateFigure(noteId, figureId, patch));
}

export function usePublishNote(noteId: number) {
  const api = useApi();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateNotes(noteId);
  return useMutation({
    mutationFn: (input: PublishInput) => api.publishNote(noteId, input),
    onSuccess: () => {
      // The note itself is read fresh by the "published" page; its review draft no longer exists.
      queryClient.removeQueries({ queryKey: queryKeys.note(noteId), exact: true });
      void invalidate();
    },
  });
}

/** Search results with filter counts. The previous results stay on screen while new ones load. */
export function useSearch(query: SearchQuery) {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.search(query), queryFn: () => api.searchNotes(query), placeholderData: keepPreviousData });
}
