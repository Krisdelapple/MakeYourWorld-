import { useEffect, useState } from "react";
import { createFpsSampler } from "@/lib/interface-performance";

/** Isolated from editor state: updating the counter never redraws the map. */
export function FpsMonitor() {
  const [fps, setFps] = useState<number | null>(null);
  useEffect(() => {
    let request = 0;
    let sample = createFpsSampler();
    const frame = (time: number) => {
      const next = sample(time);
      if (next !== null) setFps(next);
      request = requestAnimationFrame(frame);
    };
    const resume = () => {
      cancelAnimationFrame(request);
      sample = createFpsSampler();
      if (!document.hidden) request = requestAnimationFrame(frame);
    };
    resume();
    document.addEventListener("visibilitychange", resume);
    return () => {
      cancelAnimationFrame(request);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);
  return <output aria-label="FPS" className="panel absolute right-3 top-3 z-20 w-20 px-2 py-1 text-center font-mono text-xs tabular-nums">{fps ?? "—"} FPS</output>;
}