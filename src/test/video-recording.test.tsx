import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Preview } from "@/components/Preview";
import { newDoc, paintCountry } from "@/lib/map-state";
import type { Country } from "@/lib/world";

vi.mock("@/lib/render-canvas", () => ({
  drawMap: vi.fn(), canvasHeight: () => 900, mapHeight: () => 800,
  downloadBlob: vi.fn(), countryBounds: () => [[100, 100], [200, 200]],
}));

vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: unknown }) => children }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("video recording startup", () => {
  it("waits for the encoder start event before advancing a fast tour", () => {
    let started: (() => void) | undefined;
    class Recorder {
      static isTypeSupported() { return true; }
      state = "recording";
      mimeType = "video/webm";
      set onstart(fn: () => void) { started = fn; }
      start() {}
      stop() { this.state = "inactive"; }
    }
    vi.stubGlobal("MediaRecorder", Recorder);
    const frame = vi.fn(() => 1);
    vi.stubGlobal("requestAnimationFrame", frame);
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as CanvasRenderingContext2D);
    Object.defineProperty(HTMLCanvasElement.prototype, "captureStream", {
      configurable: true, value: () => ({ getTracks: () => [] }),
    });
    const country = { id: "BRA", name: "Brasil", continent: "South America" } as Country;
    render(<Preview doc={paintCountry(newDoc(), "BRA", "#ff0000")} countries={[country]} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: /Vídeo/ }));
    fireEvent.change(screen.getByLabelText("Velocidade", { exact: true }), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: /^Baixar vídeo completo$/ }));
    expect(frame).not.toHaveBeenCalled();
    expect(screen.getByTestId("tour-time").textContent).toBe("0.0");
    expect(started).toBeTypeOf("function");
    act(() => { started?.(); });
    expect(frame).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: /^Pausar$/ })).toBeEnabled();
    delete (HTMLCanvasElement.prototype as { captureStream?: unknown }).captureStream;
  });
});