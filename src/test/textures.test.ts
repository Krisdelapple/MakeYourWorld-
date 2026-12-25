import { describe, expect, it, vi } from "vitest";
import { cellSize, cellHeight, DEFAULT_TEXTURE, drawCell, TEXTURES, textureKey, singlePlacement, PICKER_TEXTURES, SUIT_KINDS } from "@/lib/textures";
import { newDoc, setCountryTexture, paintCountry, saveMap, listMaps } from "@/lib/map-state";

function context() {
  return new Proxy({ globalAlpha: 1 }, { get(target, key) { if (!Reflect.has(target, key)) Reflect.set(target, key, vi.fn()); return Reflect.get(target, key); }, set(target, key, value) { return Reflect.set(target, key, value); } }) as unknown as CanvasRenderingContext2D;
}

describe("texture rules", () => {
  it.each(TEXTURES)("increasing quantity creates more $name repeats", ({ kind }) => {
    const sparse = { ...DEFAULT_TEXTURE, kind, density: 1 };
    const dense = { ...sparse, density: 10 };
    expect(cellSize(sparse)).toBe(144);
    expect(cellSize(dense)).toBe(14.4);
    expect(cellSize(sparse) / cellSize(dense)).toBe(10);
  });
  it.each(["paint", "erase"] as const)("blocks all texture changes in %s bucket mode", (bucket) => {
    const doc = setCountryTexture(newDoc(), "BRA", DEFAULT_TEXTURE);
    expect(setCountryTexture(doc, "BRA", { ...DEFAULT_TEXTURE, kind: "paw" }, bucket)).toBe(doc);
    expect(setCountryTexture(doc, "BRA", null, bucket)).toBe(doc);
    expect(setCountryTexture(doc, "USA", DEFAULT_TEXTURE, bucket)).toBe(doc);
  });
  it("draws plus as a single fill, avoiding doubled center opacity", () => {
    const g = context();
    drawCell(g, { ...DEFAULT_TEXTURE, kind: "plus", opacity: 0.5 });
    expect(g.fill).toHaveBeenCalledTimes(1);
    expect(g.fillRect).not.toHaveBeenCalled();
    expect(g.stroke).not.toHaveBeenCalled();
  });
  it("uses regular honeycomb proportions", () => {
    const hex = { ...DEFAULT_TEXTURE, kind: "hex" as const };
    expect(cellHeight(hex) / cellSize(hex)).toBeCloseTo(Math.sqrt(3) / 3);
  });
  it("does not alias distinct opacity or thickness values in the cache", () => {
    expect(textureKey({ ...DEFAULT_TEXTURE, opacity: 0.601 })).not.toBe(textureKey({ ...DEFAULT_TEXTURE, opacity: 0.604 }));
  });
  it.each(TEXTURES)("draws $name as a tile and individual preview", ({ kind }) => {
    const g = context();
    drawCell(g, { ...DEFAULT_TEXTURE, kind });
    drawCell(g, { ...DEFAULT_TEXTURE, kind }, 192, true);
    expect(g.clearRect).toHaveBeenCalledTimes(2);
    expect(vi.mocked(g.restore).mock.calls.length).toBe(vi.mocked(g.save).mock.calls.length);
  });
  it("preserves colors and paint history when editing and saving textures", () => {
    const original = paintCountry(newDoc(), "BRA", "#ff0000");
    const textured = setCountryTexture(original, "BRA", { ...DEFAULT_TEXTURE, kind: "paw" });
    saveMap(textured);
    const saved = listMaps().find((d) => d.id === textured.id);
    expect(saved?.textures?.["BRA"]?.kind).toBe("paw");
    expect(saved?.colors).toEqual({ BRA: "#ff0000" });
    expect(saved?.history).toEqual(original.history);
    expect(setCountryTexture(textured, "BRA", null).textures).toEqual({});
  });
});
describe("favorites", () => {
  it("toggles and persists favourite maps", async () => {
    const { toggleFavorite, loadFavorites } = await import("@/lib/map-state");
    toggleFavorite("m1");
    expect(loadFavorites()).toEqual(["m1"]);
    toggleFavorite("m1");
    expect(loadFavorites()).toEqual([]);
  });
});

