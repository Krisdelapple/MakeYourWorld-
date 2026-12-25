import { tr, getLang } from "./translation";
import { sameTexture, type MapDoc } from "./map-state";
import { texturePattern, type Texture } from "./textures";

export interface StatRow { key: string; label: string; color: string; count: number; percent: number; texture?: Texture | undefined }

/** CSS fill of the "Outras cores e padrões" row (hatched grey). */
export const OTHER_FILL = "repeating-linear-gradient(45deg,#999 0 3px,#ccc 3px 6px)";

/**
 * Countries per legend item (same colour AND same pattern, as Inspecionar), plus countries painted
 * outside the legend and the unpainted ones. A country with only a pattern counts with the land colour.
 * Percents are of all countries.
 */
export function legendStats(doc: MapDoc, ids: string[], landColor: string): StatRow[] {
  const total = ids.length || 1;
  const land = landColor.toLowerCase();
  const items = doc.legend.filter((l, i) => doc.legend.findIndex((x) => x.color.toLowerCase() === l.color.toLowerCase() && sameTexture(x.texture, l.texture)) === i);
  const counts = items.map(() => 0);
  let none = 0, other = 0;
  for (const id of ids) {
    const c = doc.colors[id]?.toLowerCase();
    const tex = doc.textures?.[id];
    if (!c && !tex) { none++; continue; }
    const look = c ?? land;
    const i = items.findIndex((l) => l.color.toLowerCase() === look && sameTexture(l.texture, tex));
    if (i >= 0) counts[i]!++; else other++;
  }
  const rows: StatRow[] = items.map((l, i) => ({ key: l.id, label: l.label.trim() || l.color, color: l.color, texture: l.texture, count: counts[i]!, percent: 0 }));
  if (other) rows.push({ key: "other", label: "Outras cores e padrões", color: OTHER_FILL, count: other, percent: 0 });
  rows.push({ key: "none", label: "Não coloridos", color: landColor, count: none, percent: 0 });
  for (const r of rows) r.percent = (r.count / total) * 100;
  return rows;
}

export type ChartType = "line" | "pie" | "stacked" | "donut" | "treemap";
export const CHART_TYPES: { id: ChartType; name: string }[] = [
  { id: "line", name: "Linha Percentual" },
  { id: "pie", name: "Pizza" },
  { id: "stacked", name: "Linha Única (100%)" },
  { id: "treemap", name: "Treemap" },
];
const CHART_KEY = "eyw-stats-chart";
export function loadChartType(): ChartType {
  try { const v = localStorage.getItem(CHART_KEY); if (v === "donut") return "stacked"; return CHART_TYPES.some((c) => c.id === v) ? (v as ChartType) : "line"; } catch { return "line"; }
}
export function saveChartType(t: ChartType) { try { localStorage.setItem(CHART_KEY, t); } catch { /* ignore */ } }

/** Proportional parts cover exactly the entire line, even after hiding rows. */
export function lineSegments<T extends { count: number }>(rows: T[]): { row: T; start: number; percent: number }[] {
  const list = rows.filter((r) => r.count > 0);
  const total = list.reduce((sum, r) => sum + r.count, 0);
  let start = 0;
  return list.map((row, i) => { const percent = i === list.length - 1 ? 100 - start : row.count / total * 100; const result = { row, start, percent }; start += percent; return result; });
}

export interface Slice<T> { row: T; start: number; end: number }
/** Pie/donut sectors, clockwise from 12 o'clock; each sweep is proportional to the row count. Empty rows are skipped. */
export function pieSlices<T extends { count: number }>(rows: T[]): Slice<T>[] {
  const list = rows.filter((r) => r.count > 0);
  const total = list.reduce((a, r) => a + r.count, 0);
  let a = -Math.PI / 2;
  return list.map((row) => { const start = a; a += (row.count / total) * Math.PI * 2; return { row, start, end: a }; });
}

/** SVG path of a sector (inner > 0 gives a donut ring). A full circle is split in two arcs. */
export function slicePath(cx: number, cy: number, r: number, inner: number, start: number, end: number): string {
  if (end - start >= Math.PI * 2 - 1e-6) {
    const mid = start + Math.PI;
    return slicePath(cx, cy, r, inner, start, mid) + " " + slicePath(cx, cy, r, inner, mid, end);
  }
  const p = (rad: number, a: number) => `${(cx + rad * Math.cos(a)).toFixed(3)} ${(cy + rad * Math.sin(a)).toFixed(3)}`;
  const big = end - start > Math.PI ? 1 : 0;
  if (inner <= 0) return `M${cx} ${cy} L${p(r, start)} A${r} ${r} 0 ${big} 1 ${p(r, end)} Z`;
  return `M${p(r, start)} A${r} ${r} 0 ${big} 1 ${p(r, end)} L${p(inner, end)} A${inner} ${inner} 0 ${big} 0 ${p(inner, start)} Z`;
}

