/** An error returned by the API, mock or real. `status` follows HTTP. */
export class ApiError extends Error {
  readonly status: number;
  /** Short reference shown on the "Something went wrong" page. */
  readonly reference: string | undefined;
  /** For 403 on a course: its code (e.g. "CS 330"), when the server is willing to name it. */
  readonly courseCode: string | undefined;

  constructor(status: number, message: string, reference?: string, courseCode?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.reference = reference;
    this.courseCode = courseCode;
  }

  get isNotFound() {
    return this.status === 404;
  }
  get isForbidden() {
    return this.status === 403;
  }
  get isUnauthenticated() {
    return this.status === 401;
  }
  /** The request never reached the server (offline, DNS, CORS). */
  get isNetwork() {
    return this.status === 0;
  }
}

/**
 * Thrown by the HTTP client for operations the backend does not offer yet.
 * `proposedRoute` names the endpoint the frontend expects; see
 * frontend/docs/backend-mapping.md.
 */
export class NotImplementedError extends ApiError {
  readonly proposedRoute: string;

  constructor(proposedRoute: string) {
    super(501, `The backend does not provide ${proposedRoute} yet.`);
    this.name = "NotImplementedError";
    this.proposedRoute = proposedRoute;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
