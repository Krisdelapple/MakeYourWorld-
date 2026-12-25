import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { WorldMap } from "@/components/WorldMap";

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); Reflect.deleteProperty(document.documentElement, "requestFullscreen"); Reflect.deleteProperty(document, "exitFullscreen"); Reflect.deleteProperty(document, "fullscreenElement"); });
it("requests real full screen and exits it without replacing map-fit", async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => full ? document.documentElement : null });
  let full = false;
  const request = vi.fn(async () => { full = true; document.dispatchEvent(new Event("fullscreenchange")); });
  const exit = vi.fn(async () => { full = false; document.dispatchEvent(new Event("fullscreenchange")); });
  Object.defineProperty(document.documentElement, "requestFullscreen", { configurable: true, value: request });
  Object.defineProperty(document, "exitFullscreen", { configurable: true, value: exit });
  render(<WorldMap countries={[]} mapH={1000} colors={{}} selected={null} visible={() => true} onSelect={() => {}} focus={null} />);
  fireEvent.click(screen.getByRole("button", { name: "Tela cheia" }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole("button", { name: "Sair da tela cheia" }));
  await waitFor(() => expect(exit).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole("button", { name: "Ver mapa inteiro" }));
  expect(request).toHaveBeenCalledTimes(1);
});