import type { NotesDbApi } from "../client";
import { coursesApi } from "./coursesApi";
import { notesApi } from "./notesApi";
import { reviewApi } from "./reviewApi";
import { searchApi } from "./searchApi";
import { sessionApi } from "./sessionApi";
import { uploadApi } from "./uploadApi";

/** Sample data in memory. Each group of methods lives in its own file next to this one. */
export function createMockApi(): NotesDbApi {
  return { kind: "mock", ...sessionApi, ...coursesApi, ...notesApi, ...uploadApi, ...reviewApi, ...searchApi };
}
