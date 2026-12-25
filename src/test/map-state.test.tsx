import { describe, it, expect } from "vitest";
import { newDoc, paintCountry, sampleCountryColor, PRESETS } from "@/lib/map-state";

describe("map painting", () => {
  it("painting one country never changes others", () => {
    let d = paintCountry(newDoc(), "BRA", "#ff0000");
    d = paintCountry(d, "MLT", "#00ff00");
    expect(d.colors).toEqual({ BRA: "#ff0000", MLT: "#00ff00" });
  });
  it("restore removes only that country's colour", () => {
    let d = paintCountry(paintCountry(newDoc(), "BRA", "#ff0000"), "VAT", "#0000ff");
    d = paintCountry(d, "BRA", null);
    expect(d.colors).toEqual({ VAT: "#0000ff" });
  });
  it("offers the original palette plus 88 intermediate colours", () => {
    expect(PRESETS.length).toBeGreaterThanOrEqual(594);
  });
  it("samples the source color without changing countries or paint history", () => {
    const doc = paintCountry(newDoc(), "BRA", "#ff0000");
    const before = structuredClone(doc);
    expect(sampleCountryColor(doc, "BRA", "#eeeeee")).toBe("#ff0000");
    expect(doc).toEqual(before);
    const painted = paintCountry(doc, "MLT", sampleCountryColor(doc, "BRA", "#eeeeee"));
    expect(painted.colors).toEqual({ BRA: "#ff0000", MLT: "#ff0000" });
  });
  it("samples the current theme land color on an unpainted country", () => {
    expect(sampleCountryColor(newDoc(), "BRA", "#eeeeee")).toBe("#eeeeee");
  });
});
