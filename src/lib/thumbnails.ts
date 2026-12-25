import { drawMap, mapHeight } from "./render-canvas";
import type { MapDoc } from "./map-state";
import type { Country } from "./world";

/** Thumbnails of saved maps, stored apart from the maps so the map list stays small. */
const KEY = "eyw-thumbs";
export const THUMB_W = 360;

export function loadThumbs(): Record<string, { url: string; at: number }> {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; }
}
function store(all: Record<string, { url: string; at: number }>) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage full: thumbnails are optional */ }
}

/** Draws the map exactly like the exports (colours + patterns), without title, as an image URL. */
export function renderMapImage(doc: MapDoc, countries: Country[], width: number, type = "image/png"): string {
  const c = document.createElement("canvas");
  c.width = width; c.height = mapHeight(width);
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  drawMap(ctx, countries, { width, colors: doc.colors, textures: doc.textures });
  return c.toDataURL(type, 0.85);
}

/** A thumbnail is stale when the map was saved after it was drawn. */
export function isStale(t: { at: number } | undefined, doc: MapDoc) {
  return !t || t.at < doc.updatedAt;
}

export function saveThumb(doc: MapDoc, countries: Country[], at = Date.now()) {
  const url = renderMapImage(doc, countries, THUMB_W, "image/jpeg");
  if (!url) return;
  const all = loadThumbs();
  all[doc.id] = { url, at };
  store(all);
}
export function deleteThumb(id: string) {
  const all = loadThumbs();
  delete all[id];
  store(all);
}
