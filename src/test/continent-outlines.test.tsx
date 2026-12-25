import { readFileSync } from "node:fs";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ContinentMiniMap } from "@/components/ContinentMiniMap";
import { loadContinentOutlines, type ContinentOutline } from "@/lib/continent-outlines";
import { CONTINENTS, type Country } from "@/lib/world";

const asset = JSON.parse(readFileSync("public/continent-outlines.json", "utf8")) as { width: number; height: number; outlines: ContinentOutline[] };
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("stores all eight geographical contours as bounded detailed paths, not country SVGs", () => {
  expect(asset.width).toBe(2000);
  expect(asset.outlines.map((o) => o.continent).sort()).toEqual(Object.keys(CONTINENTS).sort());
  expect(JSON.stringify(asset).length).toBeLessThan(500_000);
  for (const outline of asset.outlines) {
    expect(outline.d.startsWith("M")).toBe(true);
    expect(outline.d).not.toMatch(/NaN|Infinity/);
    expect((outline.d.match(/L/g) ?? []).length).toBeGreaterThan(100);
  }
});

it("shares a single request across language changes, selections and repeated opening, without accessing country geometries", async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => asset });
  vi.stubGlobal("fetch", fetchMock);
  // Geometry access would fail: miniatures must never union or project country data on mount.
  const country: Country = { id: "BRA", name: "Brasil", iso2: "br", d: "", cx: 0, cy: 0, size: 1, continent: "South America", get feature(): Country["feature"] { throw new Error("Expensive country geometry accessed"); } };
  const toggle = vi.fn();
  for (let i = 0; i < 10; i++) {
    const { rerender, unmount } = render(<ContinentMiniMap countries={[country]} height={asset.height} selected={new Set()} onToggle={toggle} />);
    const brazilContinent = await screen.findByRole("button", { name: "América do Sul" });
    expect(brazilContinent.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(brazilContinent);
    expect(toggle).toHaveBeenLastCalledWith("South America");
    rerender(<ContinentMiniMap countries={[country]} height={asset.height} selected={new Set(["Europe"])} onToggle={toggle} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "América do Sul" }).getAttribute("aria-pressed")).toBe("false"));
    expect(screen.getByRole("button", { name: "América do Sul" })).toHaveAttribute("stroke", "var(--muted-foreground)");
    expect(screen.getByRole("button", { name: "Europa" })).toHaveAttribute("stroke", "var(--primary)");
    expect(screen.getAllByRole("button")).toHaveLength(8);
    expect(await loadContinentOutlines()).toBe(asset.outlines);
    unmount();
  }
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith("/continent-outlines.json?v=1.9.5");
});