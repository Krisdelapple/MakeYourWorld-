import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FpsMonitor } from "@/components/FpsMonitor";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("updates the mounted counter and cancels monitoring when disabled", () => {
  let callback: FrameRequestCallback | undefined;
  let id = 0;
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((fn) => { callback = fn; return ++id; });
  const cancel = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  const { unmount } = render(<FpsMonitor />);
  act(() => {
    callback?.(0);
    for (let frame = 1; frame <= 60; frame++) callback?.(frame * 1000 / 60);
  });
  expect(screen.getByLabelText("FPS")).toHaveTextContent("60 FPS");
  act(() => {
    for (let frame = 1; frame <= 30; frame++) callback?.(1000 + frame * 1000 / 30);
  });
  expect(screen.getByLabelText("FPS")).toHaveTextContent("30 FPS");
  unmount();
  expect(cancel).toHaveBeenLastCalledWith(id);
});

it("suspends frame requests while the browser tab is hidden", () => {
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  const request = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  render(<FpsMonitor />);
  expect(request).not.toHaveBeenCalled();
});