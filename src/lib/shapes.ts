/** Unit-square geometry shared by the studio preview and PNG rendering. */
export const SHAPES = [
  { id: "rectangle", name: "Retângulo", path: "M0 0H100V100H0Z" },
  { id: "ellipse", name: "Elipse", path: "M100 50A50 50 0 1 1 0 50A50 50 0 1 1 100 50Z" },
  { id: "triangle", name: "Triângulo", path: "M50 0L100 100H0Z" },
  { id: "diamond", name: "Losango", path: "M50 0L100 50L50 100L0 50Z" },
  { id: "pentagon", name: "Pentágono", path: "M50 0L100 38L81 100H19L0 38Z" },
  { id: "hexagon", name: "Hexágono", path: "M25 0H75L100 50L75 100H25L0 50Z" },
  { id: "star", name: "Estrela", path: "M50 0L62 35L100 38L71 61L81 100L50 78L19 100L29 61L0 38L38 35Z" },
  { id: "arrow", name: "Seta", path: "M0 30H60V0L100 50L60 100V70H0Z" },
] as const;
export type ShapeType = (typeof SHAPES)[number]["id"];
export const shapeDefinition = (id: ShapeType) => SHAPES.find((s) => s.id === id) ?? SHAPES[0];
export const normalizeRotation = (degrees: number) => Number.isFinite(degrees) ? ((degrees % 360) + 360) % 360 : 0;

export function localDelta(dx: number, dy: number, degrees: number) {
  const a = degrees * Math.PI / 180;
  return { x: dx * Math.cos(a) + dy * Math.sin(a), y: -dx * Math.sin(a) + dy * Math.cos(a) };
}

/** Resize from the rotated bottom-right handle, keeping the opposite corner fixed. */
export function resizeShape(b: { x: number; y: number; w: number; h: number }, dx: number, dy: number, rotation: number, ratio?: number, axis?: "width" | "height") {
  const d = localDelta(dx, dy, rotation);
  const w = axis === "height" ? b.w : Math.max(24, b.w + d.x), h = axis === "width" ? b.h : Math.max(24, ratio ? w * ratio : b.h + d.y);
  const a = rotation * Math.PI / 180, dw = (w - b.w) / 2, dh = (h - b.h) / 2;
  return { x: b.x + dw * Math.cos(a) - dh * Math.sin(a) - dw, y: b.y + dw * Math.sin(a) + dh * Math.cos(a) - dh, w, h };
}