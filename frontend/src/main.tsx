import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/libre-franklin/wght.css";
import "@fontsource-variable/archivo/standard.css";
import "./styles/tokens.css";
import "./styles/base.css";
import { API_MODE } from "./api";
import { applyMockParam, getMockState } from "./api/mock/state";
import App from "./App";
import { setSimulatedOffline } from "./lib/online";
import { endSessionSoonForDemo } from "./lib/session";

// Sample-data mode only: "?mock=noCourses,training1" puts the mock API into
// one of the situations drawn in Figma. See /dev/screens for the full list.
if (API_MODE === "mock") {
  const url = new URL(window.location.href);
  const mock = url.searchParams.get("mock");
  if (mock !== null) {
    applyMockParam(mock);
    url.searchParams.delete("mock");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }
  if (getMockState().offline) setSimulatedOffline(true);
  if (getMockState().sessionEnding) endSessionSoonForDemo();
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
