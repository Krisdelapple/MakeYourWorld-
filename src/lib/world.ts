import { geoEqualEarth, geoEqualEarthRaw, geoPath, type GeoProjection } from "d3-geo";
import polygonClipping from "polygon-clipping";
import polylabel from "polylabel";
import type { Feature, FeatureCollection, MultiPolygon } from "geojson";

export type CountryFeature = Feature<MultiPolygon, { name: string; continent: string; iso2?: string }> & { id: string };

export interface Country {
  id: string;
  name: string;
  namePt?: string;
  continent: string;
  iso2: string;
  d: string;
  cx: number;
  cy: number;
  size: number; // projected bbox max dimension (map units)
  symbol?: { x: number; y: number; radius: number } | undefined; // interior anchor on largest mainland
  feature: CountryFeature;
}

export const MAP_W = 2000;
export interface MapTheme { id: string; name: string; land: string; ocean: string; stroke: string; text?: string }
export const THEMES: MapTheme[] = [
  { id: "light", name: "Tema claro", land: "#ffffff", ocean: "#b5eef1", stroke: "#bce9ec" },
  { id: "dark", name: "Tema escuro", land: "#e9e1cf", ocean: "#2f4f66", stroke: "#2a3442" },
  { id: "geo", name: "Tema geográfico", land: "#fff2d4", ocean: "#e4f0fc", stroke: "#826444" },
  { id: "old", name: "Tema antigo", land: "#f5d8a0", ocean: "#dcbd87", stroke: "#7b561f" },
];
// live bindings: updated by applyTheme()
export let DEFAULT_FILL = THEMES[0]!.land;
export let OCEAN = THEMES[0]!.ocean;
export let STROKE = THEMES[0]!.stroke;
export interface CustomTheme { land: string; ocean: string; stroke: string; text: string }
export const DEFAULT_CUSTOM: CustomTheme = { land: "#e9e1cf", ocean: "#2f4f66", stroke: "#2a3442", text: "#f5efe0" };
const TEXT_VARS = ["--foreground", "--card-foreground", "--popover-foreground", "--secondary-foreground", "--accent-foreground", "--sidebar-foreground"];
const CUSTOM_UI_VARS = ["--background", "--card", "--popover", "--primary", "--primary-foreground", "--secondary", "--muted", "--muted-foreground", "--accent", "--border", "--input", "--ring", "--select", "--sidebar", "--sidebar-primary", "--sidebar-primary-foreground", "--sidebar-accent", "--sidebar-border", "--sidebar-ring"];
export function loadCustomTheme(): CustomTheme {
  try { return { ...DEFAULT_CUSTOM, ...JSON.parse(localStorage.getItem("eyw-custom-theme") || "{}") }; } catch { return DEFAULT_CUSTOM; }
}
export function saveCustomTheme(t: CustomTheme) {
  try { localStorage.setItem("eyw-custom-theme", JSON.stringify(t)); } catch { /* ignore */ }
}
export function applyTheme(id: string) {
  const custom = id === "custom" && typeof localStorage !== "undefined" ? loadCustomTheme() : null;
  const t = custom ? { id: "custom", name: "Tema personalizado", ...custom } : THEMES.find((x) => x.id === id) ?? THEMES[0]!;
  DEFAULT_FILL = t.land; OCEAN = t.ocean; STROKE = t.stroke;
  if (typeof document !== "undefined") {
    const st = document.documentElement.style;
    document.documentElement.dataset["theme"] = t.id;
    for (const v of CUSTOM_UI_VARS) st.removeProperty(v);
    for (const v of TEXT_VARS) { if (t.text) st.setProperty(v, t.text); else st.removeProperty(v); }
    if (custom) {
      const panel = `color-mix(in oklab, ${custom.ocean} 80%, ${custom.land})`;
      const accent = `color-mix(in oklab, ${custom.ocean} 65%, ${custom.land})`;
      const border = `color-mix(in oklab, ${custom.text} 25%, ${custom.ocean})`;
      const values: Record<string, string> = {
        "--background": custom.ocean, "--card": panel, "--popover": panel,
        "--primary": custom.land, "--primary-foreground": custom.stroke,
        "--secondary": accent, "--muted": panel, "--muted-foreground": `color-mix(in oklab, ${custom.text} 80%, ${custom.ocean})`,
        "--accent": accent, "--border": border, "--input": border, "--ring": custom.land, "--select": custom.land,
        "--sidebar": panel, "--sidebar-primary": custom.land, "--sidebar-primary-foreground": custom.stroke,
        "--sidebar-accent": accent, "--sidebar-border": border, "--sidebar-ring": custom.land,
      };
      for (const [key, value] of Object.entries(values)) st.setProperty(key, value);
    }
    st.setProperty("--land", t.land); st.setProperty("--ocean", t.ocean); st.setProperty("--land-stroke", t.stroke);
    try { localStorage.setItem("eyw-theme", t.id); } catch { /* ignore */ }
  }
  return t.id;
}

