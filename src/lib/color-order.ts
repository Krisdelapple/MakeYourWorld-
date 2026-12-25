/** Relative luminance, with sRGB linearisation; document colours remain unchanged. */
export function luminance(hex: string): number {
  const raw = hex.replace(/^#/, "");
  const full = raw.length === 3 ? [...raw].map((c) => c + c).join("") : raw;
  if (!/^[\da-f]{6}$/i.test(full)) return -1;
  const linear = (at: number) => { const v = parseInt(full.slice(at, at + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return linear(0) * 0.2126 + linear(2) * 0.7152 + linear(4) * 0.0722;
}
export function lightToDark<T>(items: readonly T[], color: (item: T) => string): T[] {
  return [...items].sort((a, b) => luminance(color(b)) - luminance(color(a)));
}
