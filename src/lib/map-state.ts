export interface LegendItem {
  id: string;
  color: string;
  label: string;
  texture?: Texture | undefined;
}
export interface PaintStep {
  id: string;
  color: string | null;
}
import { textureName, type Texture } from "./textures";
import { lightToDark, luminance } from "./color-order";
export interface MapDoc {
  id: string;
  title: string;
  description: string;
  colors: Record<string, string>;
  history: PaintStep[];
  legend: LegendItem[];
  legendInExport: boolean;
  textures?: Record<string, Texture>;
  /** Custom per-country descriptions written with the Escrever tool. */
  notes?: Record<string, string> | undefined;
  folderId?: string;
  updatedAt: number;
}

const KEY = "eyw-maps";
const RECENT = "eyw-recent";
const FAVS = "eyw-favorites";

export function loadFavorites(): string[] {
  try { return JSON.parse(localStorage.getItem(FAVS) || "[]"); } catch { return []; }
}
/** Toggle a saved map's favourite flag; stored separately so re-saving a map keeps it. */
export function toggleFavorite(id: string): string[] {
  const cur = loadFavorites();
  const n = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  localStorage.setItem(FAVS, JSON.stringify(n));
  return n;
}

export function newDoc(): MapDoc {
  return {
    id: crypto.randomUUID(),
    title: "",
    description: "",
    colors: {},
    history: [],
    legend: [],
    legendInExport: true,
    updatedAt: Date.now(),
  };
}

/** Pure: read a country's colour (eyedropper). */
export function sampleCountryColor(doc: MapDoc, id: string, landColor: string): string {
  return doc.colors[id] ?? landColor;
}

/** Pure: set or clear the colour of exactly one country. */
export function paintCountry(doc: MapDoc, id: string, color: string | null): MapDoc {
  const colors = { ...doc.colors };
  if (color) colors[id] = color;
  else delete colors[id];
  return { ...doc, colors, history: [...doc.history, { id, color }] };
}

/** Texture changes are never allowed while a paint/erase bucket is active. */
export function setCountryTexture(doc: MapDoc, id: string, texture: Texture | null, bucket: "off" | "paint" | "erase" = "off"): MapDoc {
  if (bucket !== "off") return doc;
  if (!texture && !doc.textures?.[id]) return doc;
  const textures = { ...doc.textures };
  if (texture) textures[id] = { ...texture };
  else delete textures[id];
  return { ...doc, textures };
}

/** Eraser tool: removes colour and pattern of one country, keeping its description and the legend. */
export function eraseCountry(doc: MapDoc, id: string): MapDoc {
  let d = doc;
  if (doc.colors[id]) d = paintCountry(d, id, null);
  if (d.textures?.[id]) { const textures = { ...d.textures }; delete textures[id]; d = { ...d, textures }; }
  return d;
}

/** Set or clear (empty text) a country's description. */
export function setCountryNote(doc: MapDoc, id: string, text: string): MapDoc {
  const notes = { ...doc.notes };
  if (text.trim()) notes[id] = text.slice(0, 500);
  else delete notes[id];
  return { ...doc, notes };
}

export interface CountryInfo { name: string; color?: string; pattern?: string; legend?: string; note?: string }

/** Same look for legend matching: colour plus pattern kind, colour, fill style and glyph text. */
export function sameTexture(a: Texture | undefined, b: Texture | undefined) {
  if (!a || !b) return !a && !b;
  return a.kind === b.kind && a.color.toLowerCase() === b.color.toLowerCase() && !!a.outline === !!b.outline && (a.text ?? "") === (b.text ?? "");
}

/** Inspecionar: hex colour, pattern name, the legend item whose colour AND pattern match, and the description. */
export function countryInfo(doc: MapDoc, id: string, name: string): CountryInfo {
  const info: CountryInfo = { name };
  const color = doc.colors[id]?.toLowerCase();
  const tex = doc.textures?.[id];
  if (color) info.color = color.toUpperCase();
  if (tex) info.pattern = textureName(tex);
  const l = color ? doc.legend.find((x) => x.color.toLowerCase() === color && sameTexture(x.texture, tex) && x.label.trim()) : undefined;
  if (l) info.legend = l.label.trim();
  const n = doc.notes?.[id]?.trim();
  if (n) info.note = n;
  return info;
}

/** Legend item whose colour AND pattern match a country (same rule as Inspecionar). */
export function legendOf(doc: MapDoc, id: string): LegendItem | undefined {
  const color = doc.colors[id]?.toLowerCase();
  if (!color) return undefined;
  return doc.legend.find((x) => x.color.toLowerCase() === color && sameTexture(x.texture, doc.textures?.[id]));
}

/** Eyedropper on a selected country: copy colour and pattern (or its absence) in one undo step. */
export function copyLook(doc: MapDoc, id: string, color: string, texture: Texture | undefined): MapDoc {
  const d = paintCountry(doc, id, color);
  const textures = { ...d.textures };
  if (texture) textures[id] = { ...texture }; else delete textures[id];
  return { ...d, textures };
}

