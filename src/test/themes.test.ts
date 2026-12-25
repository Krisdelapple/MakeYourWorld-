import { afterEach, expect, it } from "vitest";
import { applyTheme, saveCustomTheme, THEMES } from "@/lib/world";

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("style");
  delete document.documentElement.dataset["theme"];
});

it("offers only the remaining themes and safely restores an unavailable saved theme", () => {
  expect(THEMES.map((theme) => theme.id)).toEqual(["light", "dark", "geo", "old"]);
  localStorage.setItem("eyw-theme", "removed-theme");
  expect(applyTheme(localStorage.getItem("eyw-theme")!)).toBe("light");
  expect(localStorage.getItem("eyw-theme")).toBe("light");
  expect(document.documentElement.dataset["theme"]).toBe("light");
});

it("applies stored custom colours to the interface and clears them for built-in themes", () => {
  saveCustomTheme({ land: "#cbaa77", ocean: "#203040", stroke: "#112233", text: "#ffffff" });
  applyTheme("custom");
  const style = document.documentElement.style;
  expect(style.getPropertyValue("--background")).toBe("#203040");
  expect(style.getPropertyValue("--primary")).toBe("#cbaa77");
  expect(style.getPropertyValue("--card")).toContain("#203040");
  expect(style.getPropertyValue("--foreground")).toBe("#ffffff");
  applyTheme("light");
  expect(style.getPropertyValue("--background")).toBe("");
  expect(style.getPropertyValue("--foreground")).toBe("");
  applyTheme("custom");
  expect(style.getPropertyValue("--background")).toBe("#203040");
});