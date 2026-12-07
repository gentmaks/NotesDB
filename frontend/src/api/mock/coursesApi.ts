import type { CoursesApi } from "../client";
import { ApiError } from "../errors";
import type { CourseDetail, CourseNotesQuery, NoteSummary, Page, Topic } from "../types";
import { call, courseById, enrolledIds, isListed, isUnder, matchesText, readableNotes, toCourse, toSummary, userById } from "./db";
import * as seed from "./seed";

function requireCourse(courseId: number) {
  if (!courseById.has(courseId)) throw new ApiError(404, "course not found");
  if (!enrolledIds().includes(courseId)) throw new ApiError(403, "course access denied", undefined, courseById.get(courseId)?.code);
}

function listedIn(courseId: number) {
  return readableNotes().filter((note) => note.courseId === courseId && isListed(note));
}

export const coursesApi: CoursesApi = {
  listCourses: () => call(() => enrolledIds().map(toCourse)),

  getCourse: (courseId) =>
    call((): CourseDetail => {
      requireCourse(courseId);
      const inCourse = listedIn(courseId);
      const topics: Topic[] = seed.topics
        .filter((topic) => topic.courseId === courseId)
        .map((topic) => ({
          id: topic.id,
          courseId: topic.courseId,
          name: topic.name,
          parentTopicId: topic.parentTopicId,
          noteCount: inCourse.filter((note) => note.topicIds.some((id) => isUnder(id, topic.id))).length,
        }));
      const authorIds = [...new Set(inCourse.map((note) => note.authorId))];
      const authors = authorIds
        .map((id) => ({ id, name: userById.get(id)?.name ?? "Unknown" }))
        .sort((a, b) => a.name.localeCompare(b.name));
      return {
        ...toCourse(courseId),
        topics,
        tags: inCourse.length > 0 ? (seed.tagsByCourse[courseId] ?? []) : [],
        authors,
      };
    }),

  listCourseNotes: (courseId, query: CourseNotesQuery = {}) =>
    call((): Page<NoteSummary> => {
      requireCourse(courseId);
      let rows = listedIn(courseId);
      if (query.topicId !== undefined) rows = rows.filter((note) => note.topicIds.some((id) => isUnder(id, query.topicId!)));
      if (query.tag) rows = rows.filter((note) => note.tags.includes(query.tag!));
      if (query.authorId !== undefined) rows = rows.filter((note) => note.authorId === query.authorId);
      if (query.format) rows = rows.filter((note) => note.formats.includes(query.format!));
      if (query.since) rows = rows.filter((note) => note.lectureDate >= query.since!);
      if (query.q?.trim()) rows = rows.filter((note) => matchesText(note, query.q!));
      const sort = query.sort ?? "newest";
      rows = [...rows].sort((a, b) =>
        sort === "title"
          ? a.title.localeCompare(b.title)
          : sort === "oldest"
            ? a.lectureDate.localeCompare(b.lectureDate)
            : b.lectureDate.localeCompare(a.lectureDate),
      );
      const total = rows.length;
      return { items: rows.slice(0, query.limit ?? total).map(toSummary), total };
    }),
};
