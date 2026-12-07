import type { Course, NoteSummary, User } from "../types";
import type { WireCourseSummary, WireCurrentUser, WireNote } from "../wire";
import { readLocalProfile } from "./localProfile";

/**
 * Wire (snake_case, backend) to domain (camelCase, UI) conversions.
 * Fields the backend does not send yet are filled with null or a safe
 * default; each one is listed in frontend/docs/backend-mapping.md.
 */

export function toUser(wire: WireCurrentUser): User {
  return {
    id: wire.id,
    name: wire.name,
    email: wire.email,
    role: wire.role,
    department: null,
    classYear: null,
    // Needs backend: preferences, training and setup state are not on /me yet.
    ...readLocalProfile(),
  };
}

export function toCourse(wire: WireCourseSummary): Course {
  return {
    id: wire.id,
    code: wire.code,
    title: wire.title,
    term: wire.term,
    ownerProfessorId: wire.owner_professor_id,
    professorName: null,
    noteCount: null,
    newNotesThisWeek: null,
    studentCount: null,
  };
}

export function toNoteSummary(wire: WireNote, courseCode: string | null = null): NoteSummary {
  return {
    id: wire.id,
    title: wire.title,
    authorId: wire.author_id,
    authorName: null,
    courseId: wire.course_id,
    courseCode,
    lectureDate: wire.lecture_date,
    sourceType: wire.source_type,
    status: wire.status,
    visibility: wire.visibility,
    topics: [],
    tags: [],
    formats: [],
    createdAt: null,
    failureMessage: wire.failure_message,
  };
}
