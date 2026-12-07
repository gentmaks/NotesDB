/**
 * The mock API's in-memory "database": the seed rows plus the helpers every
 * group of mock methods shares. Changes (a deleted note, a new upload) live
 * for the page load only; reloading the page restores the sample data.
 */
import { TRAINING_MODULE_IDS } from "../../content/trainingModules";
import { ApiError } from "../errors";
import type { Course, NoteSummary, TopicRef, User } from "../types";
import * as seed from "./seed";
import type { SeedNote, SeedTopic } from "./seed";
import { getMockState } from "./state";

const BASE_LATENCY_MS = 60;

export function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

/**
 * Simulates the network: a short delay, plus the scenario switches.
 * `steady` calls ignore the "failing" and "delay" switches, so those
 * scenarios show the page states drawn in Figma (top bar present).
 */
export async function call<T>(work: () => T, { needsSession = true, steady = false }: { needsSession?: boolean; steady?: boolean } = {}): Promise<T> {
  const state = getMockState();
  await sleep(BASE_LATENCY_MS + (steady ? 0 : state.delayMs));
  if (state.failing && !steady) throw new ApiError(500, "The server could not complete the request.", "7F3A-2291");
  if (needsSession && state.signedOut) throw new ApiError(401, "Not signed in.");
  return work();
}

/** Mutable copy of the notes table. */
export const notes: SeedNote[] = seed.notes.map((note) => ({ ...note }));

export const userById = new Map(seed.users.map((u) => [u.id, u]));
export const topicById = new Map(seed.topics.map((t) => [t.id, t]));
export const courseById = new Map(seed.courses.map((c) => [c.id, c]));

export function topicPath(topic: SeedTopic): string[] {
  const parent = topic.parentTopicId ? topicById.get(topic.parentTopicId) : undefined;
  return parent ? [...topicPath(parent), topic.name] : [topic.name];
}

export function topicRef(id: number): TopicRef | null {
  const topic = topicById.get(id);
  return topic ? { id: topic.id, name: topic.name, path: topicPath(topic) } : null;
}

/** True when `topicId` is `ancestorId` or sits anywhere below it. */
export function isUnder(topicId: number, ancestorId: number): boolean {
  let current = topicById.get(topicId);
  while (current) {
    if (current.id === ancestorId) return true;
    current = current.parentTopicId ? topicById.get(current.parentTopicId) : undefined;
  }
  return false;
}

export function enrolledIds(): number[] {
  return getMockState().noCourses ? [] : seed.enrolledCourseIds;
}

/** The private/course/public rule from docs/development-identity-and-access.md. */
export function canRead(note: SeedNote): boolean {
  if (note.authorId === seed.ME) return true;
  if (note.status !== "published") return false;
  if (note.visibility === "public") return true;
  return note.visibility === "course" && enrolledIds().includes(note.courseId);
}

/** Object URLs of the photos uploaded for a note in this page load, in page order. */
export const notePhotos = new Map<number, string[]>();

/** Keeps the sample review note in step with the "failedNote" switch. */
let sampleFailed = false;
function applyScenario() {
  const want = getMockState().failedNote;
  if (want === sampleFailed) return;
  sampleFailed = want;
  const note = notes.find((candidate) => candidate.id === seed.SAMPLE.reviewNoteId);
  if (note && note.status !== "published") note.status = want ? "failed" : "needs_review";
}

export function allNotes(): SeedNote[] {
  const state = getMockState();
  applyScenario();
  return notes.filter((note) => {
    if (state.emptyCourse && note.courseId === 1) return false;
    // Someone who is in no course yet cannot have uploaded anything either.
    if ((state.noUploads || state.noCourses) && note.authorId === seed.ME) return false;
    return true;
  });
}

export function readableNotes(): SeedNote[] {
  return allNotes().filter(canRead);
}

/** What classmates see in lists: published and shared with the course or with Colby. */
export function isListed(note: SeedNote): boolean {
  return note.status === "published" && note.visibility !== "private";
}

export function ownNote(noteId: number): SeedNote {
  const note = allNotes().find((candidate) => candidate.id === noteId && candidate.authorId === seed.ME);
  if (!note) throw new ApiError(404, "note not found");
  return note;
}

export function toSummary(note: SeedNote): NoteSummary {
  const extra: TopicRef[] = (note.extraTopicNames ?? []).map((name, i) => ({ id: -(i + 1), name, path: [name] }));
  return {
    id: note.id,
    title: note.title,
    authorId: note.authorId,
    authorName: userById.get(note.authorId)?.name ?? null,
    courseId: note.courseId,
    courseCode: courseById.get(note.courseId)?.code ?? null,
    lectureDate: note.lectureDate,
    sourceType: note.sourceType,
    status: note.status,
    visibility: note.visibility,
    topics: [...note.topicIds.map(topicRef).filter((ref): ref is TopicRef => ref !== null), ...extra],
    tags: note.tags,
    formats: note.formats,
    createdAt: note.createdAt,
    failureMessage: note.authorId === seed.ME && note.status === "failed" ? (note.failureMessage ?? null) : null,
  };
}

export function toCourse(id: number): Course {
  const course = courseById.get(id);
  if (!course) throw new ApiError(404, "course not found");
  const listed = readableNotes().filter((note) => note.courseId === id && isListed(note));
  return {
    id: course.id,
    code: course.code,
    title: course.title,
    term: course.term,
    ownerProfessorId: course.ownerProfessorId,
    professorName: userById.get(course.ownerProfessorId)?.name ?? null,
    noteCount: listed.length,
    newNotesThisWeek: listed.length === 0 ? 0 : (seed.newThisWeek[id] ?? 0),
    studentCount: course.studentCount,
  };
}

export function matchesText(note: SeedNote, q: string): boolean {
  const haystack = [
    note.title,
    userById.get(note.authorId)?.name ?? "",
    ...note.tags,
    ...note.topicIds.map((id) => topicById.get(id)?.name ?? ""),
    ...(note.headings ?? []),
  ]
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

export function currentUser(): User {
  const state = getMockState();
  const me = userById.get(seed.ME)!;
  const completed = TRAINING_MODULE_IDS.filter((id) => state.completedModules.includes(id));
  return {
    id: me.id,
    name: me.name,
    email: me.email,
    role: me.role,
    department: "Computer Science",
    classYear: "Class of 2027",
    setupComplete: !state.firstTime,
    preferences: state.preferences,
    training: {
      completedModuleIds: completed,
      totalModules: TRAINING_MODULE_IDS.length,
      completedAt: completed.length === TRAINING_MODULE_IDS.length ? (state.trainingCompletedAt ?? new Date().toISOString()) : null,
    },
  };
}
