import { useEffect } from "react";
import { remoteDirection, moveRemoteFocus } from "@/lib/dpad";
/** Optional TV navigation; does not intercept text editing or normal keyboard use when disabled. */
export function RemoteNavigation({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled) return;
    const onRemote = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.closest("input,textarea,select")) return;
      const direction = remoteDirection(event.key);
      if (direction) { event.preventDefault(); moveRemoteFocus(direction); }
      else if (event.key === "Select") { event.preventDefault(); (document.activeElement as HTMLElement | null)?.click(); }
    };
    document.addEventListener("keydown", onRemote);
    return () => document.removeEventListener("keydown", onRemote);
  }, [enabled]);
  return null;
}
