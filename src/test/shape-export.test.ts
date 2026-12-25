import { afterEach, expect, it, vi } from "vitest";
import { renderProject, mapUrl } from "@/components/studio/studio-render";
import { SHAPES } from "@/lib/shapes";
import { newProject } from "@/lib/studio";
import { newDoc, paintCountry } from "@/lib/map-state";
import { drawMap } from "@/lib/render-canvas";

vi.mock("@/lib/render-canvas", () => ({ mapHeight: (w: number) => w / 2, drawMap: vi.fn() }));
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

it.each(SHAPES)("exports $id with its colour, dimensions and rotation", async (s) => {
  vi.stubGlobal("Path2D", class { constructor(public path: string) {} });
  const g = { scale: vi.fn(), fillRect: vi.fn(), save: vi.fn(), restore: vi.fn(), translate: vi.fn(), rotate: vi.fn(), fill: vi.fn(), fillStyle: "" };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(g as unknown as CanvasRenderingContext2D);
  const p = { ...newProject(), elements: [{ id: "s", kind: "shape" as const, shape: s.id, color: "#e45a74", rotation: 90, x: 100, y: 200, w: 300, h: 400 }] };
  const canvas = await renderProject(p, [], 1);
  expect(canvas.width).toBe(1600);
  expect(g.translate).toHaveBeenCalledWith(250, 400);
  expect(g.rotate).toHaveBeenCalledWith(Math.PI / 2);
  expect(g.scale).toHaveBeenCalledWith(3, 4);
  expect(g.fillStyle).toBe("#e45a74");
  expect(g.fill).toHaveBeenCalledWith(expect.objectContaining({ path: s.path }));
});

it("invalidates studio map rendering when colours change without changing the country count", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AA==");
  const doc = paintCountry(newDoc(), "BRA", "#e45a74");
  const el = { id: "m", kind: "map" as const, doc, x: 0, y: 0, w: 300, h: 150 };
  mapUrl(el, []);
  mapUrl({ ...el, doc: paintCountry(doc, "BRA", "#5cb85c") }, []);
  expect(drawMap).toHaveBeenCalledTimes(2);
  expect(vi.mocked(drawMap).mock.calls[1]?.[2]?.colors["BRA"]).toBe("#5cb85c");
});