import { afterEach, expect, it, vi } from "vitest";
import { copyText } from "@/lib/clipboard";
import { exportBase } from "@/lib/legend-codes";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it("copies actual generated codes along with the full base", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const text = exportBase({ title: "Mapa", legend: [{ id: "a", color: "#a0c4ff", label: "Categoria" }], colors: {} }, [], "pt");
  await copyText(text);
  expect(writeText).toHaveBeenCalledWith(text);
  expect(writeText.mock.calls[0]?.[0]).toContain("01a — Categoria");
});
it("rejects rather than claiming success when copying is denied", async () => {
  vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("Denied")) } });
  Object.defineProperty(document, "execCommand", { configurable: true, value: () => false });
  await expect(copyText("01a — Categoria")).rejects.toThrow("Clipboard unavailable");
  expect(document.querySelector(".clipboard-fallback")).toBeNull();
  Reflect.deleteProperty(document, "execCommand");
});