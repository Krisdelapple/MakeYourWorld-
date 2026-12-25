import { geoPath } from "d3-geo";
import { makeProjection, makePath, DEFAULT_FILL, OCEAN, STROKE, type Country } from "./world";
import type { LegendItem, CountryInfo } from "./map-state";
import { MAP_W } from "./world";
import { type Texture, textureKey, texturePattern, singlePlacement, drawCell, TILE_PX } from "./textures";

export interface RenderOpts {
  width: number;
  colors: Record<string, string>;
  legend?: LegendItem[] | undefined;
  title?: string | undefined;
  description?: string | undefined;
  camera?: { x: number; y: number; z: number } | undefined;
  caption?: string | undefined;
  titleBox?: boolean | undefined;
  textures?: Record<string, Texture> | undefined;
  /** Country cards: name, assigned legend (right) and description below; empty fields are skipped. */
  info?: CountryInfo[] | undefined;
}

export function countryBounds(width: number, c: Country) {
  const { projection } = makeProjection(width);
  return geoPath(projection).bounds(c.feature);
}

/** Extra ocean band above the map that holds the title and description. */
export function headerHeight(width: number, title?: string, description?: string) {
  const u = width / 1000;
  if (!title && !description) return 0;
  return (title ? 44 : 0) * u + (description ? 26 : 0) * u + 28 * u;
}

export function mapHeight(width: number) {
  return makeProjection(width).height;
}

export function canvasHeight(width: number, title?: string, description?: string) {
  return mapHeight(width) + Math.round(headerHeight(width, title, description));
}

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.fillStyle = "rgba(18,26,38,0.86)";
  ctx.beginPath();
  r = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = Math.max(1, r / 8);
  ctx.stroke();
}

