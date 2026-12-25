import { afterEach, describe, expect, it } from "vitest";
import { lightToDark, luminance } from "@/lib/color-order";
import { PRESETS, newDoc, paintCountry } from "@/lib/map-state";
import { searchLegend } from "@/lib/legend-search";
import { lineSegments, loadChartType, CHART_TYPES } from "@/lib/stats";
import { panDirection, panProgress, remoteDirection } from "@/lib/dpad";
import { setLang } from "@/lib/translation";
import type { Country } from "@/lib/world";
afterEach(() => { localStorage.clear(); setLang("pt"); });
it("orders all palette colours from light to dark without removing or mutating them", () => {
  const before = [...PRESETS]; const result = lightToDark(PRESETS, (c) => c);
  expect(result).toHaveLength(PRESETS.length); expect(new Set(result)).toEqual(new Set(before)); expect(PRESETS).toEqual(before);
  result.slice(1).forEach((c, i) => expect(luminance(c)).toBeLessThanOrEqual(luminance(result[i]!)));
  expect(lightToDark(["#000", "#fff", "#888"], (c) => c)).toEqual(["#fff", "#888", "#000"]);
});
describe("legend search follows the current map", () => {
  const countries = [{ id: "BRA", name: "Brasil", iso2: "BR" }, { id: "USA", name: "Estados Unidos", iso2: "US" }, { id: "JPN", name: "Japão", iso2: "JP" }] as Country[];
  it("finds created legends, other colours and unpainted territories", () => {
    const doc = paintCountry(paintCountry({ ...newDoc(), legend: [{ id: "a", label: "Educação", color: "#ff0000" }] }, "BRA", "#ff0000"), "USA", "#123456");
    expect(searchLegend(doc, countries, "educacao")[0]?.countries.map((c) => c.id)).toEqual(["BRA"]);
    expect(searchLegend(doc, countries, "#123456")[0]?.countries.map((c) => c.id)).toEqual(["USA"]);
    expect(searchLegend(doc, countries, "nao pintados")[0]?.countries.map((c) => c.id)).toEqual(["JPN"]);
    expect(searchLegend(doc, countries, "japao")[0]?.countries.map((c) => c.id)).toEqual(["JPN"]);
    const changed = paintCountry(doc, "JPN", "#ff0000");
    expect(searchLegend(changed, countries, "educacao")[0]?.countries.map((c) => c.id)).toEqual(["BRA", "JPN"]);
    expect(searchLegend(changed, countries, "nao pintados")[0]?.countries).toEqual([]);
    expect(searchLegend(doc, countries, "#ffffff").some((g) => g.color === "#ffffff")).toBe(true);
  });
});
it("single line represents exactly 100% with proportional categories and ignores empty rows", () => {
  const segments = lineSegments([{ count: 1 }, { count: 0 }, { count: 2 }, { count: 4 }]);
  expect(segments).toHaveLength(3); expect(segments[0]?.percent).toBeCloseTo(100 / 7); expect(segments[1]?.percent).toBeCloseTo(200 / 7);
  expect(segments.reduce((sum, r) => sum + r.percent, 0)).toBe(100); expect(segments.at(-1)!.start + segments.at(-1)!.percent).toBe(100);
  expect(lineSegments([{ count: 0 }])).toEqual([]);
});
it("keeps saved donut preferences compatible without offering the donut", () => {
  localStorage.setItem("eyw-stats-chart", "donut"); expect(loadChartType()).toBe("stacked"); expect(CHART_TYPES.some((t) => t.id === "donut")).toBe(false);
});
it.each([ ["up", 0, 60], ["down", 0, -60], ["left", 60, 0], ["right", -60, 0] ] as const)("D-pad navigates %s without changing zoom", (direction, x, y) => {
  expect(panDirection({ z: 3, x: 0, y: 0 }, direction)).toEqual({ z: 3, x, y });
});
it("recognises remote arrow keys without taking over unrelated keys", () => { expect(remoteDirection("ArrowLeft")).toBe("left"); expect(remoteDirection("s")).toBe(null); });
it("eases through intermediate positions and finishes promptly without overshoot", () => {
  expect(panProgress(0)).toBe(0);
  expect(panProgress(90)).toBeGreaterThan(0);
  expect(panProgress(90)).toBeLessThan(1);
  expect(panProgress(180)).toBe(1);
  expect(panProgress(300)).toBe(1);
});
