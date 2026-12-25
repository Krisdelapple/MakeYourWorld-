import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ColorPicker } from "@/components/ColorPicker";
import { DEFAULT_TEXTURE } from "@/lib/textures";

vi.mock("@/lib/textures", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/textures")>(),
  textureDataUrl: () => "",
}));
afterEach(cleanup);

describe("texture visibility control", () => {
  it.each([[100, 1], [0, 0], [50, 0.5]])("%i means the corresponding visibility", (percent, opacity) => {
    const onTexture = vi.fn();
    render(<ColorPicker title="Textura" value={DEFAULT_TEXTURE.color} recent={[]} onPick={vi.fn()} onClose={vi.fn()} textureMode texture={DEFAULT_TEXTURE} onTexture={onTexture} />);
    fireEvent.change(screen.getByRole("slider", { name: "Transparência" }), { target: { value: String(percent) } });
    expect(onTexture).toHaveBeenLastCalledWith({ ...DEFAULT_TEXTURE, opacity });
  });
  it("reads saved opacity as visibility without inversion", () => {
    render(<ColorPicker title="Textura" value={DEFAULT_TEXTURE.color} recent={[]} onPick={vi.fn()} onClose={vi.fn()} textureMode texture={{ ...DEFAULT_TEXTURE, opacity: 1 }} onTexture={vi.fn()} />);
    expect((screen.getByRole("slider", { name: "Transparência" }) as HTMLInputElement).value).toBe("100");
  });
});