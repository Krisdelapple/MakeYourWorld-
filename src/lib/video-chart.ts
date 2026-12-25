import { legendStats, type ChartType, type StatRow } from "./stats";
import type { MapDoc } from "./map-state";

/** Chart overlay settings for recorded tours. */
export type ChartWhen = "always" | "end" | "range";
export interface VideoChart {
  enabled: boolean;
  type: ChartType;
  /** "shown": only territories already presented (grows during the video); "all": the whole map from the start. */
  data: "shown" | "all";
  hideNone: boolean;
  hideOther: boolean;
  /** Hide legend rows that have no territory yet. */
  hideEmpty: boolean;
  title: string;
  showTitle: boolean;
  /** Free placement over the map: left/top and width as fractions of the video frame; height follows the chart's own proportions. */
  x: number;
  y: number;
  w: number;
  theme: "light" | "dark";
  opacity: number;
  when: ChartWhen;
  /** Visible window in percent of the video, for when = "range". */
  from: number;
  to: number;
}

export const DEFAULT_VIDEO_CHART: VideoChart = {
  enabled: false, type: "line", data: "shown", hideNone: false, hideOther: false, hideEmpty: false,
  title: "", showTitle: true, x: 0.62, y: 0.04, w: 0.34, theme: "light", opacity: 1, when: "always", from: 0, to: 100,
};

export const CHART_WHEN: { id: ChartWhen; name: string }[] = [
  { id: "always", name: "Todo o vídeo" },
  { id: "end", name: "Só no final" },
  { id: "range", name: "Intervalo personalizado" },
];

/** Whether the chart is drawn at time t (seconds) of a video of the given duration. */
export function chartVisible(c: VideoChart, t: number, duration: number, done: boolean): boolean {
  if (!c.enabled) return false;
  if (c.when === "always") return true;
  if (c.when === "end") return done;
  const p = duration > 0 ? (t / duration) * 100 : 0;
  const a = Math.min(c.from, c.to), b = Math.max(c.from, c.to);
  return p >= a && p <= b;
}

/** A time where the chart is visible, used for the preview button. */
export function previewTime(c: VideoChart, duration: number): number {
  if (c.when === "end") return duration;
  if (c.when === "range") return (duration * (Math.min(c.from, c.to) + Math.max(c.from, c.to))) / 200;
  return duration * 0.6;
}

/** Rows to plot: selected data scope, optional rows hidden, percents recomputed over what is shown. */
export function chartRows(doc: MapDoc, allIds: string[], shownIds: string[], c: VideoChart, land: string): StatRow[] {
  const rows = legendStats(doc, c.data === "all" ? allIds : shownIds, land)
    .filter((r) => !(c.hideNone && r.key === "none") && !(c.hideOther && r.key === "other") && !(c.hideEmpty && r.count === 0));
  const total = rows.reduce((a, r) => a + r.count, 0);
  return rows.map((r) => ({ ...r, percent: total ? (r.count / total) * 100 : 0 }));
}

export const MIN_CHART_W = 0.12;
/** Keeps the chart fully inside the frame with a usable width; aspect = chart height / chart width. */
export function clampChart(c: Pick<VideoChart, "x" | "y" | "w">, aspect: number, W: number, H: number) {
  const maxW = Math.min(1, H / (W * aspect));
  const w = Math.min(maxW, Math.max(MIN_CHART_W, c.w));
  const hf = (w * W * aspect) / H;
  return { w, x: Math.min(1 - w, Math.max(0, c.x)), y: Math.min(1 - hf, Math.max(0, c.y)) };
}

/** Box (canvas pixels) holding the chart, always with the chart's own proportions. */
export function chartBox(c: VideoChart, aspect: number, W: number, H: number): { x: number; y: number; w: number; h: number } {
  const k = clampChart(c, aspect, W, H);
  const w = k.w * W;
  return { x: k.x * W, y: k.y * H, w, h: w * aspect };
}

/** Scale an image of size (iw, ih) to fit inside a box, centred. */
export function contain(iw: number, ih: number, b: { x: number; y: number; w: number; h: number }) {
  const s = Math.min(b.w / iw, b.h / ih);
  const w = iw * s, h = ih * s;
  return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h };
}
