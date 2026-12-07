/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "mock" (default) serves the built-in sample data; "http" calls the FastAPI backend. */
  readonly VITE_API_MODE?: "mock" | "http";
  /** Base URL for the backend in http mode. Defaults to "/api" (the dev-server proxy). */
  readonly VITE_API_BASE_URL?: string;
  /** Minutes without activity before the session ends. Defaults to 30. */
  readonly VITE_SESSION_IDLE_MINUTES?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
