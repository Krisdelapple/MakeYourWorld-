import { beforeEach, describe, expect, it } from "vitest";
import { SHAPES, localDelta, normalizeRotation, resizeShape } from "@/lib/shapes";
import { addEl, duplicateEl, historyOf, listProjects, moveLayer, newProject, removeEl, saveProject, commit, undo, redo, updateEl, type ShapeEl } from "@/lib/studio";

const shape: ShapeEl = { id: "shape", kind: "shape", shape: "triangle", color: "#e45a74", rotation: 45, x: 100, y: 200, w: 300, h: 200 };
beforeEach(() => localStorage.clear());
describe("studio shapes", () => {
  it("saves and reopens colour, geometry, position, dimensions and rotation", () => {
    const p = addEl(newProject(), shape);
    expect(saveProject(p)).toBe(true);
    expect(listProjects()[0]?.elements[0]).toEqual(shape);
  });
  it("integrates editing with undo and redo", () => {
    const p = addEl(newProject(), shape);
    const h = commit(historyOf(p), updateEl(p, shape.id, { x: 250, w: 400, color: "#5cb85c", rotation: 120 }));
    expect(undo(h).present.elements[0]).toEqual(shape);
    expect(redo(undo(h)).present.elements[0]).toMatchObject({ x: 250, w: 400, color: "#5cb85c", rotation: 120 });
  });
  it("duplicates, reorders and removes shapes without losing their properties", () => {
    const p = duplicateEl(addEl(newProject(), shape), shape.id, "copy");
    expect(p.elements[1]).toEqual({ ...shape, id: "copy", x: 124, y: 224 });
    expect(moveLayer(p, "copy", "bottom").elements[0]?.id).toBe("copy");
    expect(removeEl(p, "shape").elements.map((e) => e.id)).toEqual(["copy"]);
  });
  it("resizes rotated geometry in local coordinates", () => {
    expect(localDelta(0, 100, 90).x).toBeCloseTo(100);
    const b = resizeShape({ x: 100, y: 100, w: 200, h: 100 }, 0, 100, 90);
    expect(b.w).toBeCloseTo(300);
    expect(b.h).toBeCloseTo(100);
    expect(b.x).toBeCloseTo(50);
    expect(b.y).toBeCloseTo(150);
  });
  it("supports free resize with optional proportional resize", () => {
    const b = { x: 0, y: 0, w: 100, h: 100 };
    expect(resizeShape(b, 100, 0, 0)).toEqual({ x: 0, y: 0, w: 200, h: 100 });
    expect(resizeShape(b, 100, 0, 0, 1)).toEqual({ x: 0, y: 0, w: 200, h: 200 });
  });
  it("normalizes arbitrary rotation angles", () => {
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(450)).toBe(90);
  });
  it("resizes ellipse width independently even with a proportional preference", () => {
    const b = { x: 100, y: 100, w: 200, h: 200 };
    expect(resizeShape(b, 100, 80, 0, 1, "width")).toEqual({ ...b, w: 300 });
  });
  it("resizes ellipse height independently in rotated coordinates", () => {
    const b = { x: 100, y: 100, w: 200, h: 200 };
    const result = resizeShape(b, -100, 80, 90, undefined, "height");
    expect(result.w).toBe(200);
    expect(result.h).toBeCloseTo(300);
  });
  it("keeps old saved projects compatible without requiring shape fields", () => {
    const old = { ...newProject(), elements: [{ id: "old", kind: "image" as const, x: 0, y: 0, w: 100, h: 100, src: "data:image/png;base64,AA==", opacity: 1, radius: 0 }] };
    saveProject(old);
    expect(listProjects()[0]).toEqual(expect.objectContaining({ elements: old.elements }));
  });
  it("provides geometry for every offered shape", () => {
    expect(new Set(SHAPES.map((s) => s.id)).size).toBe(8);
    for (const s of SHAPES) expect(s.path).toMatch(/^M.*Z$/);
  });
});