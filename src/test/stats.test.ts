import { describe, expect, it } from "vitest";
import { legendStats, pieSlices, slicePath, treemap } from "@/lib/stats";
import { newDoc, paintCountry, setCountryTexture, type MapDoc } from "@/lib/map-state";
import { DEFAULT_TEXTURE } from "@/lib/textures";

describe("legend statistics", () => {
  it("counts countries per legend colour and includes uncoloured ones", () => {
    let doc = { ...newDoc(), legend: [{ id: "a", color: "#ff0000", label: "Vermelho" }] };
    doc = paintCountry(paintCountry(doc, "BRA", "#ff0000"), "USA", "#00ff00");
    const rows = legendStats(doc, ["BRA", "USA", "FRA", "JPN"], "#eee");
    expect(rows.find((r) => r.key === "a")).toMatchObject({ count: 1, percent: 25 });
    expect(rows.find((r) => r.key === "other")?.count).toBe(1);
    expect(rows.find((r) => r.key === "none")).toMatchObject({ count: 2, percent: 50 });
  });
  it("updates when the map changes", () => {
    const doc = { ...newDoc(), legend: [{ id: "a", color: "#ff0000", label: "" }] };
    const after = paintCountry(doc, "BRA", "#ff0000");
    expect(legendStats(doc, ["BRA"], "#eee")[0]!.count).toBe(0);
    expect(legendStats(after, ["BRA"], "#eee")[0]!.count).toBe(1);
  });
});

describe("statistics download", () => {
  it("exports counts, percentages and a total in the CSV", async () => {
    const { statsCsv } = await import("@/lib/stats");
    const doc = paintCountry({ ...newDoc(), legend: [{ id: "a", color: "#ff0000", label: "Ásia" }] }, "JPN", "#ff0000");
    const csv = statsCsv(legendStats(doc, ["JPN", "BRA"], "#eee"));
    expect(csv).toContain('"Ásia";#ff0000;1;50,0%');
    expect(csv).toContain('"Não coloridos";#eee;1;50,0%');
    expect(csv).toContain('"Total";;2;100,0%');
  });
});

describe("2.1 statistics by colour and pattern", () => {
  const star = { ...DEFAULT_TEXTURE, kind: "star" as const };
  const ids = ["BRA", "USA", "FRA", "JPN", "ARG"];
  it("matches legend items by colour AND pattern, like Inspecionar", () => {
    let doc: MapDoc = { ...newDoc(), legend: [{ id: "c", color: "#ff0000", label: "Só cor" }, { id: "p", color: "#ff0000", label: "Cor e estrela", texture: star }] };
    doc = setCountryTexture(paintCountry(paintCountry(paintCountry(doc, "BRA", "#ff0000"), "USA", "#ff0000"), "FRA", "#ff0000"), "FRA", star);
    const rows = legendStats(doc, ids, "#eeeeee");
    expect(rows.find((r) => r.key === "c")).toMatchObject({ count: 2, percent: 40 });
    expect(rows.find((r) => r.key === "p")).toMatchObject({ count: 1, percent: 20 });
    expect(rows.find((r) => r.key === "none")).toMatchObject({ count: 2, percent: 40 });
  });
  it("counts pattern-only countries (no colour) as painted, matched with the land colour", () => {
    let doc: MapDoc = { ...newDoc(), legend: [{ id: "p", color: "#eeeeee", label: "Estrela", texture: star }] };
    doc = setCountryTexture(setCountryTexture(doc, "BRA", star), "USA", { ...star, kind: "heart" });
    const rows = legendStats(doc, ids, "#EEEEEE");
    expect(rows.find((r) => r.key === "p")?.count).toBe(1);
    expect(rows.find((r) => r.key === "other")?.count).toBe(1);
    expect(rows.find((r) => r.key === "none")?.count).toBe(3);
  });
  it("counts always add up to all countries and percents to 100", () => {
    let doc = { ...newDoc(), legend: [{ id: "a", color: "#00ff00", label: "A" }] };
    doc = paintCountry(paintCountry(doc, "BRA", "#00ff00"), "USA", "#123456");
    const rows = legendStats(doc, ids, "#eee");
    expect(rows.reduce((a, r) => a + r.count, 0)).toBe(5);
    expect(rows.reduce((a, r) => a + r.percent, 0)).toBeCloseTo(100);
  });
});

describe("2.1 chart geometry", () => {
  it("pie sectors are proportional and skip empty rows", () => {
    const s = pieSlices([{ count: 1 }, { count: 0 }, { count: 3 }]);
    expect(s).toHaveLength(2);
    expect(s[0]!.start).toBeCloseTo(-Math.PI / 2);
    expect(s[0]!.end - s[0]!.start).toBeCloseTo(Math.PI / 2);
    expect(s[1]!.end - s[1]!.start).toBeCloseTo((3 * Math.PI) / 2);
    expect(s[1]!.end).toBeCloseTo((3 * Math.PI) / 2);
  });
  it("a single category draws a full circle and a donut keeps its hole", () => {
    const [one] = pieSlices([{ count: 7 }]);
    expect(slicePath(100, 100, 96, 0, one!.start, one!.end).match(/A/g)).toHaveLength(2);
    expect(slicePath(100, 100, 96, 54, 0, 1)).toContain("A54 54");
  });
  it("treemap areas are proportional and fill the box", () => {
    const rows = [{ count: 6 }, { count: 3 }, { count: 2 }, { count: 1 }, { count: 0 }];
    const t = treemap(rows, 0, 0, 300, 200);
    expect(t).toHaveLength(4);
    for (const r of t) {
      expect((r.w * r.h) / (300 * 200)).toBeCloseTo(r.row.count / 12);
      expect(r.x).toBeGreaterThanOrEqual(-1e-9); expect(r.y).toBeGreaterThanOrEqual(-1e-9);
      expect(r.x + r.w).toBeLessThanOrEqual(300 + 1e-6); expect(r.y + r.h).toBeLessThanOrEqual(200 + 1e-6);
    }
    expect(t.reduce((a, r) => a + r.w * r.h, 0)).toBeCloseTo(60000);
  });
});