/** Paint bucket: colour (if any) and pattern (if any) in one undoable step. */
export function bucketPaint(doc: MapDoc, id: string, color: string | null, texture: Texture | null): MapDoc {
  let d = color ? paintCountry(doc, id, color) : doc;
  if (texture) d = { ...d, textures: { ...d.textures, [id]: { ...texture } } };
  return d;
}

export function listMaps(): MapDoc[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}
export function replaceMaps(maps: MapDoc[]) {
  localStorage.setItem(KEY, JSON.stringify(maps));
}
export function saveMap(doc: MapDoc) {
  const all = listMaps().filter((m) => m.id !== doc.id);
  all.unshift({ ...doc, updatedAt: Date.now() });
  replaceMaps(all);
}
export function deleteMap(id: string) {
  localStorage.setItem(KEY, JSON.stringify(listMaps().filter((m) => m.id !== id)));
}
export function loadRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT) || "[]");
  } catch {
    return [];
  }
}
export function pushRecent(list: string[], c: string): string[] {
  const n = [c, ...list.filter((x) => x !== c)].slice(0, 16);
  localStorage.setItem(RECENT, JSON.stringify(n));
  return n;
}

export function normHex(v: string): string | null {
  let h = v.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split("").map((c) => c + c).join("");
  return /^[0-9a-f]{6}$/i.test(h) ? "#" + h.toLowerCase() : null;
}