type Ctx = { moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; closePath(): void };
/** Polygons drawn across the antimeridian: Chukotka stays with Russia, the far Aleutians stay with Alaska. */
function wrapShift(id: string, ring: number[][]): number {
  if (id === "RUS" && ring.every((p) => p[0]! < -160)) return 360;
  if (id === "RUS" && ring.some((p) => p[0]! > 180.001)) return 1e-9; // already merged across 180°
  if (id === "USA" && ring.every((p) => p[0]! > 160)) return -360;
  return 0;
}
/** geoPath replacement that keeps those polygons attached to their country. */
export function makePath(projection: GeoProjection, ctx?: CanvasRenderingContext2D) {
  const g = geoPath(projection, ctx ?? null);
  const k = projection.scale(), [tx, ty] = projection.translate();
  const rad = Math.PI / 180;
  return (f: CountryFeature): string => {
    const normal: number[][][][] = [], shifted: [number, number[][][]][] = [];
    for (const poly of f.geometry.coordinates) {
      const sh = wrapShift(f.id, poly[0]!);
      if (sh) shifted.push([sh, poly]); else normal.push(poly);
    }
    let out = "";
    const r = normal.length ? g({ type: "MultiPolygon", coordinates: normal } as never) : null;
    if (typeof r === "string") out += r;
    const parts: string[] = [];
    const c: Ctx = ctx ?? { moveTo: (x, y) => parts.push(`M${x},${y}`), lineTo: (x, y) => parts.push(`L${x},${y}`), closePath: () => parts.push("Z") };
    for (const [sh, poly] of shifted) for (const ring of poly) {
      ring.forEach((p, i) => {
        const [x, y] = geoEqualEarthRaw((p[0]! + Math.round(sh)) * rad, p[1]! * rad);
        const X = tx + k * x, Y = ty - k * y;
        if (i) c.lineTo(X, Y); else c.moveTo(X, Y);
      });
      c.closePath();
    }
    return out + parts.join("");
  };
}

export const CONTINENTS: Record<string, string> = {
  "South America": "América do Sul",
  "Central America": "América Central",
  "North America": "América do Norte",
  Europe: "Europa",
  Africa: "África",
  Asia: "Ásia",
  Oceania: "Oceania",
  Antarctica: "Antártida",
};

/** Continent chips with "Todos" = empty set: picking every continent collapses back to Todos. */
export function toggleContinent(sel: Set<string>, k: string | null): Set<string> {
  if (k === null) return new Set();
  const n = new Set(sel);
  if (n.has(k)) n.delete(k); else n.add(k);
  return n.size === Object.keys(CONTINENTS).length ? new Set() : n;
}

export function makeProjection(width: number): { projection: GeoProjection; height: number } {
  // Atlantic-centred (rotate 0). Fit to the sphere so the frame stays a full rectangle.
  const projection = geoEqualEarth().rotate([0, 0]);
  projection.fitWidth(width, { type: "Sphere" });
  const b = geoPath(projection).bounds({ type: "Sphere" });
  const height = Math.ceil(b[1][1] - b[0][1]);
  projection.translate([projection.translate()[0], projection.translate()[1] - b[0][1]]);
  return { projection, height };
}

let cache: Promise<{ countries: Country[]; height: number }> | null = null;

export function loadWorld() {
  if (cache) return cache;
  cache = fetch("/world.json?v=1.6", { cache: "no-store" })
    .then((r) => r.json())
    .then((fc: FeatureCollection<MultiPolygon, { name: string; continent: string; iso2?: string }>) => {
      const { projection, height } = makeProjection(MAP_W);
      const path = geoPath(projection);
      const mp = makePath(projection);
      // join Chukotka (west of 180°) to mainland Russia so no seam line is drawn
      const rus = fc.features.find((f) => String(f.id) === "RUS");
      if (rus) {
        const polys = rus.geometry.coordinates;
        const east = polys.filter((p) => p[0]!.every((q) => q[0]! < -160)).map((p) => p.map((r) => r.map((q) => [q[0]! + 360, q[1]!])));
        const touch = polys.filter((p) => p[0]!.some((q) => q[0]! > 179.99));
        const rest = polys.filter((p) => !p[0]!.every((q) => q[0]! < -160) && !p[0]!.some((q) => q[0]! > 179.99));
        try {
          const merged = polygonClipping.union(...([...touch, ...east] as never as [polygonClipping.Polygon]));
          rus.geometry.coordinates = [...rest, ...(merged as number[][][][])];
        } catch { /* keep original */ }
      }
      const countries: Country[] = fc.features.map((f) => {
        const feature = f as CountryFeature;
        const [[x0, y0], [x1, y1]] = path.bounds(feature);
        const [cx, cy] = path.centroid(feature);
        const anchors = feature.geometry.coordinates.map((poly) => {
          const rings = poly.map((ring) => ring.map((p): [number, number] => projection([p[0] ?? 0, p[1] ?? 0]) ?? [0, 0]));
          const a = polylabel(rings, 0.05);
          return { x: a[0], y: a[1], radius: a.distance };
        });
        const symbol = anchors.reduce<(typeof anchors)[number] | undefined>((best, a) => !best || a.radius > best.radius ? a : best, undefined);
        return {
          id: String(f.id),
          name: f.properties.name,
          continent: f.properties.continent,
          iso2: (f.properties.iso2 ?? "").toLowerCase(),
          d: mp(feature),
          cx,
          cy,
          size: Math.max(x1 - x0, y1 - y0),
          symbol,
          feature,
        };
      });
      countries.sort((a, b) => b.size - a.size); // big first, small drawn on top
      return { countries, height };
    });
  return cache;
}