export interface Tile<T> { row: T; x: number; y: number; w: number; h: number }
/** Squarified treemap: rectangles whose areas are proportional to the counts, filling x,y,w,h exactly. */
export function treemap<T extends { count: number }>(rows: T[], x: number, y: number, w: number, h: number): Tile<T>[] {
  const list = rows.filter((r) => r.count > 0).sort((a, b) => b.count - a.count);
  const total = list.reduce((a, r) => a + r.count, 0);
  if (!total || w <= 0 || h <= 0) return [];
  const scale = (w * h) / total;
  let rest = list.map((row) => ({ row, a: row.count * scale }));
  const out: Tile<T>[] = [];
  let rx = x, ry = y, rw = w, rh = h;
  const worst = (r: { a: number }[], side: number) => {
    const s = r.reduce((t, i) => t + i.a, 0), mx = Math.max(...r.map((i) => i.a)), mn = Math.min(...r.map((i) => i.a));
    return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
  };
  while (rest.length) {
    const side = Math.min(rw, rh);
    const row = [rest[0]!];
    let i = 1;
    while (i < rest.length && worst([...row, rest[i]!], side) <= worst(row, side)) row.push(rest[i++]!);
    rest = rest.slice(i);
    const s = row.reduce((t, r) => t + r.a, 0);
    if (rw >= rh) {
      const cw = rest.length ? s / rh : rw;
      let cy = ry;
      row.forEach((r, k) => { const hh = k === row.length - 1 ? ry + rh - cy : r.a / cw; out.push({ row: r.row, x: rx, y: cy, w: cw, h: hh }); cy += hh; });
      rx += cw; rw -= cw;
    } else {
      const ch = rest.length ? s / rw : rh;
      let cx = rx;
      row.forEach((r, k) => { const ww = k === row.length - 1 ? rx + rw - cx : r.a / ch; out.push({ row: r.row, x: cx, y: ry, w: ww, h: ch }); cx += ww; });
      ry += ch; rh -= ch;
    }
  }
  return out;
}

export const statLabel = (r: StatRow) => r.key === "none" || r.key === "other" ? tr(r.label) : r.label;

