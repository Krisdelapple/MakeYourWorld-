import { describe, it, expect } from "vitest";
import { newDoc, paintCountry, setCountryTexture, eraseCountry, setCountryNote, countryInfo, bucketPaint } from "@/lib/map-state";
import { DEFAULT_TEXTURE } from "@/lib/textures";

describe("v2.0 country tools", () => {
  it("eraser removes colour and pattern but keeps description and legend", () => {
    let d = paintCountry(newDoc(), "BRA", "#ff0000");
    d = setCountryTexture(d, "BRA", DEFAULT_TEXTURE);
    d = setCountryNote(d, "BRA", "Maior país da América do Sul");
    d = { ...d, legend: [{ id: "1", color: "#ff0000", label: "Visitado" }] };
    const e = eraseCountry(d, "BRA");
    expect(e.colors["BRA"]).toBeUndefined();
    expect(e.textures?.["BRA"]).toBeUndefined();
    expect(e.notes?.["BRA"]).toBe("Maior país da América do Sul");
    expect(e.legend).toHaveLength(1);
  });
  it("description survives saving as JSON", () => {
    const d = setCountryNote(newDoc(), "FRA", "Paris");
    expect(JSON.parse(JSON.stringify(d)).notes).toEqual({ FRA: "Paris" });
  });
  it("empty description is cleared", () => {
    expect(setCountryNote(setCountryNote(newDoc(), "FRA", "x"), "FRA", "  ").notes).toEqual({});
  });
  it("inspect info omits empty fields", () => {
    expect(countryInfo(newDoc(), "BRA", "Brasil")).toEqual({ name: "Brasil" });
    let d = paintCountry(newDoc(), "BRA", "#FF0000");
    d = { ...setCountryNote(d, "BRA", "Oi"), legend: [{ id: "1", color: "#ff0000", label: "Visitado" }] };
    expect(countryInfo(d, "BRA", "Brasil")).toEqual({ name: "Brasil", color: "#FF0000", legend: "Visitado", note: "Oi" });
  });
  it("inspect shows the pattern name and only matches a legend with the same colour and pattern", () => {
    const star = { ...DEFAULT_TEXTURE, kind: "star" as const, color: "#000000" };
    let d = setCountryTexture(paintCountry(newDoc(), "BRA", "#ff0000"), "BRA", star);
    d = { ...d, legend: [{ id: "1", color: "#ff0000", label: "Só cor" }, { id: "2", color: "#ff0000", label: "Cor e estrela", texture: star }] };
    expect(countryInfo(d, "BRA", "Brasil")).toMatchObject({ color: "#FF0000", pattern: "Estrelas", legend: "Cor e estrela" });
    const plain = paintCountry(newDoc(), "ARG", "#ff0000");
    expect(countryInfo({ ...plain, legend: d.legend }, "ARG", "Argentina")).toEqual({ name: "Argentina", color: "#FF0000", legend: "Só cor" });
    expect(countryInfo(setCountryTexture(d, "BRA", { ...star, outline: true }), "BRA", "Brasil").legend).toBeUndefined();
    expect(countryInfo(setCountryTexture(d, "BRA", { ...DEFAULT_TEXTURE, kind: "vert" }), "BRA", "Brasil").pattern).toBe("Linhas (Vertical)");
  });
  it("paint bucket applies its colour and pattern together in one undo step", () => {
    const star = { ...DEFAULT_TEXTURE, kind: "star" as const };
    const d = bucketPaint(newDoc(), "BRA", "#00ff00", star);
    expect(d.colors).toEqual({ BRA: "#00ff00" });
    expect(d.textures?.["BRA"]?.kind).toBe("star");
    expect(bucketPaint(newDoc(), "BRA", "#00ff00", null).textures?.["BRA"]).toBeUndefined();
  });
});

describe("v1.5", () => {
  it("eyedropper copies colour and pattern, and clears the pattern when the source has none", async () => {
    const { copyLook } = await import("@/lib/map-state");
    const star = { ...DEFAULT_TEXTURE, kind: "star" as const, density: 0 };
    const d = copyLook(newDoc(), "BRA", "#ff0000", star);
    expect(d.colors["BRA"]).toBe("#ff0000");
    expect(d.textures?.["BRA"]).toEqual(star);
    expect(copyLook(d, "BRA", "#00ff00", undefined).textures?.["BRA"]).toBeUndefined();
  });
  it("continent chips: picking all eight collapses to Todos, picking one leaves Todos", async () => {
    const { toggleContinent, CONTINENTS } = await import("@/lib/world");
    const keys = Object.keys(CONTINENTS);
    expect(keys).toHaveLength(8);
    let s = new Set<string>();
    s = toggleContinent(s, "Europe");
    expect([...s]).toEqual(["Europe"]);
    for (const k of keys) if (k !== "Europe") s = toggleContinent(s, k);
    expect(s.size).toBe(0);
    expect(toggleContinent(new Set(["Asia"]), null).size).toBe(0);
  });
});
