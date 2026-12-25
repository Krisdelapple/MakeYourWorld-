import { tr } from "./translation";

export type TextureKind =
  | "circles" | "grid" | "hex" | "diag" | "horiz" | "vert" | "checker" | "diamond"
  | "star" | "heart" | "plus" | "paw" | "feather" | "zigzag"
  | "sparkle" | "moon" | "starline" | "leaf" | "note" | "waves" | "triangle"
  | "curve" | "snowflake" | "dots" | "spiral" | "semicircle" | "note16" | "beamed" | "treble"
  | "spade" | "club" | "suitHeart" | "suitDiamond" | "text" | "emoji"
  | "faceGrin" | "faceAngry" | "facePlead" | "faceRoll" | "faceHush" | "faceSick" | "faceNeutral" | "faceRage" | "faceConfound" | "faceFrown" | "faceSmile" | "faceLove";

export interface Texture {
  kind: TextureKind;
  color: string;
  opacity: number; // 0..1
  size: number; // 0.2..1 stroke / symbol thickness (legacy storage field)
  density: number; // 0 = one symbol per country; 1..10 = repeats
  outline?: boolean; // shapes in FILLABLE: draw contour only
  angle?: number; // pattern rotation in degrees (0..180)
  text?: string; // "text" (≤5 chars) and "emoji" (one emoji) kinds
}

