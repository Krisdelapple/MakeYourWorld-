import { describe, it, expect } from "vitest";
import { DEFAULT_TEXTURE } from "@/lib/textures";
import { exportBase, exportLegend, parseImport } from "@/lib/legend-codes";

const legend = [
  { id: "a", color: "#a0c4ff", label: "1 a 10" },
  { id: "b", color: "#5cb85c", label: "11 a 25" },
];
const countries = [{ id: "BRA", name: "Brasil" }, { id: "MEX", name: "México" }];

describe("legend codes", () => {
  it("exports number + first hex digit", () => {
    expect(exportLegend(legend)).toBe("01a — 1 a 10\n025 — 11 a 25");
  });
  it("imports countries with codes, ignoring accents", () => {
    const r = parseImport("Brasil - 025\nmexico - 01a", legend, countries);
    expect(r.matches.map((m) => [m.id, m.color])).toEqual([["BRA", "#5cb85c"], ["MEX", "#a0c4ff"]]);
    expect(r.errors).toEqual([]);
  });
  it("reports unknown country, missing legend and wrong letter", () => {
    const r = parseImport("Atlântida - 01a\nBrasil - 09a\nMéxico - 01f", legend, countries);
    expect(r.matches).toEqual([]);
    expect(r.errors).toHaveLength(3);
  });
  it("copiar base lists every legend territory as code - name and pastes back with colour and pattern", () => {
    const star = { ...DEFAULT_TEXTURE, kind: "star" as const };
    const lg = [legend[0]!, { id: "c", color: "#5cb85c", label: "Estrela", texture: star }];
    const doc = { title: "PIB", legend: lg, colors: { BRA: "#5cb85c", MEX: "#a0c4ff", ARG: "#123456" }, textures: { BRA: star } };
    const all = [...countries, { id: "ARG", name: "Argentina" }];
    const base = exportBase(doc, all, "pt");
    expect(base).toContain("01a — 1 a 10\n025 — Estrela");
    expect(base).toContain("025 - Brasil\n01a - México");
    const r = parseImport(base, lg, all);
    expect(r.errors).toEqual([]);
    expect(r.matches.map((m) => [m.id, m.color, m.texture?.kind])).toEqual([["BRA", "#5cb85c", "star"], ["MEX", "#a0c4ff", undefined]]);
  });
  it("base carries optional descriptions and imports them back", () => {
    const doc = { title: "PIB", legend, colors: { BRA: "#5cb85c", MEX: "#a0c4ff" }, notes: { BRA: "Maior da região" } };
    const base = exportBase(doc, countries, "pt");
    expect(base).toContain("025 - Brasil : Maior da região");
    expect(base).toContain("01a - México\n");
    const r = parseImport(base, legend, countries);
    expect(r.matches.map((m) => [m.id, m.note])).toEqual([["BRA", "Maior da região"], ["MEX", undefined]]);
  });
  it("imports territory names in Portuguese, English and Spanish whatever the interface language", () => {
    const cs = [{ id: "DEU", name: "Alemanha", iso2: "de" }, { id: "GUF", name: "Guiana Francesa", iso2: "gf" }];
    const r = parseImport("01a - Germany\n025 - Alemania : nota\n01a - French Guiana\n025 - Guayana Francesa", legend, cs);
    expect(r.errors).toEqual([]);
    expect(r.matches.map((m) => m.id)).toEqual(["DEU", "DEU", "GUF", "GUF"]);
  });
  it("english base is recognised by the importer", () => {
    const doc = { title: "GDP", legend, colors: { BRA: "#5cb85c" } };
    const base = exportBase(doc, [{ id: "BRA", name: "Brasil", iso2: "br" }], "en");
    expect(base).toContain("025 - Brazil");
    expect(parseImport(base, legend, [{ id: "BRA", name: "Brasil", iso2: "br" }]).errors).toEqual([]);
  });
  it("generates every legend code even before any territory is painted", () => {
    const base = exportBase({ title: "Base", legend, colors: {} }, countries, "pt");
    expect(base).toContain("01a — 1 a 10\n025 — 11 a 25");
    expect(parseImport(base, legend, countries)).toEqual({ matches: [], errors: [] });
  });
});
