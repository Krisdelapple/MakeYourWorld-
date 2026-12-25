import type { MapDoc } from "./map-state";
import type { ChartType, ChartStyle } from "./stats";
import type { ShapeType } from "./shapes";

/** Image Studio: an infographic made of independent copies of saved maps, charts, text and images. */
export interface Box { id: string; x: number; y: number; w: number; h: number }
export interface MapEl extends Box { kind: "map"; doc: MapDoc }
export interface ChartEl extends Box, Pick<ChartStyle, "rounded" | "legendGap"> { kind: "chart"; doc: MapDoc; chart: ChartType; title: string; theme: "light" | "dark"; transparent?: boolean; hideNone: boolean }
export interface TextEl extends Box { kind: "text"; text: string; font: string; size: number; color: string; align: "left" | "center" | "right"; bold: boolean; italic: boolean; background: string }
export interface ImageEl extends Box { kind: "image"; src: string; opacity: number; radius: number }
export interface ShapeEl extends Box { kind: "shape"; shape: ShapeType; color: string; rotation: number }
export type El = MapEl | ChartEl | TextEl | ImageEl | ShapeEl;
export interface StudioProject { id: string; title: string; width: number; height: number; background: string; elements: El[]; updatedAt: number }

export const STUDIO_FONTS = ["Manrope", "Georgia", "Arial", "Courier New", "Impact"];
export const ART_SIZES = [
  { id: "16:9", w: 1920, h: 1080 }, { id: "4:3", w: 1600, h: 1200 }, { id: "1:1", w: 1400, h: 1400 }, { id: "9:16", w: 1080, h: 1920 },
];
export const MIN_ART = 200, MAX_ART = 4000;
/** Custom artboard sides stay within a range the browser can export. */
export const clampSide = (n: number) => Math.round(Math.min(MAX_ART, Math.max(MIN_ART, Number.isFinite(n) ? n : MIN_ART)));
/** Export pixel scale: 2x when possible, smaller for huge artboards so the canvas stays valid. */
export const exportScale = (w: number, h: number) => Math.min(2, 8000 / Math.max(w, h));
/** Two-finger pinch: scales a box around its centre by the finger-distance ratio. */
export function pinchBox<T extends Box>(b: T, ratio: number, min = 24): T {
  const r = Math.max(min / Math.min(b.w, b.h), ratio);
  const w = b.w * r, h = b.h * r;
  return { ...b, w: Math.round(w), h: Math.round(h), x: Math.round(b.x + (b.w - w) / 2), y: Math.round(b.y + (b.h - h) / 2) };
}

/** Last export mode of "Baixar mapa" ("standard" = old interface, "studio" = free composition). */
export type ExportMode = "standard" | "studio";
const MODE_KEY = "eyw-export-mode";
export function loadExportMode(): ExportMode { try { return localStorage.getItem(MODE_KEY) === "studio" ? "studio" : "standard"; } catch { return "standard"; } }
export function saveExportMode(m: ExportMode) { try { localStorage.setItem(MODE_KEY, m); } catch { /* ignore */ } }

export function newProject(): StudioProject {
  return { id: crypto.randomUUID(), title: "", width: 1600, height: 1200, background: "#ffffff", elements: [], updatedAt: Date.now() };
}

/** Maps enter the studio as deep copies, so editing the studio never touches the saved originals. */
export function snapshot(doc: MapDoc): MapDoc {
  return JSON.parse(JSON.stringify(doc)) as MapDoc;
}

export interface History { past: StudioProject[]; present: StudioProject; future: StudioProject[] }
const LIMIT = 80;
export const historyOf = (p: StudioProject): History => ({ past: [], present: p, future: [] });
/** A new undoable step. */
export function commit(h: History, next: StudioProject): History {
  if (next === h.present) return h;
  return { past: [...h.past, h.present].slice(-LIMIT), present: next, future: [] };
}
/** Live change during a drag; settle() turns the whole gesture into one step. */
export const replace = (h: History, next: StudioProject): History => ({ ...h, present: next });
export function settle(h: History, start: StudioProject): History {
  if (start === h.present) return h;
  return { past: [...h.past, start].slice(-LIMIT), present: h.present, future: [] };
}
export function undo(h: History): History {
  const prev = h.past[h.past.length - 1];
  return prev ? { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future] } : h;
}
export function redo(h: History): History {
  const next = h.future[0];
  return next ? { past: [...h.past, h.present], present: next, future: h.future.slice(1) } : h;
}

export function updateEl(p: StudioProject, id: string, patch: Partial<El>): StudioProject {
  return { ...p, elements: p.elements.map((e) => (e.id === id ? ({ ...e, ...patch } as El) : e)) };
}
export function addEl(p: StudioProject, el: El): StudioProject { return { ...p, elements: [...p.elements, el] }; }
export function removeEl(p: StudioProject, id: string): StudioProject { return { ...p, elements: p.elements.filter((e) => e.id !== id) }; }
export function duplicateEl(p: StudioProject, id: string, newId: string): StudioProject {
  const e = p.elements.find((x) => x.id === id);
  return e ? addEl(p, { ...JSON.parse(JSON.stringify(e)), id: newId, x: e.x + 24, y: e.y + 24 } as El) : p;
}
/** Layer order: the last element is drawn on top. */
export function moveLayer(p: StudioProject, id: string, dir: "up" | "down" | "top" | "bottom"): StudioProject {
  const els = [...p.elements], i = els.findIndex((e) => e.id === id);
  if (i < 0) return p;
  const [e] = els.splice(i, 1) as [El];
  const j = dir === "top" ? els.length : dir === "bottom" ? 0 : Math.max(0, Math.min(els.length, i + (dir === "up" ? 1 : -1)));
  els.splice(j, 0, e);
  return { ...p, elements: els };
}
/** Keeps at least part of a box on the artboard and a minimum size. */
export function clampBox<T extends Box>(b: T, W: number, H: number, min = 24): T {
  const w = Math.max(min, b.w), h = Math.max(min, b.h);
  return { ...b, w, h, x: Math.min(W - min, Math.max(min - w, b.x)), y: Math.min(H - min, Math.max(min - h, b.y)) };
}

/** Contextual actions stay inside the artboard, including rotated shapes. */
export function elementActions(b: Box, W: number, H: number, scale: number, rotation = 0) {
  const width = 76 / scale, height = 36 / scale, gap = 8 / scale;
  const a = rotation * Math.PI / 180;
  const extent = (Math.abs(Math.sin(a)) * b.w + Math.abs(Math.cos(a)) * b.h) / 2;
  return { x: Math.max(0, Math.min(W - width, b.x + b.w / 2 - width / 2)), y: Math.max(0, Math.min(H - height, b.y + b.h / 2 - extent - height - gap)), width, height };
}

/** Word-wraps text to a width (same rule for the editor export and the canvas). */
export function wrapLines(text: string, width: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      const t = line ? `${line} ${word}` : word;
      if (line && measure(t) > width) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}

/** Session key used by "Baixar mapa" to hand the open map to the studio once. */
export const STUDIO_INCOMING = "eyw-studio-incoming";

const KEY = "eyw-studio";
export function listProjects(): StudioProject[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
/** Returns false when the browser storage is full (large imported images). */
export function saveProject(p: StudioProject): boolean {
  const all = listProjects().filter((x) => x.id !== p.id);
  all.unshift({ ...p, updatedAt: Date.now() });
  try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; }
}
export function deleteProject(id: string) {
  try { localStorage.setItem(KEY, JSON.stringify(listProjects().filter((x) => x.id !== id))); } catch { /* ignore */ }
}
