import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Studio } from "@/components/studio/Studio";
import { newDoc, paintCountry } from "@/lib/map-state";
import { listProjects } from "@/lib/studio";

vi.mock("@/lib/world", async (original) => ({
  ...await original<typeof import("@/lib/world")>(),
  loadWorld: () => Promise.resolve({ countries: [], height: 1000 }),
}));
vi.mock("@/components/studio/studio-render", async (original) => ({
  ...await original<typeof import("@/components/studio/studio-render")>(),
  mapUrl: () => "data:image/png;base64,iVBORw0KGgo=",
}));

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); });

it("imports the incoming map once when effects are replayed", async () => {
  localStorage.clear();
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
    unobserve() {}
  });
  const doc = paintCountry(newDoc(), "BRA", "#e45a74");
  render(<StrictMode><Studio embedded={{ doc, onBack: () => {} }} /></StrictMode>);
  fireEvent.click(screen.getByRole("button", { name: "Salvar projeto" }));
  const project = listProjects()[0];
  expect(project?.elements).toHaveLength(1);
  const element = project?.elements[0];
  expect(element?.kind).toBe("map");
  if (element?.kind !== "map") throw new Error("Expected incoming map");
  expect(element.doc.colors["BRA"]).toBe("#e45a74");
});