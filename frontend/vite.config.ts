import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// The FastAPI backend has no CORS configuration, so in development the browser
// talks to it through this dev-server proxy: /api/courses -> BACKEND/courses.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const backend = env.NOTESDB_BACKEND_URL || "http://127.0.0.1:8000";

  // Optional, local development only: act as a particular seeded user. The
  // backend accepts these two headers together (docs/development-identity-and-access.md).
  // They are added here, on the dev server, and are deliberately not VITE_
  // variables: Vite copies VITE_ values into the JavaScript sent to the browser,
  // and the token must never end up there.
  const actor = env.NOTESDB_DEV_ACTOR_EMAIL;
  const token = env.NOTESDB_DEV_AUTH_TOKEN;
  const devIdentity: Record<string, string> = actor && token ? { "X-NotesDB-Dev-Actor": actor, "X-NotesDB-Dev-Token": token } : {};

  return {
    plugins: [react()],
    build: {
      rolldownOptions: {
        output: {
          // React, the router and the data library change rarely; keeping them
          // in their own file lets browsers cache them across app updates.
          codeSplitting: { groups: [{ name: "vendor", test: /node_modules/ }] },
        },
      },
    },
    server: {
      port: 5173,
      proxy: {
        "/api": {
          target: backend,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ""),
          headers: devIdentity,
        },
      },
    },
  };
});
