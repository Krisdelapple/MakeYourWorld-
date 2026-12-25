import { CONTINENTS } from "@/lib/world";

export interface ContinentTap { key: string; time: number; selected: boolean }
/** Single taps add; only a double tap begun on an explicit selection removes. */
export function continentTap(selection: Set<string>, key: string | null, time: number, previous: ContinentTap | null) {
  if (key === null) return { selection: new Set<string>(), tap: null };
  const double = previous?.key === key && time - previous.time <= 350 && time >= previous.time;
  const next = new Set(selection);
  if (double && previous.selected) next.delete(key);
  else next.add(key);
  return {
    selection: next.size === Object.keys(CONTINENTS).length ? new Set<string>() : next,
    tap: double ? null : { key, time, selected: selection.has(key) },
  };
}

/** Count animation frames, publishing at most once per second. */
export function createFpsSampler() {
  let start: number | null = null;
  let frames = 0;
  return (time: number): number | null => {
    if (start === null) { start = time; return null; }
    frames++;
    const elapsed = time - start;
    if (elapsed < 1000) return null;
    const fps = Math.round(frames * 1000 / elapsed);
    frames = 0;
    start = time;
    return fps;
  };
}