export function hsvToHex(h: number, s: number, v: number) {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
  };
  return "#" + [f(5), f(3), f(1)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex(r: number, g: number, b: number) {
  return "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export function hexToHsv(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map((x) => x / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max ? d / max : 0, max];
}

function hslHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export interface PresetGroup { name: string; colors: string[] }

/** 500 preset colours in named groups; each group: 11 shades x 2 saturations, mostly light-to-mid. */
export const ORIGINAL_PRESET_GROUPS: PresetGroup[] = (() => {
  // name, hue, [sat strong, sat soft], lightest, darkest
  const fam: [string, number, [number, number], number, number][] = [
    ["Vermelhos", 2, [0.82, 0.6], 0.88, 0.32],
    ["Rubi e cereja", 348, [0.75, 0.55], 0.86, 0.3],
    ["Vinhos e bordôs", 340, [0.6, 0.4], 0.62, 0.16],
    ["Rosas", 330, [0.75, 0.5], 0.92, 0.42],
    ["Corais", 10, [0.85, 0.65], 0.9, 0.45],
    ["Pêssegos", 24, [0.9, 0.7], 0.93, 0.55],
    ["Laranjas e damascos", 30, [0.92, 0.75], 0.88, 0.4],
    ["Terracotas", 16, [0.55, 0.42], 0.8, 0.3],
    ["Marrons, caramelos e chocolate", 26, [0.5, 0.32], 0.66, 0.14],
    ["Beges, areia e creme", 40, [0.5, 0.3], 0.95, 0.55],
    ["Amarelos", 52, [0.95, 0.8], 0.9, 0.48],
    ["Mostardas", 45, [0.75, 0.55], 0.78, 0.32],
    ["Verde-amarelados", 78, [0.7, 0.5], 0.88, 0.35],
    ["Olivas e musgos", 70, [0.4, 0.28], 0.7, 0.16],
    ["Verdes", 125, [0.6, 0.42], 0.86, 0.22],
    ["Esmeraldas e mentas", 155, [0.62, 0.45], 0.9, 0.25],
    ["Petróleos", 182, [0.6, 0.42], 0.8, 0.18],
    ["Turquesas e cianos", 190, [0.85, 0.6], 0.88, 0.32],
    ["Azuis", 212, [0.8, 0.55], 0.9, 0.3],
    ["Azuis-marinhos", 226, [0.6, 0.42], 0.6, 0.12],
    ["Violetas e lavandas", 262, [0.65, 0.45], 0.9, 0.3],
  ];
  const groups: PresetGroup[] = fam.map(([name, h, sats, l0, l1]) => {
    const colors: string[] = [];
    for (const s of sats) for (let i = 0; i < 11; i++) colors.push(hslHex(h, s, l0 - (i / 10) * (l0 - l1)));
    return { name, colors };
  });
  // purples/plums complete the hue wheel; greys finish at exactly 506
  const plum: string[] = [];
  for (const s of [0.55, 0.38]) for (let i = 0; i < 11; i++) plum.push(hslHex(288, s, 0.88 - (i / 10) * 0.62));
  groups.splice(21, 0, { name: "Roxos e ameixas", colors: plum });
  // 22 greys in two rows of 11 (like the other groups): neutral white→black, then warm/cool tints light→dark
  const greys: string[] = [];
  for (let i = 0; i < 11; i++) greys.push(hslHex(0, 0, 1 - i / 10));
  for (let i = 0; i < 6; i++) greys.push(hslHex(30, 0.1, 0.9 - i * 0.14));
  for (let i = 0; i < 5; i++) greys.push(hslHex(215, 0.12, 0.85 - i * 0.15));
  groups.push({ name: "Cinzas, brancos e pretos", colors: greys });
  // drop exact duplicates across groups
  const seen = new Set<string>();
  for (const g of groups) g.colors = g.colors.filter((c) => (seen.has(c) ? false : (seen.add(c), true)));
  return groups;
})();

/** Four intermediate shades per chromatic family: at most 88 unique additions. */
export const EXISTING_PRESET_GROUPS: PresetGroup[] = (() => {
  const existing = new Set(ORIGINAL_PRESET_GROUPS.flatMap((g) => g.colors));
  return ORIGINAL_PRESET_GROUPS.map((g) => {
    const additions: string[] = [];
    if (g.name !== "Cinzas, brancos e pretos") for (const i of [1, 3, 6, 8]) {
      const a = g.colors[i], b = g.colors[i + 1];
      if (!a || !b) continue;
      const aa = hexToRgb(a), bb = hexToRgb(b);
      const c = rgbToHex(Math.round((aa[0] + bb[0]) / 2), Math.round((aa[1] + bb[1]) / 2), Math.round((aa[2] + bb[2]) / 2));
      if (!existing.has(c)) { existing.add(c); additions.push(c); }
    }
    const colors = [...g.colors, ...additions].sort((a, b) => hexToHsv(b)[2] - hexToHsv(a)[2] || hexToHsv(b)[1] - hexToHsv(a)[1]);
    return { ...g, colors };
  });
})();
/** Regroup whole existing blocks, retaining every existing HEX and block order. */
export const PALETTE_FAMILIES: { name: string; blocks: string[] }[] = [
  { name: "Vermelhos, Rubis e Vinhos", blocks: ["Vermelhos", "Rubi e cereja", "Vinhos e bordôs"] },
  { name: "Rosas, Corais e Pêssegos", blocks: ["Rosas", "Corais", "Pêssegos"] },
  { name: "Laranjas, Damascos e Terracotas", blocks: ["Laranjas e damascos", "Terracotas"] },
  { name: "Marrons, Caramelos, Beges e Cremes", blocks: ["Marrons, caramelos e chocolate", "Beges, areia e creme"] },
  { name: "Amarelos e Mostardas", blocks: ["Amarelos", "Mostardas"] },
  { name: "Verdes, Olivas e Musgos", blocks: ["Verde-amarelados", "Olivas e musgos", "Verdes"] },
  { name: "Esmeraldas, Mentas e Turquesas", blocks: ["Esmeraldas e mentas"] },
  { name: "Cianos, Azuis e Petróleos", blocks: ["Turquesas e cianos", "Azuis", "Azuis-marinhos", "Petróleos"] },
  { name: "Violetas, Lavandas, Roxos e Ameixas", blocks: ["Violetas e lavandas", "Roxos e ameixas"] },
  { name: "Brancos, Cinzas e Pretos", blocks: ["Cinzas, brancos e pretos"] },
];
export const PRESET_GROUPS: PresetGroup[] = (() => {
  const seen = new Set(EXISTING_PRESET_GROUPS.flatMap((g) => g.colors));
  return PALETTE_FAMILIES.map(({ name, blocks }) => {
    const original = lightToDark(blocks.flatMap((block) => EXISTING_PRESET_GROUPS.find((g) => g.name === block)?.colors ?? []), (c) => c);
    const colors = [...original];
    for (let i = 1; i < original.length; i++) {
      const a = original[i - 1]!, b = original[i]!;
      // Fill noticeable lightness gaps without changing any existing HEX.
      const steps = Math.ceil((luminance(a) - luminance(b)) / 0.04);
      const aa = hexToRgb(a), bb = hexToRgb(b);
      for (let j = 1; j < steps; j++) {
        const t = j / steps;
        const c = rgbToHex(...aa.map((v, k) => Math.round(v + (bb[k]! - v) * t)) as [number, number, number]);
        if (!seen.has(c)) { seen.add(c); colors.push(c); }
      }
    }
    return { name, colors: lightToDark(colors, (c) => c) };
  });
})();
export const PRESETS: string[] = PRESET_GROUPS.flatMap((g) => g.colors);

/** Keep neighbouring swatches in the same hue family rather than interleaving
 * reds/wines or cyan/navy solely because their luminance happens to match.
 * Every existing colour appears exactly once; documents and PRESETS stay intact. */
export const PRESET_RAMPS = PRESET_GROUPS.map((group, index) => {
  const blocks = PALETTE_FAMILIES[index]!.blocks.map((name) =>
    EXISTING_PRESET_GROUPS.find((block) => block.name === name)!,
  );
  const ramps = blocks.map(() => [] as string[]);
  const references = blocks.map((block) => block.colors.map((color) => hexToRgb(color)));
  for (const color of group.colors) {
    let target = blocks.findIndex((block) => block.colors.includes(color));
    if (target < 0) {
      const rgb = hexToRgb(color);
      let nearest = Infinity;
      references.forEach((colors, blockIndex) => {
        for (const reference of colors) {
          const distance = rgb.reduce((sum, channel, i) => sum + (channel - reference[i]!) ** 2, 0);
          if (distance < nearest) { nearest = distance; target = blockIndex; }
        }
      });
    }
    ramps[target]!.push(color);
  }
  return { name: group.name, ramps: ramps.map((colors) => lightToDark(colors, (color) => color)) };
});
