import { useSyncExternalStore } from "react";

/** Set by the sample-data "offline" scenario so the banner can be seen without unplugging anything. */
let simulatedOffline = false;
const listeners = new Set<() => void>();

export function setSimulatedOffline(value: boolean) {
  simulatedOffline = value;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

/** False while the browser reports no connection. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine && !simulatedOffline,
    () => true,
  );
}
