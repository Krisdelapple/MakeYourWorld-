import { beforeEach, describe, expect, it } from "vitest";
import { newDoc, paintCountry } from "@/lib/map-state";
import {
  clampSide, commit, exportScale, historyOf, loadExportMode, newProject, pinchBox,
  replace, saveExportMode, saveProject, listProjects, settle, snapshot, undo,
} from "@/lib/studio";

beforeEach(() => localStorage.clear());

describe("image studio", () => {
  it("pinches around the centre while preserving the element proportions", () => {
    expect(pinchBox({ id: "x", x: 100, y: 100, w: 200, h: 100 }, 1.5)).toEqual({ id: "x", x: 50, y: 75, w: 300, h: 150 });
  });

  it("keeps a pinched element above the minimum size", () => {
    expect(pinchBox({ id: "x", x: 100, y: 100, w: 200, h: 100 }, 0.1, 50)).toEqual({ id: "x", x: 150, y: 125, w: 100, h: 50 });
  });

  it("clamps custom artboard dimensions and keeps exports within canvas limits", () => {
    expect(clampSide(199)).toBe(200);
    expect(clampSide(4001)).toBe(4000);
    expect(clampSide(Number.NaN)).toBe(200);
    expect(exportScale(4000, 4000)).toBe(2);
  });

  it("remembers the selected export mode", () => {
    expect(loadExportMode()).toBe("standard");
    saveExportMode("studio");
    expect(loadExportMode()).toBe("studio");
  });

  it("turns a whole pinch gesture into one undo step", () => {
    const start = newProject();
    const initial = historyOf(start);
    const live = replace(initial, { ...start, width: 900 });
    const finished = settle(live, start);
    expect(finished.present.width).toBe(900);
    expect(undo(finished).present.width).toBe(start.width);
  });

  it("uses independent map copies and preserves saved projects", () => {
    const original = paintCountry(newDoc(), "BRA", "#ff0000");
    const copy = snapshot(original);
    copy.colors["BRA"] = "#00ff00";
    expect(original.colors["BRA"]).toBe("#ff0000");

    const project = { ...newProject(), title: "Infográfico" };
    expect(saveProject(project)).toBe(true);
    expect(listProjects()[0]?.title).toBe("Infográfico");
    expect(commit(historyOf(project), { ...project, width: 900 }).present.width).toBe(900);
  });
});
