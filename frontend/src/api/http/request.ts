import { ApiError } from "../errors";
import type { WireError } from "../wire";

/** "/api" is the Vite dev-server proxy to the FastAPI app (see vite.config.ts). */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/$/, "");

/*
 * Who is signed in: nothing identifying is sent from this file. In local
 * development the backend picks its DEV_ACTOR_EMAIL user, or the Vite dev
 * server adds the X-NotesDB-Dev-* headers on the way through (see
 * vite.config.ts), so the development token never reaches the browser. When
 * real sign-in exists, the session cookie travels with `credentials` below.
 */

function detailOf(body: unknown, status: number): string {
  const detail = (body as WireError | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) return detail.map((item) => item.msg).join("; ");
  return `Request failed (${status}).`;
}

/** JSON request against the backend. Rejects with ApiError on any non-2xx answer. */
export async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: init.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      credentials: "include",
    });
  } catch {
    throw new ApiError(0, "The server could not be reached.");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    // Optional extras an error body may carry: a support reference, and the course a 403 was about.
    const extra = (body ?? {}) as { reference?: unknown; course_code?: unknown };
    throw new ApiError(
      response.status,
      detailOf(body, response.status),
      typeof extra.reference === "string" ? extra.reference : undefined,
      typeof extra.course_code === "string" ? extra.course_code : undefined,
    );
  }
  return body as T;
}
