import type { NotesDbApi } from "./client";
import { createHttpApi } from "./http/httpApi";
import { createMockApi } from "./mock/mockApi";

export type { NotesDbApi } from "./client";
export * from "./types";
export { ApiError, NotImplementedError, isApiError } from "./errors";

/**
 * The one switch between sample data and the real backend:
 *   VITE_API_MODE=mock  (default)  in-memory data from src/api/mock
 *   VITE_API_MODE=http             FastAPI backend through VITE_API_BASE_URL
 */
export const API_MODE: "mock" | "http" = import.meta.env.VITE_API_MODE === "http" ? "http" : "mock";

export function createApi(): NotesDbApi {
  return API_MODE === "http" ? createHttpApi() : createMockApi();
}