export function drawMap(ctx: CanvasRenderingContext2D, countries: Country[], o: RenderOpts) {
  const { projection, height: mh } = makeProjection(o.width);
  const top = Math.round(headerHeight(o.width, o.title, o.description));
  const height = mh + top;
  const path = makePath(projection, ctx);
  ctx.fillStyle = OCEAN;
  ctx.fillRect(0, 0, o.width, height);
  const cam = o.camera;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, top, o.width, mh);
  ctx.clip();
  ctx.translate(0, top);
  if (cam) {
    ctx.translate(o.width / 2, mh / 2);
    ctx.scale(cam.z, cam.z);
    ctx.translate(-cam.x, -cam.y);
  }
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(0.5, o.width / 2400) / (cam?.z ?? 1);
  ctx.strokeStyle = STROKE;
  const pats = new Map<string, CanvasPattern>();
  for (const c of countries) {
    ctx.beginPath();
    path(c.feature);
    ctx.fillStyle = o.colors[c.id] ?? DEFAULT_FILL;
    ctx.fill();
    const t = o.textures?.[c.id];
    if (t?.density === 0) {
      const a = singlePlacement(c), scale = o.width / MAP_W;
      const tile = document.createElement("canvas"); tile.width = TILE_PX; tile.height = TILE_PX;
      const g = tile.getContext("2d");
      if (g) {
        drawCell(g, t, TILE_PX, true);
        ctx.save(); ctx.clip();
        const s = a.size * scale;
        ctx.translate((a.x * scale) + s / 2, (a.y * scale) + s / 2); ctx.rotate(((t.angle ?? 0) * Math.PI) / 180);
        ctx.drawImage(tile, -s / 2, -s / 2, s, s);
        ctx.restore();
      }
    } else if (t) {
      const k = textureKey(t) + (t.angle ?? 0);
      let p = pats.get(k);
      if (!p) { p = texturePattern(ctx, t, o.width, MAP_W); pats.set(k, p); }
      ctx.fillStyle = p;
      ctx.fill();
    }
    ctx.stroke();
  }
  ctx.restore();
  const u = o.width / 1000;
  if (top) {
    if (o.titleBox !== false) {
      ctx.fillStyle = "rgba(18,26,38,0.72)";
      ctx.fillRect(0, 0, o.width, top);
    }
    ctx.textBaseline = "top";
    let y = 16 * u;
    if (o.title) {
      ctx.fillStyle = "#f5efe0";
      ctx.font = `600 ${32 * u}px Fraunces, serif`;
      ctx.fillText(o.title, 20 * u, y);
      y += 44 * u;
    }
    if (o.description) {
      ctx.font = `${15 * u}px Manrope, sans-serif`;
      ctx.fillStyle = "#cfd6df";
      ctx.fillText(o.description, 20 * u, y);
    }
  }
  if (o.legend && o.legend.length) {
    const row = 24 * u;
    ctx.font = `500 ${13 * u}px Manrope, sans-serif`;
    const w = Math.max(...o.legend.map((l) => ctx.measureText(l.label || "—").width)) + 58 * u;
    const h = o.legend.length * row + 20 * u;
    const x = 20 * u, y = height - h - 20 * u;
    panel(ctx, x, y, w, h, 16 * u);
    ctx.textBaseline = "middle";
    o.legend.forEach((l, i) => {
      const cy = y + 10 * u + i * row + row / 2;
      ctx.fillStyle = l.color;
      ctx.beginPath();
      ctx.roundRect(x + 14 * u, cy - 7 * u, 20 * u, 14 * u, 3 * u);
      ctx.fill();
      if (l.texture) {
        const cv = document.createElement("canvas"); cv.width = cv.height = 96;
        const tg = cv.getContext("2d");
        if (tg) { drawCell(tg, l.texture, 96, true); ctx.drawImage(cv, x + 17 * u, cy - 7 * u, 14 * u, 14 * u); }
      }
      ctx.fillStyle = "#f5efe0";
      ctx.fillText(l.label || "—", x + 44 * u, cy);
    });
  }
  if (o.info && o.info.length) {
    const cw = 300 * u, pad = 12 * u, x = o.width - cw - 20 * u;
    let y = top + 20 * u;
    for (const it of o.info.slice(0, 8)) {
      ctx.font = `${12 * u}px Manrope, sans-serif`;
      const lines = it.note ? wrap(ctx, it.note, cw - pad * 2).slice(0, 4) : [];
      const h = pad * 2 + 18 * u + lines.length * 16 * u;
      if (y + h > height - 20 * u) break;
      panel(ctx, x, y, cw, h, 12 * u);
      ctx.textBaseline = "top";
      ctx.fillStyle = "#f5efe0";
      ctx.font = `600 ${15 * u}px Manrope, sans-serif`;
      ctx.fillText(it.name, x + pad, y + pad, it.legend ? cw * 0.55 : cw - pad * 2);
      if (it.legend) {
        ctx.font = `500 ${12 * u}px Manrope, sans-serif`;
        ctx.fillStyle = "#cfd6df"; ctx.textAlign = "right";
        ctx.fillText(it.legend, x + cw - pad, y + pad + 2 * u, cw * 0.4);
        ctx.textAlign = "left";
      }
      ctx.font = `${12 * u}px Manrope, sans-serif`; ctx.fillStyle = "#cfd6df";
      lines.forEach((l, i) => ctx.fillText(l, x + pad, y + pad + 20 * u + i * 16 * u));
      y += h + 8 * u;
    }
  }
  if (o.caption) {
    ctx.font = `600 ${18 * u}px Manrope, sans-serif`;
    const w = ctx.measureText(o.caption).width + 36 * u;
    const h = 38 * u;
    const x = (o.width - w) / 2, y = height - h - 20 * u;
    panel(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = "#f5efe0";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(o.caption, o.width / 2, y + h / 2);
    ctx.textAlign = "left";
  }
  return height;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (const w of text.split(/\s+/)) {
    const t = cur ? cur + " " + w : w;
    if (ctx.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}