export const isGlyphKind = (k: TextureKind) => k === "text" || k === "emoji";
export const EMOJI_FONT = "Noto Emoji";
export const MAX_TEXT = 5;
const graphemes = (s: string) => typeof Intl !== "undefined" && "Segmenter" in Intl ? [...new Intl.Segmenter().segment(s)].map((x) => x.segment) : Array.from(s);
/** Up to five letters, numbers or symbols, without line breaks. */
export const cleanText = (s: string) => graphemes(s.replace(/[\r\n\t]/g, "")).slice(0, MAX_TEXT).join("");
/** First emoji in the input; flags (regional indicators / tag sequences) are rejected. */
export function cleanEmoji(s: string): string {
  const g = graphemes(s).filter((x) => /\p{Extended_Pictographic}/u.test(x) && !/[\u{1F1E6}-\u{1F1FF}\u{E0020}-\u{E007F}]/u.test(x) && !/^\u{1F3F4}|^\u{1F3F3}/u.test(x));
  return g.length ? g[g.length - 1]! : "";
}
let fontEpoch = 0;
/** Loads Noto Emoji once; resolves true when glyph previews should be redrawn. */
export async function loadEmojiFont(url: string) {
  if (typeof document === "undefined" || [...document.fonts].some((f) => f.family.replace(/"/g, "") === EMOJI_FONT)) return false;
  const f = new FontFace(EMOJI_FONT, `url(${url})`);
  await f.load(); document.fonts.add(f); fontEpoch++; urlCache.clear();
  return true;
}

/** The five line styles share one "Linhas" entry in the picker. */
export const LINE_KINDS: { kind: TextureKind; name: string }[] = [
  { kind: "horiz", name: "Horizontal" },
  { kind: "vert", name: "Vertical" },
  { kind: "diag", name: "Diagonal" },
  { kind: "curve", name: "Curvas" },
  { kind: "zigzag", name: "Zigue-zague" },
];
/** Music symbols also share one "Notas musicais" entry with sub-options. */
export const NOTE_KINDS: { kind: TextureKind; name: string }[] = [
  { kind: "note", name: "Colcheia" },
  { kind: "note16", name: "Semicolcheia" },
  { kind: "beamed", name: "Colcheias unidas" },
  { kind: "treble", name: "Clave de sol" },
];
export const isNoteKind = (k: TextureKind) => NOTE_KINDS.some((l) => l.kind === k);
export const isLineKind = (k: TextureKind) => LINE_KINDS.some((l) => l.kind === k);
export const SUIT_KINDS: { kind: TextureKind; name: string }[] = [
  { kind: "spade", name: "Espadas" }, { kind: "club", name: "Paus" },
  { kind: "suitHeart", name: "Copas" }, { kind: "suitDiamond", name: "Ouros" },
];
export const isSuitKind = (k: TextureKind) => SUIT_KINDS.some((s) => s.kind === k);
/** "Emoções": line-only faces inspired by emojis, grouped under one picker entry. */
export const FACE_KINDS: { kind: TextureKind; name: string }[] = [
  { kind: "faceGrin", name: "Feliz" }, { kind: "faceSmile", name: "Alegre" }, { kind: "faceLove", name: "Apaixonado" }, { kind: "faceHush", name: "Surpreso" },
  { kind: "faceNeutral", name: "Neutro" }, { kind: "faceRoll", name: "Entediado" }, { kind: "facePlead", name: "Carente" }, { kind: "faceFrown", name: "Triste" },
  { kind: "faceConfound", name: "Aflito" }, { kind: "faceSick", name: "Enjoado" }, { kind: "faceAngry", name: "Bravo" }, { kind: "faceRage", name: "Raivoso" },
];
export const isFaceKind = (k: TextureKind) => FACE_KINDS.some((s) => s.kind === k);
/** Shapes that can switch between full fill and contour. */
export const FILLABLE: TextureKind[] = ["star", "heart", "hex", "checker", "circles", "triangle", "diamond", "semicircle", "paw", "sparkle", "spade", "club", "suitHeart", "suitDiamond"];

export const TEXTURES: { kind: TextureKind; name: string }[] = [
  { kind: "circles", name: "Círculos" },
  { kind: "grid", name: "Grade" },
  { kind: "hex", name: "Hexágonos" },
  { kind: "diag", name: "Diagonais" },
  { kind: "horiz", name: "Horizontais" },
  { kind: "vert", name: "Verticais" },
  { kind: "checker", name: "Xadrez" },
  { kind: "diamond", name: "Losangos" },
  { kind: "star", name: "Estrelas" },
  { kind: "heart", name: "Flores" },
  { kind: "plus", name: "Adição (+)" },
  { kind: "paw", name: "Patinhas" },
  { kind: "feather", name: "Penas" },
  { kind: "zigzag", name: "Zigue-zague" },
  { kind: "sparkle", name: "Brilhos" },
  { kind: "moon", name: "Lua" },
  { kind: "leaf", name: "Folhas" },
  { kind: "note", name: "Notas musicais" },
  { kind: "waves", name: "Ondas" },
  { kind: "triangle", name: "Triângulos" },
  { kind: "curve", name: "Curvas" },
  { kind: "snowflake", name: "Flocos de neve" },
  { kind: "dots", name: "Pontinhos" },
  { kind: "spiral", name: "Espirais" },
  { kind: "semicircle", name: "Ginkgo" },
  { kind: "note16", name: "Semicolcheia" },
  { kind: "beamed", name: "Colcheias unidas" },
  { kind: "treble", name: "Clave de sol" },
  ...SUIT_KINDS,
  ...FACE_KINDS,
];

/** Picker grid: every texture (except retired Pontinhos/Penas, still drawn on old maps), with grouped styles collapsed into one entry. */
export const PICKER_TEXTURES: { kind: TextureKind; name: string }[] = [
  { kind: "horiz", name: "Linhas" },
  ...TEXTURES.filter((t) => t.kind !== "dots" && t.kind !== "feather" && ((!isLineKind(t.kind) && !isNoteKind(t.kind) && !isSuitKind(t.kind) && !isFaceKind(t.kind)) || t.kind === "note" || t.kind === "spade" || t.kind === "faceGrin")).map((t) => t.kind === "spade" ? { ...t, name: "Naipes de baralho" } : t.kind === "faceGrin" ? { ...t, name: "Emoções" } : t),
];

/** Human name of a texture as shown by Inspecionar, e.g. "Linhas (Horizontal)" or "Estrelas, contorno". */
export function textureName(t: Texture): string {
  const sub = (group: string, list: { kind: TextureKind; name: string }[]) => `${tr(group)} (${tr(list.find((x) => x.kind === t.kind)?.name ?? t.kind)})`;
  let name: string;
  if (t.kind === "text") name = tr("Texto “{text}”", { text: t.text ?? "" });
  else if (t.kind === "emoji") name = tr("Emoji {text}", { text: t.text ?? "" });
  else if (t.kind === "starline") name = tr("Estrelas");
  else if (isLineKind(t.kind)) name = sub("Linhas", LINE_KINDS);
  else if (isNoteKind(t.kind)) name = sub("Notas musicais", NOTE_KINDS);
  else if (isSuitKind(t.kind)) name = sub("Naipes de baralho", SUIT_KINDS);
  else if (isFaceKind(t.kind)) name = sub("Emoções", FACE_KINDS);
  else name = tr(TEXTURES.find((x) => x.kind === t.kind)?.name ?? t.kind);
  if (t.kind === "starline" || (t.outline && FILLABLE.includes(t.kind))) name = tr("{name}, contorno", { name });
  return name;
}

export const DEFAULT_TEXTURE: Texture = { kind: "diag", color: "#1f2a37", opacity: 0.6, size: 0.5, density: 5 };

/** Size of one pattern cell in map units (MAP_W = 2000). */
export const cellSize = (t: Texture) => 144 / Math.min(10, Math.max(1, t.density));
export const cellHeight = (t: Texture) => cellSize(t) * (t.kind === "hex" ? Math.sqrt(3) / 3 : 1);
export const textureKey = (t: Texture) => [t.kind, t.color.replace(/[^a-zA-Z0-9]/g, ""), t.opacity, t.size, t.density, t.outline && FILLABLE.includes(t.kind) ? "o" : "f", isGlyphKind(t.kind) ? encodeURIComponent(t.text ?? "") + fontEpoch : ""].join("-");

export const TILE_PX = 192;
/** Pattern id including rotation, shared by the SVG editor defs and fills. */
export const patternId = (t: Texture) => `tx-${textureKey(t)}-r${Math.round(t.angle ?? 0)}`;

/** Identical placement in map units for SVG and PNG; fits inside the mainland. */
export function singlePlacement(c: { cx: number; cy: number; size: number; symbol?: { x: number; y: number; radius: number } | undefined }) {
  const a = c.symbol ?? { x: c.cx, y: c.cy, radius: c.size / 8 };
  const size = Math.max(0.01, Math.min(144, a.radius * 1.35));
  return { x: a.x - size / 2, y: a.y - size / 2, size };
}

/** Draws one seamless cell of the pattern on a TILE_PX square. */
export function drawCell(g: CanvasRenderingContext2D, t: Texture, S = TILE_PX, preview = false) {
  const H = t.kind === "hex" && !preview ? Math.round(S * Math.sqrt(3) / 3) : S;
  g.save();
  g.clearRect(0, 0, S, H);
  g.globalAlpha = t.opacity;
  g.fillStyle = t.color;
  g.strokeStyle = t.color;
  g.lineCap = "round";
  g.lineJoin = "round";
  const c = S / 2, r = S * 0.32;
  const lw = S * (0.015 + 0.1 * t.size);
  g.lineWidth = lw;
  const line = (pts: number[][]) => { g.beginPath(); pts.forEach(([x = 0, y = 0], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const outline = !!t.outline && FILLABLE.includes(t.kind);
  const symbol = () => { g.closePath(); if (outline) { g.lineWidth = lw * 0.7; g.stroke(); return; } g.save(); g.globalAlpha = 1; g.fill(); g.stroke(); g.globalCompositeOperation = "destination-in"; g.globalAlpha = t.opacity; g.fillRect(0, 0, S, H); g.restore(); };
  if (isFaceKind(t.kind)) {
    g.save(); g.globalAlpha = 1; g.lineWidth = lw * 0.6; drawFace(g, t.kind, c, r);
    g.globalCompositeOperation = "destination-in"; g.globalAlpha = t.opacity; g.fillRect(0, 0, S, H); g.restore();
  }
  switch (t.kind) {
    case "circles": g.beginPath(); g.arc(c, c, r * 0.7, 0, Math.PI * 2); symbol(); break;
    case "grid": { const a = preview ? S * 0.14 : 0, b = S - a; g.beginPath(); g.moveTo(a, c); g.lineTo(b, c); g.moveTo(c, a); g.lineTo(c, b); g.stroke(); break; }
    case "horiz": line(preview ? [[S * 0.14, c], [S * 0.86, c]] : [[0, c], [S, c]]); break;
    case "vert": line(preview ? [[c, S * 0.14], [c, S * 0.86]] : [[c, 0], [c, S]]); break;
    case "diag": if (preview) line([[S * 0.2, S * 0.8], [S * 0.8, S * 0.2]]); else { g.beginPath(); for (const offset of [0, S, 2 * S]) { g.moveTo(-S, offset + S); g.lineTo(2 * S, offset - 2 * S); } g.stroke(); } break;
    case "checker": { const inset = S * 0.15 * (1 - t.size); g.beginPath(); if (preview) g.rect(c - r, c - r, 2 * r, 2 * r); else { const o = outline ? Math.max(inset, lw * 0.4) : inset; g.rect(o, o, c - 2 * o, c - 2 * o); g.rect(c + o, c + o, c - 2 * o, c - 2 * o); } if (outline) { g.lineWidth = lw * 0.7; g.stroke(); } else g.fill(); break; }
    case "suitDiamond": {
      // Card-suit diamond: tall, narrow, with subtly concave sides.
      const w = r * 0.65;
      g.beginPath(); g.moveTo(c, c - r);
      g.quadraticCurveTo(c + w * 0.35, c - r * 0.3, c + w, c);
      g.quadraticCurveTo(c + w * 0.35, c + r * 0.3, c, c + r);
      g.quadraticCurveTo(c - w * 0.35, c + r * 0.3, c - w, c);
      g.quadraticCurveTo(c - w * 0.35, c - r * 0.3, c, c - r);
      symbol(); break;
    }
    case "diamond": g.beginPath(); g.moveTo(c, c - r); g.lineTo(c + r, c); g.lineTo(c, c + r); g.lineTo(c - r, c); symbol(); break;
    case "zigzag": g.lineWidth = lw * 0.8; if (preview) { g.save(); g.translate(c, c); g.scale(0.72, 0.72); g.translate(-c, -c); } line([[0, c + r / 2], [S / 4, c - r / 2], [S / 2, c + r / 2], [(3 * S) / 4, c - r / 2], [S, c + r / 2]]); if (preview) g.restore(); break;
    case "plus": { const a = r, w = lw; g.beginPath(); g.rect(c - a, c - w, 2 * a, 2 * w); g.rect(c - w, c - a, 2 * w, 2 * a); g.fill(); break; }
    case "star": {
      g.beginPath();
      for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.42 : r; const a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(c + rr * Math.cos(a), c + rr * Math.sin(a)); }
      symbol(); break;
    }
    case "heart": {
      // Five-petal flower with a hollow centre.
      g.beginPath();
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5, px = c + r * 0.52 * Math.cos(a), py = c + r * 0.52 * Math.sin(a); g.moveTo(px + r * 0.42, py); g.arc(px, py, r * 0.42, 0, Math.PI * 2); }
      g.lineWidth = lw * 0.4; symbol();
      if (!outline) { g.save(); g.globalCompositeOperation = "destination-out"; g.globalAlpha = 1; g.beginPath(); g.arc(c, c, r * 0.2, 0, Math.PI * 2); g.fill(); g.restore(); g.beginPath(); g.arc(c, c, r * 0.12, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case "suitHeart": {
      const k = r / 1.1;
      g.beginPath();
      g.moveTo(c, c + k * 0.9);
      g.bezierCurveTo(c - k * 1.4, c, c - k * 0.8, c - k * 1.1, c, c - k * 0.45);
      g.bezierCurveTo(c + k * 0.8, c - k * 1.1, c + k * 1.4, c, c, c + k * 0.9);
      symbol(); break;
    }
    case "spade": {
      g.beginPath(); g.moveTo(c, c - r);
      g.bezierCurveTo(c - r * 0.4, c - r * 0.5, c - r * 1.4, c + r * 0.2, c - r * 0.65, c + r * 0.45);
      g.quadraticCurveTo(c - r * 0.25, c + r * 0.6, c - r * 0.12, c + r * 0.2);
      g.quadraticCurveTo(c - r * 0.1, c + r * 0.65, c - r * 0.4, c + r * 0.9);
      g.lineTo(c + r * 0.4, c + r * 0.9);
      g.quadraticCurveTo(c + r * 0.1, c + r * 0.65, c + r * 0.12, c + r * 0.2);
      g.quadraticCurveTo(c + r * 0.25, c + r * 0.6, c + r * 0.65, c + r * 0.45);
      g.bezierCurveTo(c + r * 1.4, c + r * 0.2, c + r * 0.4, c - r * 0.5, c, c - r);
      symbol(); break;
    }
    case "club": {
      g.beginPath(); g.moveTo(c - r * 0.4, c + r * 0.9);
      g.quadraticCurveTo(c - r * 0.05, c + r * 0.55, c - r * 0.12, c + r * 0.12);
      g.bezierCurveTo(c - r * 0.55, c + r * 0.75, c - r * 1.25, c + r * 0.15, c - r * 0.8, c - r * 0.3);
      g.quadraticCurveTo(c - r * 0.5, c - r * 0.55, c - r * 0.25, c - r * 0.25);
      g.bezierCurveTo(c - r * 0.95, c - r * 1.2, c + r * 0.95, c - r * 1.2, c + r * 0.25, c - r * 0.25);
      g.quadraticCurveTo(c + r * 0.5, c - r * 0.55, c + r * 0.8, c - r * 0.3);
      g.bezierCurveTo(c + r * 1.25, c + r * 0.15, c + r * 0.55, c + r * 0.75, c + r * 0.12, c + r * 0.12);
      g.quadraticCurveTo(c + r * 0.05, c + r * 0.55, c + r * 0.4, c + r * 0.9);
      symbol(); break;
    }
    case "paw": {
      g.beginPath();
      g.moveTo(c, c + r * 0.12);
      g.bezierCurveTo(c - r * 0.25, c - r * 0.08, c - r * 0.72, c + r * 0.65, c - r * 0.38, c + r * 0.78);
      g.bezierCurveTo(c - r * 0.15, c + r * 0.9, c - r * 0.12, c + r * 0.65, c, c + r * 0.68);
      g.bezierCurveTo(c + r * 0.12, c + r * 0.65, c + r * 0.15, c + r * 0.9, c + r * 0.38, c + r * 0.78);
      g.bezierCurveTo(c + r * 0.72, c + r * 0.65, c + r * 0.25, c - r * 0.08, c, c + r * 0.12);
      g.closePath();
      for (const [dx = 0, dy = 0, angle = 0] of [[-0.7, -0.12, -0.4], [-0.27, -0.59, -0.15], [0.27, -0.59, 0.15], [0.7, -0.12, 0.4]]) { const x = c + dx * r, y = c + dy * r; g.moveTo(x + r * 0.19, y); g.ellipse(x, y, r * 0.19, r * 0.25, angle, 0, Math.PI * 2); g.closePath(); }
      g.lineWidth = lw * 0.4; symbol();
      break;
    }
    case "feather": {
      g.save(); g.translate(c, c); g.rotate(-Math.PI / 4);
      g.beginPath(); g.ellipse(0, 0, r * 0.32, r, 0, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = "destination-out"; g.lineWidth = Math.max(1, lw * 0.35);
      g.beginPath(); g.moveTo(0, -r); g.lineTo(0, r); g.stroke();
      g.globalCompositeOperation = "source-over"; g.globalAlpha = t.opacity;
      g.beginPath(); g.moveTo(0, r * 0.7); g.lineTo(0, r * 1.25); g.stroke();
      g.restore(); break;
    }
    case "hex": {
      g.lineWidth = lw * 0.65;
      g.beginPath();
      if (preview) {
        for (let i = 0; i < 6; i++) { const a = Math.PI * i / 3; const x = c + r * Math.cos(a), y = c + r * Math.sin(a); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
        if (!outline) { g.lineWidth = lw * 0.4; symbol(); break; }
        g.closePath();
      } else {
        // Seamless honeycomb: unique edges of two regular hexagons, drawn with wrapped copies so tile edges never thin out.
        const R = S / 3;
        for (const ox of [-S, 0, S]) for (const oy of [-H, 0, H]) {
          g.moveTo(ox, oy + H / 2); g.lineTo(ox + R / 2, oy); g.lineTo(ox + 1.5 * R, oy); g.lineTo(ox + 2 * R, oy + H / 2); g.lineTo(ox + 1.5 * R, oy + H); g.lineTo(ox + R / 2, oy + H); g.closePath();
          g.moveTo(ox + 2 * R, oy + H / 2); g.lineTo(ox + S, oy + H / 2);
        }
      }
      g.stroke();
      break;
    }
    case "sparkle": {
      g.beginPath();
      const q = r * 0.12;
      g.moveTo(c, c - r);
      g.quadraticCurveTo(c + q, c - q, c + r, c); g.quadraticCurveTo(c + q, c + q, c, c + r);
      g.quadraticCurveTo(c - q, c + q, c - r, c); g.quadraticCurveTo(c - q, c - q, c, c - r);
      g.lineWidth = lw * 0.4; symbol(); break;
    }
    case "moon": {
      g.save(); g.globalAlpha = 1;
      g.beginPath(); g.arc(c, c, r * 0.85, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = "destination-out";
      g.beginPath(); g.arc(c + r * 0.42, c - r * 0.22, r * 0.72, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = "destination-in"; g.globalAlpha = t.opacity; g.fillRect(0, 0, S, H);
      g.restore(); break;
    }
    case "starline": {
      g.beginPath();
      for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r; const a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(c + rr * Math.cos(a), c + rr * Math.sin(a)); }
      g.closePath(); g.lineWidth = lw * 0.7; g.stroke(); break;
    }
    case "leaf": {
      g.save(); g.globalAlpha = 1;
      const spread = 0.26 + t.size * 0.18;
      g.beginPath();
      // Three pointed leaves meeting at the base, with narrow vein-shaped gaps.
      g.moveTo(c, c + r * 0.05);
      g.bezierCurveTo(c - r * spread, c - r * 0.35, c - r * spread, c - r * 0.7, c, c - r);
      g.bezierCurveTo(c + r * spread, c - r * 0.7, c + r * spread, c - r * 0.35, c, c + r * 0.05);
      g.closePath();
      g.moveTo(c - r * 0.04, c + r * 0.82);
      g.bezierCurveTo(c - r * (0.7 + spread), c + r * 0.85, c - r * 0.98, c + r * 0.3, c - r, c - r * 0.24);
      g.bezierCurveTo(c - r * 0.45, c - r * 0.2, c - r * 0.1, c + r * 0.3, c - r * 0.04, c + r * 0.82);
      g.closePath();
      g.moveTo(c + r * 0.04, c + r * 0.82);
      g.bezierCurveTo(c + r * 0.1, c + r * 0.3, c + r * 0.45, c - r * 0.2, c + r, c - r * 0.24);
      g.bezierCurveTo(c + r * 0.98, c + r * 0.3, c + r * (0.7 + spread), c + r * 0.85, c + r * 0.04, c + r * 0.82);
      g.closePath(); g.fill();
      g.lineWidth = lw * 0.3;
      g.beginPath(); g.moveTo(c, c + r * 0.04); g.lineTo(c, c + r * 0.8); g.stroke();
      g.globalCompositeOperation = "destination-in"; g.globalAlpha = t.opacity; g.fillRect(0, 0, S, H);
      g.restore(); break;
    }
    case "note": {
      g.save(); g.globalAlpha = 1; g.lineWidth = Math.max(1, lw * 0.6);
      const hx = c - r * 0.25, hy = c + r * 0.6, sx = hx + r * 0.3;
      g.beginPath(); g.ellipse(hx, hy, r * 0.33, r * 0.24, -0.4, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(sx, hy - r * 0.05); g.lineTo(sx, c - r); g.quadraticCurveTo(sx + r * 0.2, c - r * 0.5, sx + r * 0.6, c - r * 0.35); g.stroke();
      g.globalCompositeOperation = "destination-in"; g.globalAlpha = t.opacity; g.fillRect(0, 0, S, H);
      g.restore(); break;
    }
    case "waves": {
      g.lineWidth = lw * 0.8; if (preview) { g.translate(c, c); g.scale(0.72, 0.72); g.translate(-c, -c); } g.beginPath();
      for (let i = 0; i <= 48; i++) { const x = (i / 48) * S, y = c + Math.sin((i / 48) * Math.PI * 2) * r * 0.45; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke(); break;
    }
    case "curve": {
      g.lineWidth = lw * 0.8; if (preview) { g.translate(c, c); g.scale(0.72, 0.72); g.translate(-c, -c); } g.beginPath();
      // two half-cell arches per tile, alternating up and down: seamless S-curves
      g.moveTo(0, c); g.bezierCurveTo(S * 0.17, c - r, S * 0.33, c - r, S / 2, c); g.bezierCurveTo(S * 0.67, c + r, S * 0.83, c + r, S, c);
      g.stroke(); break;
    }
    case "snowflake": {
      g.lineWidth = lw * 0.55; g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3, ca = Math.cos(a), sa = Math.sin(a);
        g.moveTo(c, c); g.lineTo(c + r * ca, c + r * sa);
        const bx = c + r * 0.55 * ca, by = c + r * 0.55 * sa;
        for (const d of [-1, 1]) { const b = a + d * 0.7; g.moveTo(bx, by); g.lineTo(bx + r * 0.3 * Math.cos(b), by + r * 0.3 * Math.sin(b)); }
      }
      g.stroke(); break;
    }
    case "dots": {
      g.save(); g.globalAlpha = 1; g.beginPath();
      const d = r * (0.12 + 0.18 * t.size);
      for (const [x, y] of [[S / 4, S / 4], [(3 * S) / 4, (3 * S) / 4], [(3 * S) / 4, S / 4], [S / 4, (3 * S) / 4]] as const) { g.moveTo(x + d, y); g.arc(x, y, d, 0, Math.PI * 2); }
      g.fill(); g.globalCompositeOperation = "destination-in"; g.globalAlpha = t.opacity; g.fillRect(0, 0, S, H);
      g.restore(); break;
    }
    case "spiral": {
      g.lineWidth = lw * 0.55; g.beginPath();
      for (let i = 0; i <= 120; i++) { const a = (i / 120) * Math.PI * 6, rr = (i / 120) * r; const x = c + rr * Math.cos(a), y = c + rr * Math.sin(a); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke(); break;
    }
    case "semicircle": {
      // Ginkgo leaf: broad fan with a gently scalloped rim, concave sides and a tapering stalk.
      g.beginPath();
      g.moveTo(c - r * 0.06, c + r * 0.95);
      g.quadraticCurveTo(c - r * 0.08, c + r * 0.45, c - r * 0.25, c + r * 0.25);
      g.bezierCurveTo(c - r * 0.55, c - r * 0.02, c - r * 1.0, c + r * 0.05, c - r * 1.02, c - r * 0.3);
      g.bezierCurveTo(c - r * 1.0, c - r * 0.85, c - r * 0.4, c - r * 1.0, c, c - r * 0.98);
      g.bezierCurveTo(c + r * 0.4, c - r * 1.0, c + r * 1.0, c - r * 0.85, c + r * 1.02, c - r * 0.3);
      g.bezierCurveTo(c + r * 1.0, c + r * 0.05, c + r * 0.55, c - r * 0.02, c + r * 0.25, c + r * 0.25);
      g.quadraticCurveTo(c + r * 0.08, c + r * 0.45, c + r * 0.06, c + r * 0.95);
      g.quadraticCurveTo(c, c + r * 1.04, c - r * 0.06, c + r * 0.95);
      g.lineWidth = lw * 0.4; symbol(); break;
    }
    case "note16":
    case "beamed": {
      g.save(); g.globalAlpha = 1; g.lineWidth = Math.max(1, lw * 0.5);
      const head = (x: number, y: number) => { g.beginPath(); g.ellipse(x, y, r * 0.28, r * 0.2, -0.4, 0, Math.PI * 2); g.fill(); };
      if (t.kind === "note16") {
        // one filled head, stem up, two flags
        const hx = c - r * 0.2, hy = c + r * 0.62, sx = hx + r * 0.25, top = c - r;
        head(hx, hy);
        g.beginPath(); g.moveTo(sx, hy - r * 0.05); g.lineTo(sx, top); g.stroke();
        for (const off of [0, r * 0.38]) { g.beginPath(); g.moveTo(sx, top + off); g.bezierCurveTo(sx + r * 0.15, top + off + r * 0.25, sx + r * 0.6, top + off + r * 0.3, sx + r * 0.45, top + off + r * 0.7); g.bezierCurveTo(sx + r * 0.5, top + off + r * 0.4, sx + r * 0.2, top + off + r * 0.35, sx, top + off + r * 0.32); g.fill(); }
      } else {
        // two heads joined by a slanted beam
        const lx = c - r * 0.75, rx = c + r * 0.45, ly = c + r * 0.72, ry = c + r * 0.42;
        head(lx, ly); head(rx, ry);
        const lt = c - r * 0.55, rt = c - r * 0.95, sl = lx + r * 0.25, sr = rx + r * 0.25;
        g.beginPath(); g.moveTo(sl, ly - r * 0.05); g.lineTo(sl, lt); g.moveTo(sr, ry - r * 0.05); g.lineTo(sr, rt); g.stroke();
        const bw = r * 0.22;
        g.beginPath(); g.moveTo(sl - g.lineWidth / 2, lt); g.lineTo(sr + g.lineWidth / 2, rt); g.lineTo(sr + g.lineWidth / 2, rt + bw); g.lineTo(sl - g.lineWidth / 2, lt + bw); g.closePath(); g.fill();
      }
      g.globalCompositeOperation = "destination-in"; g.globalAlpha = t.opacity; g.fillRect(0, 0, S, H);
      g.restore(); break;
    }
    case "treble": {
      g.save(); g.globalAlpha = 1; g.lineWidth = Math.max(1, lw * 0.55);
      const k = r / 1.05, x = c + k * 0.05;
      g.beginPath();
      // tail curl → vertical spine → top loop → big body spiral around the G line
      g.moveTo(x - k * 0.28, c + k * 0.95);
      g.bezierCurveTo(x - k * 0.3, c + k * 1.15, x + k * 0.1, c + k * 1.15, x + k * 0.08, c + k * 0.8);
      g.lineTo(x - k * 0.08, c - k * 0.6);
      g.bezierCurveTo(x - k * 0.12, c - k * 0.95, x + k * 0.3, c - k * 1.15, x + k * 0.28, c - k * 0.78);
      g.bezierCurveTo(x + k * 0.25, c - k * 0.45, x - k * 0.55, c - k * 0.15, x - k * 0.55, c + k * 0.3);
      g.bezierCurveTo(x - k * 0.55, c + k * 0.65, x + k * 0.5, c + k * 0.7, x + k * 0.48, c + k * 0.28);
      g.bezierCurveTo(x + k * 0.45, c - k * 0.05, x - k * 0.15, c - k * 0.05, x - k * 0.15, c + k * 0.28);
      g.bezierCurveTo(x - k * 0.15, c + k * 0.42, x, c + k * 0.48, x + k * 0.08, c + k * 0.45);
      g.stroke();
      g.beginPath(); g.arc(x - k * 0.2, c + k * 0.95, k * 0.12, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = "destination-in"; g.globalAlpha = t.opacity; g.fillRect(0, 0, S, H);
      g.restore(); break;
    }
    case "triangle": {
      g.beginPath(); g.moveTo(c, c - r * 0.85); g.lineTo(c + r * 0.95, c + r * 0.7); g.lineTo(c - r * 0.95, c + r * 0.7);
      g.lineWidth = lw * 0.4; symbol(); break;
    }
  }
  g.restore();
}

/** Facial lines only (eyes, brows, mouth) for the "Emoções" pattern. */
function drawFace(g: CanvasRenderingContext2D, kind: TextureKind, c: number, r: number) {
  const L = c - r * 0.42, R = c + r * 0.42, ey = c - r * 0.12, my = c + r * 0.4;
  const P = (...pts: number[][]) => { g.beginPath(); pts.forEach(([x = 0, y = 0], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const arc = (x: number, y: number, rad: number, a0 = 0, a1 = Math.PI * 2) => { g.beginPath(); g.arc(x, y, rad, a0, a1); g.stroke(); };
  const both = (f: (x: number, s: number) => void) => { f(L, -1); f(R, 1); };
  const dots = () => both((x) => P([x, ey - r * 0.1], [x, ey + r * 0.1]));
  const ovals = () => both((x) => { g.beginPath(); g.ellipse(x, ey, r * 0.1, r * 0.17, 0, 0, Math.PI * 2); g.stroke(); });
  const curve = (w: number, d: number, y = my) => { g.beginPath(); g.moveTo(c - w, y); g.quadraticCurveTo(c, y + d, c + w, y); g.stroke(); };
  const open = () => { g.beginPath(); g.moveTo(c - r * 0.45, my - r * 0.1); g.lineTo(c + r * 0.45, my - r * 0.1); g.quadraticCurveTo(c, my + r * 0.65, c - r * 0.45, my - r * 0.1); g.closePath(); g.stroke(); };
  const brows = (inner: number, outer: number) => both((x, s) => P([x + s * r * 0.2, ey - r * outer], [x - s * r * 0.12, ey - r * inner]));
  const zig = (y: number, w: number, a: number) => { const n = 6, pts: number[][] = []; for (let i = 0; i <= n; i++) pts.push([c - w + (2 * w * i) / n, y + (i % 2 ? -a : a)]); P(...pts); };
  switch (kind) {
    case "faceGrin": dots(); open(); break;
    case "faceSmile": ovals(); open(); both((x, s) => arc(x, ey - r * 0.32, r * 0.14, Math.PI * (s < 0 ? 1.2 : 1.3), Math.PI * (s < 0 ? 1.7 : 1.8))); break;
    case "faceLove": both((x) => { const k = r * 0.17, y = ey - k * 0.2; g.beginPath(); g.moveTo(x, y + k); g.bezierCurveTo(x - k * 1.6, y - k * 0.1, x - k * 0.7, y - k * 1.2, x, y - k * 0.35); g.bezierCurveTo(x + k * 0.7, y - k * 1.2, x + k * 1.6, y - k * 0.1, x, y + k); g.stroke(); }); open(); break;
    case "faceHush": dots(); both((x) => arc(x, ey - r * 0.12, r * 0.18, Math.PI * 1.2, Math.PI * 1.8)); arc(c, my, r * 0.13); break;
    case "faceNeutral": dots(); P([c - r * 0.32, my], [c + r * 0.32, my]); break;
    case "faceRoll": both((x) => { arc(x, ey, r * 0.17); P([x - r * 0.06, ey - r * 0.1], [x + r * 0.06, ey - r * 0.1]); }); P([c - r * 0.25, my + r * 0.04], [c + r * 0.25, my - r * 0.04]); break;
    case "facePlead": both((x) => { arc(x, ey + r * 0.02, r * 0.18); arc(x + r * 0.05, ey - r * 0.04, r * 0.05); }); brows(0.36, 0.26); curve(r * 0.18, -r * 0.14, my + r * 0.06); break;
    case "faceFrown": dots(); curve(r * 0.32, -r * 0.3, my + r * 0.12); break;
    case "faceConfound": both((x, s) => P([x + s * r * 0.1, ey - r * 0.12], [x - s * r * 0.1, ey], [x + s * r * 0.1, ey + r * 0.12])); zig(my, r * 0.34, r * 0.08); break;
    case "faceSick": both((x, s) => P([x - r * 0.13, ey + s * r * 0.0 - r * 0.04], [x + r * 0.13, ey + r * 0.04])); { const pts: number[][] = []; for (let i = 0; i <= 16; i++) pts.push([c - r * 0.36 + (r * 0.72 * i) / 16, my + Math.sin((i / 16) * Math.PI * 3) * r * 0.07]); P(...pts); } break;
    case "faceAngry": dots(); brows(0.2, 0.36); curve(r * 0.3, -r * 0.2, my + r * 0.1); break;
    case "faceRage": dots(); brows(0.16, 0.42); g.beginPath(); g.rect(c - r * 0.36, my - r * 0.1, r * 0.72, r * 0.26); g.stroke(); zig(my + r * 0.03, r * 0.3, r * 0.06); break;
    default: break;
  }
}

const urlCache = new Map<string, string>();
export function textureDataUrl(t: Texture, preview = false): string {
  const k = `${textureKey(t)}-${preview}`;
  let u = urlCache.get(k);
  if (!u) {
    const cv = document.createElement("canvas");
    cv.width = TILE_PX;
    cv.height = preview || t.kind !== "hex" ? TILE_PX : Math.round(TILE_PX * Math.sqrt(3) / 3);
    const ctx = cv.getContext("2d");
    if (!ctx) return "";
    drawCell(ctx, t, TILE_PX, preview);
    u = cv.toDataURL();
    if (urlCache.size >= 256) urlCache.clear();
    urlCache.set(k, u);
  }
  return u;
}

/** Canvas pattern sized for a map drawn `width` px wide (MAP_W map units). */
export function texturePattern(ctx: CanvasRenderingContext2D, t: Texture, width: number, mapW: number) {
  const res = Math.min(512, Math.max(TILE_PX, Math.ceil((cellSize(t) * width) / mapW) * 2));
  const cv = document.createElement("canvas");
  cv.width = res;
  cv.height = t.kind === "hex" ? Math.round(res * Math.sqrt(3) / 3) : res;
  const g = cv.getContext("2d");
  if (!g) throw new Error("Canvas indisponível");
  drawCell(g, t, res);
  const p = ctx.createPattern(cv, "repeat");
  if (!p) throw new Error("Textura indisponível");
  const sx = (cellSize(t) * width) / mapW / res;
  const sy = (cellHeight(t) * width) / mapW / cv.height;
  p.setTransform(new DOMMatrix().rotate(t.angle ?? 0).multiply(new DOMMatrix([sx, 0, 0, sy, 0, 0])));
  return p;
}
