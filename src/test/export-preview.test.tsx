import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Preview } from "@/components/Preview";
import { newDoc, paintCountry } from "@/lib/map-state";
import { downloadBlob, drawMap } from "@/lib/render-canvas";
import { drawStatsChart } from "@/lib/stats";
import type { Country } from "@/lib/world";

const chartCanvases: HTMLCanvasElement[] = [];
const contexts = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();

vi.mock("@/lib/render-canvas", () => ({
  drawMap: vi.fn(), canvasHeight: () => 900, mapHeight: () => 800,
  downloadBlob: vi.fn(), countryBounds: () => [[100, 100], [200, 200]],
}));
vi.mock("@/lib/stats", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/stats")>();
  return {
    ...actual,
    drawStatsChart: vi.fn((_rows: unknown, _title: string, type: string) => {
      const canvas = document.createElement("canvas");
      canvas.width = type === "line" ? 1200 : 1300;
      canvas.height = type === "line" ? 700 : 800;
      chartCanvases.push(canvas);
      return canvas;
    }),
  };
});
vi.mock("@/components/studio/Studio", () => ({ Studio: () => <div>Studio mock</div> }));

const country = { id: "BRA", name: "Brasil", continent: "South America" } as Country;

beforeEach(() => {
  localStorage.clear();
  chartCanvases.length = 0;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    const canvas = this as HTMLCanvasElement;
    let context = contexts.get(canvas);
    if (!context) {
      context = { clearRect: vi.fn(), drawImage: vi.fn(), save: vi.fn(), restore: vi.fn() } as unknown as CanvasRenderingContext2D;
      contexts.set(canvas, context);
    }
    return context;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (cb) { cb(new Blob(["png"], { type: "image/png" })); });
});

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); });

function openPreview() {
  const base = paintCountry(newDoc(), "BRA", "#ff0000");
  const doc = { ...base, title: "Mapa", legend: [{ id: "l1", color: "#ff0000", label: "Categoria" }] };
  return render(<Preview doc={doc} countries={[country]} onClose={vi.fn()} />);
}

describe("dynamic export preview", () => {
  it("shows the current chart in the main preview and exports that same canvas", () => {
    openPreview();
    fireEvent.click(screen.getByRole("tab", { name: "Estatísticas" }));
    const preview = screen.getByTestId("export-preview") as HTMLCanvasElement;
    expect(preview).toHaveAttribute("aria-label", "Prévia do gráfico");
    expect(preview.width).toBe(1200);
    expect(chartCanvases).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: /^Pizza$/ }));
    expect(preview.width).toBe(1300);
    const pie = chartCanvases.at(-1)!;
    expect(vi.mocked(drawStatsChart).mock.calls.at(-1)?.[2]).toBe("pie");
    expect(preview.getContext("2d")?.drawImage).toHaveBeenCalledWith(pie, 0, 0);

    fireEvent.click(screen.getByRole("button", { name: "Gráfico PNG" }));
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), "Mapa-stats.png");
  });

  it("updates image options and keeps only the normal PNG download", () => {
    openPreview();
    fireEvent.click(screen.getByRole("tab", { name: "Imagem" }));
    expect(screen.queryByRole("button", { name: "Abrir Estúdio" })).not.toBeInTheDocument();
    expect(screen.queryByText("Abrir em Criar imagem")).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Mostrar legenda"));
    expect(vi.mocked(drawMap).mock.calls.at(-1)?.[2].legend).toBeUndefined();
    fireEvent.click(screen.getByLabelText("Caixa escura no título"));
    expect(vi.mocked(drawMap).mock.calls.at(-1)?.[2].titleBox).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Baixar PNG" }));
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), "Mapa.png");
  });

  it("preserves standard-mode settings after visiting the studio", () => {
    openPreview();
    fireEvent.click(screen.getByRole("tab", { name: "Estatísticas" }));
    fireEvent.click(screen.getByRole("button", { name: /^Pizza$/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Estúdio" }));
    expect(screen.getByText("Studio mock")).toBeVisible();
    fireEvent.click(screen.getByRole("radio", { name: "Padrão" }));
    expect(screen.getByRole("button", { name: /^Pizza$/ })).toHaveAttribute("aria-pressed", "true");
    expect((screen.getByTestId("export-preview") as HTMLCanvasElement).width).toBe(1300);
  });
});
