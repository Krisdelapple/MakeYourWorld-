import { describe, expect, it } from "vitest";
import { continentTap, createFpsSampler } from "@/lib/interface-performance";
import { CONTINENTS } from "@/lib/world";

describe("continent gestures", () => {
  it("single taps select multiple continents without removing selected ones", () => {
    const first = continentTap(new Set(), "Europe", 0, null);
    const second = continentTap(first.selection, "Asia", 100, first.tap);
    expect([...second.selection]).toEqual(["Europe", "Asia"]);
    expect([...continentTap(second.selection, "Europe", 600, second.tap).selection]).toEqual(["Europe", "Asia"]);
  });
  it("double tap removes a previously selected continent only", () => {
    const first = continentTap(new Set(["Europe", "Asia"]), "Europe", 100, null);
    expect([...continentTap(first.selection, "Europe", 250, first.tap).selection]).toEqual(["Asia"]);
  });
  it("double tap on an unselected continent does not undo selection", () => {
    const first = continentTap(new Set(["Asia"]), "Europe", 100, null);
    expect([...continentTap(first.selection, "Europe", 200, first.tap).selection]).toEqual(["Asia", "Europe"]);
  });
  it("removing the last selection restores Todos", () => {
    const first = continentTap(new Set(["Europe"]), "Europe", 0, null);
    expect(continentTap(first.selection, "Europe", 300, first.tap).selection.size).toBe(0);
  });
  it("Todos clears the selection and selecting all eight collapses to Todos", () => {
    expect(continentTap(new Set(["Asia"]), null, 0, null).selection.size).toBe(0);
    let selection = new Set<string>();
    for (const key of Object.keys(CONTINENTS)) selection = continentTap(selection, key, 0, null).selection;
    expect(selection.size).toBe(0);
  });
});

describe("FPS sampling", () => {
  it("measures 60 FPS and publishes only after one second", () => {
    const sample = createFpsSampler();
    expect(sample(0)).toBeNull();
    for (let frame = 1; frame < 60; frame++) expect(sample(frame * 1000 / 60)).toBeNull();
    expect(sample(1000)).toBe(60);
  });
  it("updates dynamically when frame frequency drops", () => {
    const sample = createFpsSampler();
    sample(0);
    for (let frame = 1; frame <= 60; frame++) sample(frame * 1000 / 60);
    for (let frame = 1; frame < 30; frame++) expect(sample(1000 + frame * 1000 / 30)).toBeNull();
    expect(sample(2000)).toBe(30);
  });
});