describe("1.6 pattern options", () => {
  it("outline is part of the cache key only for fillable shapes", async () => {
    const { textureKey: k } = await import("@/lib/textures");
    expect(k({ ...DEFAULT_TEXTURE, kind: "star", outline: true })).not.toBe(k({ ...DEFAULT_TEXTURE, kind: "star" }));
    expect(k({ ...DEFAULT_TEXTURE, kind: "grid", outline: true })).toBe(k({ ...DEFAULT_TEXTURE, kind: "grid" }));
  });
  it("outline shapes are stroked, not filled", () => {
    const g = context();
    drawCell(g, { ...DEFAULT_TEXTURE, kind: "heart", outline: true });
    expect(g.fill).not.toHaveBeenCalled();
    expect(g.stroke).toHaveBeenCalled();
  });
});

describe("1.7 pattern rules", () => {
  it("replaces dots in the picker with one configurable suit entry", () => {
    expect(PICKER_TEXTURES.some((t) => t.kind === "dots")).toBe(false);
    expect(PICKER_TEXTURES.filter((t) => SUIT_KINDS.some((s) => s.kind === t.kind))).toEqual([{ kind: "spade", name: "Naipes de baralho" }]);
    expect(SUIT_KINDS.map((s) => s.kind)).toEqual(["spade", "club", "suitHeart", "suitDiamond"]);
  });
  it("stores Único below one without changing colors or paint history", () => {
    const doc = paintCountry(newDoc(), "BRA", "#ff0000");
    const result = setCountryTexture(doc, "BRA", { ...DEFAULT_TEXTURE, kind: "spade", density: 0 });
    saveMap(result);
    expect(listMaps().find((m) => m.id === result.id)?.textures?.["BRA"]?.density).toBe(0);
    expect(result.history).toEqual(doc.history);
    expect(result.colors).toEqual(doc.colors);
  });
  it("fits the single symbol square entirely inside the interior circle", () => {
    const a = singlePlacement({ cx: 0, cy: 0, size: 100, symbol: { x: 50, y: 60, radius: 10 } });
    expect(a).toEqual({ x: 43.25, y: 53.25, size: 13.5 });
    expect(Math.hypot(a.size / 2, a.size / 2)).toBeLessThan(10);
  });
});

describe("1.8 text and emoji rules", async () => {
  const { cleanText, cleanEmoji } = await import("@/lib/textures");
  it("text keeps at most 5 characters", () => { expect(cleanText("AB1#xyz")).toBe("AB1#x"); });
  it("emoji keeps a single emoji", () => { expect(cleanEmoji("🙂😀")).toBe("😀"); expect(cleanEmoji("abc")).toBe(""); });
  it("emoji rejects flags", () => { expect(cleanEmoji("🇧🇷")).toBe(""); expect(cleanEmoji("🏳️‍🌈")).toBe(""); });
});

describe("1.9 emotions and legend patterns", async () => {
  const { FACE_KINDS, PICKER_TEXTURES: P } = await import("@/lib/textures");
  const { legendStats } = await import("@/lib/stats");
  it("has the 12 requested emotions under one picker entry", () => {
    expect(FACE_KINDS.map((f) => f.name)).toEqual(["Feliz", "Alegre", "Apaixonado", "Surpreso", "Neutro", "Entediado", "Carente", "Triste", "Aflito", "Enjoado", "Bravo", "Raivoso"]);
    expect(P.filter((t) => FACE_KINDS.some((f) => f.kind === t.kind))).toEqual([{ kind: "faceGrin", name: "Emoções" }]);
  });
  it("statistics rows carry the legend pattern", () => {
    const doc = { ...newDoc(), legend: [{ id: "a", color: "#ff0000", label: "A", texture: { ...DEFAULT_TEXTURE, kind: "star" as const } }] };
    expect(legendStats(doc, ["BRA"], "#fff")[0]?.texture?.kind).toBe("star");
  });
});

describe("2.1 pattern fixes", () => {
  it("removes Penas from the picker", () => {
    expect(PICKER_TEXTURES.some((t) => t.kind === "feather")).toBe(false);
  });
  it("emotion names are words, never emojis", async () => {
    const { FACE_KINDS } = await import("@/lib/textures");
    for (const f of FACE_KINDS) expect(f.name).toMatch(/^[A-Za-zÀ-ÿ ]+$/);
  });
  it("draws the Aflito eyes as > <", () => {
    const g = context();
    const pts: [number, number][] = [];
    vi.mocked(g.moveTo).mockImplementation((x, y) => { pts.push([x, y]); });
    vi.mocked(g.lineTo).mockImplementation((x, y) => { pts.push([x, y]); });
    drawCell(g, { ...DEFAULT_TEXTURE, kind: "faceConfound" }, 192, true);
    const [l0, lTip, , r0, rTip] = pts;
    expect(lTip![0]).toBeGreaterThan(l0![0]);
    expect(rTip![0]).toBeLessThan(r0![0]);
  });
});
