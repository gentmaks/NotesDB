import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { setSimulatedOffline, useOnline } from "../lib/online";
import s from "./OfflineBanner.module.css";

/**
 * Figma 11.4. Sits under the top bar while there is no connection; the page
 * stays visible. When the connection returns it goes away and anything that
 * failed to load is fetched again.
 */
export function OfflineBanner() {
  const online = useOnline();
  const queryClient = useQueryClient();
  const wasOffline = useRef(false);

  useEffect(() => {
    if (online && wasOffline.current) void queryClient.refetchQueries({ type: "active" });
    wasOffline.current = !online;
  }, [online, queryClient]);

  if (online) return null;
  return (
    <div className={s.banner} role="status">
      <p className={s.text}>You're offline. We'll keep trying to reconnect. Uploads in progress will resume automatically.</p>
      <button
        type="button"
        className={s.retry}
        onClick={() => {
          setSimulatedOffline(false);
          void queryClient.refetchQueries({ type: "active" });
        }}
      >
        Retry now
      </button>
    </div>
  );
}
