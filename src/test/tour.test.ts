import { describe, it, expect } from "vitest";
import { tourOrder, fitCamera, tourState, tourDuration } from "@/lib/tour";
import type { MapDoc } from "@/lib/map-state";

const countries = [
  { id: "BRA", name: "Brasil", continent: "South America" },
  { id: "FRA", name: "França", continent: "Europe" },
  { id: "GUF", name: "Guiana Francesa", continent: "South America" },
  { id: "ARG", name: "Argentina", continent: "South America" },
];
const doc = {
  colors: { FRA: "#111111", BRA: "#222222", GUF: "#111111" },
  legend: [{ id: "a", color: "#222222", label: "A" }, { id: "b", color: "#111111", label: "B" }],
  history: [{ id: "FRA", color: "#111111" }, { id: "ARG", color: "#333333" }, { id: "BRA", color: "#222222" }, { id: "ARG", color: undefined }, { id: "GUF", color: "#111111" }],
} as unknown as MapDoc;

describe("video tour order", () => {
  it("only painted territories, in each of the four orders", () => {
    expect(tourOrder(doc, countries, "alpha")).toEqual(["BRA", "FRA", "GUF"]);
    expect(tourOrder(doc, countries, "continent", [], ["Europe", "South America"])).toEqual(["FRA", "BRA", "GUF"]);
    expect(tourOrder(doc, countries, "legend")).toEqual(["BRA", "FRA", "GUF"]);
    expect(tourOrder(doc, countries, "custom", ["GUF", "XXX", "BRA"])).toEqual(["GUF", "BRA", "FRA"]);
    expect(tourOrder(doc, countries, "custom")).toEqual(["FRA", "BRA", "GUF"]);
  });
});

describe("video camera", () => {
  it("never zooms past the limit on micro-islands", () => {
    expect(fitCamera([[10, 10], [10.5, 10.5]], 1600, 800).z).toBeLessThanOrEqual(6);
  });
  it("arrives at each stop, holds it, then returns to the full map", () => {
    const full = { x: 800, y: 400, z: 1 }, stops = [{ x: 100, y: 100, z: 4 }, { x: 1500, y: 700, z: 3 }];
    expect(tourState(0, stops, full, 2, 1, 1600).cam).toEqual(full);
    const s = tourState(1.5, stops, full, 2, 1, 1600);
    expect([s.cam, s.index, s.shown]).toEqual([stops[0], 0, 1]);
    expect(tourState(4.5, stops, full, 2, 1, 1600).index).toBe(1);
    const end = tourState(tourDuration(2, 2, 1), stops, full, 2, 1, 1600);
    expect([end.done, end.cam.z]).toEqual([true, 1]);
  });
});