export const pct = (p: number) => p.toLocaleString(getLang() === "pt" ? "pt-BR" : getLang(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";

/** CSV (semicolon-separated, opens in Excel pt-BR) of the statistics rows. */
export function statsCsv(rows: StatRow[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const total = rows.reduce((a, r) => a + r.count, 0);
  const lines = [[tr("Categoria"), tr("Cor"), tr("Países"), tr("Porcentagem")].join(";")];
  for (const r of rows) lines.push([esc(statLabel(r)), r.color.startsWith("#") ? r.color : "—", r.count, pct(r.percent)].join(";"));
  lines.push([esc("Total"), "", total, "100,0%"].join(";"));
  return "\uFEFF" + lines.join("\n");
}

/** Paints the current path (or rect) of a canvas with the row's colour and pattern. */
function fillRow(g: CanvasRenderingContext2D, r: StatRow, shape: () => void) {
  shape();
  if (r.key === "other") {
    const t = document.createElement("canvas"); t.width = t.height = 12;
    const tg = t.getContext("2d")!; tg.fillStyle = "#cccccc"; tg.fillRect(0, 0, 12, 12);
    tg.strokeStyle = "#999999"; tg.lineWidth = 4; tg.beginPath(); tg.moveTo(-3, 15); tg.lineTo(15, -3); tg.moveTo(-3, 3); tg.lineTo(3, -3); tg.moveTo(9, 15); tg.lineTo(15, 9); tg.stroke();
    g.fillStyle = g.createPattern(t, "repeat") ?? "#bbbbbb";
  } else g.fillStyle = r.color;
  g.fill();
  if (r.texture) {
    try { shape(); g.fillStyle = texturePattern(g, { ...r.texture, density: r.texture.density || 4 }, 1, 1); g.fill(); } catch { /* no pattern support */ }
  }
  shape();
  g.lineWidth = 2;
  g.strokeStyle = "#1f2a37";
  g.setLineDash(r.key === "none" ? [8, 6] : []);
  g.stroke();
  g.setLineDash([]);
}

/** Draws the statistics in the chosen chart type, using each legend colour and pattern. */
export interface ChartTheme { bg: string; fg: string; muted: string; track: string }
export const LIGHT_CHART: ChartTheme = { bg: "#ffffff", fg: "#1f2a37", muted: "#5b6472", track: "#eef0f3" };
export const DARK_CHART: ChartTheme = { bg: "#121a26", fg: "#f3f5f8", muted: "#aeb6c2", track: "#2a3546" };
export interface ChartStyle { width?: number | undefined; height?: number | undefined; rounded?: boolean | undefined; legendGap?: number | undefined }
/** Bound canvas allocation and keep independently specified sides independent. */
export function chartLayout(count: number, title: string, type: ChartType, style: ChartStyle = {}) {
  const gap = Math.min(80, Math.max(0, style.legendGap ?? 0));
  const rowH = (type === "line" || type === "stacked" || type === "donut" ? 64 : 56) + gap;
  const top = title === "" ? 40 : 120;
  const naturalHeight = top + (type === "line" || type === "stacked" || type === "donut" ? (type === "line" ? 0 : 88) + count * rowH : Math.max(560, count * rowH)) + 60;
  const side = (n: number) => Math.round(Math.min(2400, Math.max(200, Number.isFinite(n) ? n : 1200)));
  return { width: side(style.width ?? 1200), height: side(style.height ?? naturalHeight), naturalHeight, rowH, top, rounded: style.rounded ?? true };
}
export function drawStatsChart(rows: StatRow[], title: string, type: ChartType = "line", theme: ChartTheme = LIGHT_CHART, style: ChartStyle = {}): HTMLCanvasElement {
  if (type === "donut") type = "stacked";
  const W = 1200, layout = chartLayout(rows.length, title, type, style), { top, rowH } = layout;
  const th = theme;
  const c = document.createElement("canvas");
  if (type === "line" || type === "stacked") {
    const offset = type === "stacked" ? 88 : 0, H = layout.naturalHeight;
    c.width = layout.width; c.height = layout.height;
    const g = c.getContext("2d")!;
    g.scale(layout.width / W, layout.height / H);
    if (th.bg !== "transparent") { g.fillStyle = th.bg; g.fillRect(0, 0, W, H); }
    if (title !== "") { g.fillStyle = th.fg; g.font = "bold 40px sans-serif"; g.fillText(title || tr("Estatísticas"), 48, 70); }
    if (type === "stacked") {
      g.save(); g.beginPath(); g.roundRect(48, top, W - 96, 40, layout.rounded ? 20 : 0); g.clip();
      for (const part of lineSegments(rows)) fillRow(g, part.row, () => { g.beginPath(); g.rect(48 + (W - 96) * part.start / 100, top, (W - 96) * part.percent / 100, 40); });
      g.restore();
      g.fillStyle = th.muted; g.font = "20px sans-serif"; g.fillText("0%", 48, top + 66); g.textAlign = "right"; g.fillText("100%", W - 48, top + 66); g.textAlign = "left";
    }
    rows.forEach((r, i) => {
      const y = top + offset + i * rowH;
      g.fillStyle = th.fg; g.font = "24px sans-serif"; g.fillText(statLabel(r), 48, y + 22);
      g.textAlign = "right"; g.fillText(`${r.count} · ${pct(r.percent)}`, W - 48, y + 22); g.textAlign = "left";
      if (type === "stacked") { fillRow(g, r, () => { g.beginPath(); g.roundRect(48, y + 30, 24, 16, 4); }); return; }
      g.fillStyle = th.track; g.beginPath(); g.roundRect(48, y + 32, W - 96, 18, layout.rounded ? 9 : 0); g.fill();
      const bw = ((W - 96) * r.percent) / 100;
      if (bw > 0) fillRow(g, r, () => { g.beginPath(); g.roundRect(48, y + 32, bw, 18, layout.rounded ? Math.min(9, bw / 2) : 0); });
      g.strokeStyle = "#c9ced6"; g.lineWidth = 1; g.beginPath(); g.roundRect(48, y + 32, W - 96, 18, layout.rounded ? 9 : 0); g.stroke();
    });
    return c;
  }
  const size = 560, H = layout.naturalHeight;
  c.width = layout.width; c.height = layout.height;
  const g = c.getContext("2d")!;
    g.scale(layout.width / W, layout.height / H);
  if (th.bg !== "transparent") { g.fillStyle = th.bg; g.fillRect(0, 0, W, H); }
  if (title !== "") { g.fillStyle = th.fg; g.font = "bold 40px sans-serif"; g.fillText(title || tr("Estatísticas"), 48, 70); }
  const ox = 48, oy = top;
  if (type === "treemap") {
    for (const t of treemap(rows, ox, oy, size, size)) fillRow(g, t.row, () => { g.beginPath(); g.rect(t.x, t.y, t.w, t.h); });
  } else {
    const cx = ox + size / 2, cy = oy + size / 2, R = size / 2 - 4, inner = 0;
    for (const s of pieSlices(rows)) fillRow(g, s.row, () => { g.beginPath(); g.moveTo(cx + R * Math.cos(s.start), cy + R * Math.sin(s.start)); g.arc(cx, cy, R, s.start, s.end); if (inner) g.arc(cx, cy, inner, s.end, s.start, true); else g.lineTo(cx, cy); g.closePath(); });
    if (inner) {
      const total = rows.reduce((a, r) => a + r.count, 0);
      g.fillStyle = th.fg; g.textAlign = "center"; g.font = "bold 56px sans-serif"; g.fillText(String(total), cx, cy + 10);
      g.font = "22px sans-serif"; g.fillText(tr("países"), cx, cy + 44); g.textAlign = "left";
    }
  }
  const lx = ox + size + 48;
  rows.forEach((r, i) => {
    const y = oy + i * rowH;
    fillRow(g, r, () => { g.beginPath(); g.rect(lx, y + 4, 32, 32); });
    g.fillStyle = th.fg; g.font = "24px sans-serif"; g.fillText(statLabel(r), lx + 48, y + 22);
    g.fillStyle = th.muted; g.font = "20px sans-serif"; g.fillText(`${r.count} · ${pct(r.percent)}`, lx + 48, y + 46);
  });
  return c;
}
