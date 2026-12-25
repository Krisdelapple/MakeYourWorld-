import type { MapDoc } from "./map-state";
import { legendOf } from "./map-state";
import { interpolateZoom } from "d3-interpolate";

/** Video tour: which painted territories are shown, in what order, and where the camera is at a given time. */
export type TourOrder = "continent" | "alpha" | "legend" | "custom";
export const TOUR_ORDERS: { id: TourOrder; name: string }[] = [
  { id: "continent", name: "Por continente" },
  { id: "alpha", name: "Alfabética" },
  { id: "legend", name: "Por legenda" },
  { id: "custom", name: "Personalizada" },
];
type T = { id: string; name: string; continent: string };

/** Painted territories in paint order (first time each was painted, still painted now). */
export function paintOrder(doc: MapDoc): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of doc.history) if (s.color && doc.colors[s.id] && !seen.has(s.id)) { seen.add(s.id); out.push(s.id); }
  for (const id of new Set([...Object.keys(doc.colors), ...Object.keys(doc.textures ?? {})])) if (!seen.has(id)) out.push(id);
  return out;
}

/** custom: ids chosen by the user (unknown/unpainted dropped, missing painted ones appended in paint order). */
export function tourOrder(doc: MapDoc, countries: T[], order: TourOrder, custom: string[] = [], continents: string[] = []): string[] {
  const by = new Map(countries.map((c) => [c.id, c]));
  const painted = paintOrder(doc).filter((id) => by.has(id));
  const name = (id: string) => by.get(id)?.name ?? id;
  const alpha = (a: string, b: string) => name(a).localeCompare(name(b));
  if (order === "alpha") return [...painted].sort(alpha);
  if (order === "continent") {
    const ci = (id: string) => { const i = continents.indexOf(by.get(id)?.continent ?? ""); return i < 0 ? 99 : i; };
    return [...painted].sort((a, b) => ci(a) - ci(b) || (by.get(a)?.continent ?? "").localeCompare(by.get(b)?.continent ?? "") || alpha(a, b));
  }
  if (order === "legend") {
    const li = (id: string) => { const l = legendOf(doc, id); return l ? doc.legend.indexOf(l) : 999; };
    return [...painted].sort((a, b) => li(a) - li(b) || alpha(a, b));
  }
  const set = new Set(painted);
  const head = custom.filter((id, i) => set.has(id) && custom.indexOf(id) === i);
  return [...head, ...painted.filter((id) => !head.includes(id))];
}

export interface Cam { x: number; y: number; z: number }
/** Frame a projected bbox; tiny islands get a minimum box so the zoom never goes past maxZ. */
export function fitCamera(b: [[number, number], [number, number]], W: number, H: number, maxZ = 6): Cam {
  const [[x0, y0], [x1, y1]] = b;
  const bw = Math.max(x1 - x0, W / 30), bh = Math.max(y1 - y0, H / 30);
  const z = Math.max(1, Math.min(maxZ, Math.min(W / bw, H / bh) * 0.55));
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z };
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** Smooth flight between two cameras: eased pan, log-space zoom with a dip (zoom out) proportional to distance. */
export function flight(a: Cam, b: Cam, t: number, W: number): Cam {
  const e = ease(Math.min(1, Math.max(0, t)));
  if (e === 0) return { ...a };
  if (e === 1) return { ...b };
  // van Wijk & Nuij flight, as in the reference; the export is bounded, not horizontally tiled.
  const [x, y, width] = (interpolateZoom as unknown as { rho: (r: number) => typeof interpolateZoom }).rho(1.2)([a.x, a.y, W / a.z], [b.x, b.y, W / b.z])(e);
  return { x, y, z: Math.max(1, Math.min(6, W / width)) };
}

/** Only the playback clock advances; speed changes never restart the sequence. */
export function advanceTourTime(time: number, elapsed: number, speed: number, playing: boolean, duration: number) {
  return Math.min(duration, Math.max(0, time + (playing ? Math.max(0, elapsed) * speed : 0)));
}

/** Timeline: for each stop a transition then a hold, then a flight back to the full map and a short pause. */
export function tourDuration(n: number, hold: number, trans: number) { return n * (trans + hold) + trans + 1; }
export function tourState(t: number, stops: Cam[], full: Cam, hold: number, trans: number, W: number): { cam: Cam; index: number; shown: number; done: boolean } {
  const seg = trans + hold;
  const n = stops.length;
  if (t >= n * seg) {
    const k = (t - n * seg) / trans;
    return { cam: flight(stops[n - 1] ?? full, full, k, W), index: -1, shown: n, done: t >= tourDuration(n, hold, trans) };
  }
  const i = Math.max(0, Math.floor(t / seg));
  const local = t - i * seg;
  const from = i === 0 ? full : stops[i - 1] ?? full;
  const target = stops[i] ?? full;
  const arriving = local < trans;
  return { cam: arriving ? flight(from, target, local / trans, W) : target, index: arriving ? -1 : i, shown: arriving ? i : i + 1, done: false };
}
