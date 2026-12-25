import { drawMap, mapHeight } from "@/lib/render-canvas";
import { drawStatsChart, legendStats, LIGHT_CHART, DARK_CHART } from "@/lib/stats";
import { contain } from "@/lib/video-chart";
import { wrapLines, type ChartEl, type El, type MapEl, type StudioProject, type TextEl } from "@/lib/studio";
import { DEFAULT_FILL, OCEAN, STROKE, type Country } from "@/lib/world";
import { shapeDefinition } from "@/lib/shapes";
import { getLang } from "@/lib/translation";

/** Map aspect (height / width) shared by the editor boxes and the export. */
export const MAP_RATIO = mapHeight(1000) / 1000;

const cache = new Map<string, string>();
function cached(key: string, make: () => string) {
  let v = cache.get(key);
  if (!v) { v = make(); if (cache.size > 40) cache.clear(); cache.set(key, v); }
  return v;
}
const docKey = (e: MapEl | ChartEl) => JSON.stringify([e.doc.id, e.doc.colors, e.doc.textures, e.doc.legend, DEFAULT_FILL, OCEAN, STROKE]);

export function chartCanvas(e: ChartEl, countries: Country[]) {
  const rows = legendStats(e.doc, countries.map((c) => c.id), DEFAULT_FILL).filter((r) => !(e.hideNone && r.key === "none"));
  return drawStatsChart(rows, e.title, e.chart, { ...(e.theme === "dark" ? DARK_CHART : LIGHT_CHART), ...(e.transparent ? { bg: "transparent" } : {}) }, { width: 1200, height: 1200 * e.h / e.w, rounded: e.rounded, legendGap: e.legendGap });
}
/** Editor images, rendered once per map version (not per drag frame). */
export function mapUrl(e: MapEl, countries: Country[]) {
  return cached(`m:${docKey(e)}`, () => {
    const c = document.createElement("canvas"); c.width = 1200; c.height = mapHeight(1200);
    const ctx = c.getContext("2d"); if (!ctx) return "";
    drawMap(ctx, countries, { width: 1200, colors: e.doc.colors, textures: e.doc.textures });
    return c.toDataURL("image/png");
  });
}
export function chartUrl(e: ChartEl, countries: Country[]) {
  return cached(`c:${docKey(e)}:${e.chart}:${e.title}:${e.theme}:${e.hideNone}:${e.transparent}:${e.w}:${e.h}:${e.rounded}:${e.legendGap}:${getLang()}`, () => chartCanvas(e, countries).toDataURL("image/png"));
}

export const textFont = (e: TextEl) => `${e.italic ? "italic " : ""}${e.bold ? 700 : 400} ${e.size}px "${e.font}", sans-serif`;

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });
}

function drawText(g: CanvasRenderingContext2D, e: TextEl) {
  if (e.background !== "transparent") { g.fillStyle = e.background; g.fillRect(e.x, e.y, e.w, e.h); }
  g.font = textFont(e); g.fillStyle = e.color; g.textBaseline = "top"; g.textAlign = e.align;
  const pad = e.background !== "transparent" ? 16 : 0;
  const lines = wrapLines(e.text, e.w - pad * 2, (s) => g.measureText(s).width);
  const x = e.align === "left" ? e.x + pad : e.align === "right" ? e.x + e.w - pad : e.x + e.w / 2;
  lines.forEach((l, i) => g.fillText(l, x, e.y + pad + i * e.size * 1.25 + e.size * 0.12));
  g.textAlign = "left";
}

/** Draws the whole composition at the given scale, in layer order, for the PNG export. */
export async function renderProject(p: StudioProject, countries: Country[], scale = 2): Promise<HTMLCanvasElement> {
  const c = document.createElement("canvas");
  c.width = p.width * scale; c.height = p.height * scale;
  const g = c.getContext("2d");
  if (!g) throw new Error("Canvas unavailable");
  g.scale(scale, scale);
  if (p.background !== "transparent") { g.fillStyle = p.background; g.fillRect(0, 0, p.width, p.height); }
  await document.fonts?.ready;
  for (const e of p.elements as El[]) {
    g.save();
    if (e.kind === "shape") {
      g.translate(e.x + e.w / 2, e.y + e.h / 2);
      g.rotate(e.rotation * Math.PI / 180);
      g.scale(e.w / 100, e.h / 100);
      g.translate(-50, -50);
      g.fillStyle = e.color;
      g.fill(new Path2D(shapeDefinition(e.shape).path));
      g.restore();
      continue;
    }
    g.beginPath(); g.rect(e.x, e.y, e.w, e.h); g.clip();
    if (e.kind === "map") {
      const b = contain(1000, 1000 * MAP_RATIO, e);
      const w = Math.max(1, Math.round(b.w * scale));
      const m = document.createElement("canvas"); m.width = w; m.height = mapHeight(w);
      const mg = m.getContext("2d");
      if (mg) { drawMap(mg, countries, { width: w, colors: e.doc.colors, textures: e.doc.textures }); g.drawImage(m, b.x, b.y, b.w, b.h); }
    } else if (e.kind === "chart") {
      const ch = chartCanvas(e, countries), b = e;
      g.drawImage(ch, b.x, b.y, b.w, b.h);
    } else if (e.kind === "image") {
      try {
        const img = await loadImage(e.src), b = contain(img.naturalWidth, img.naturalHeight, e);
        g.globalAlpha = e.opacity;
        g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, e.radius); g.clip();
        g.drawImage(img, b.x, b.y, b.w, b.h);
      } catch { /* broken image: skip */ }
    } else drawText(g, e);
    g.restore();
  }
  return c;
}

/** Imported pictures are shrunk to at most 1600 px so projects fit in browser storage. */
export async function importImage(file: File): Promise<{ src: string; w: number; h: number }> {
  const url = await new Promise<string>((ok, fail) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = fail; r.readAsDataURL(file); });
  const img = await loadImage(url);
  const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
  const webp = c.toDataURL("image/webp", 0.88);
  return { src: webp.startsWith("data:image/webp") ? webp : c.toDataURL("image/png"), w: c.width, h: c.height };
}
