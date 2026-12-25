import { Button } from "@/components/ui/button";
import { textureDataUrl, type Texture } from "@/lib/textures";

/** User-selected colours are document data, not interface design tokens. */
export function ColorSwatch({ color, onPick, selected = false, label, texture }: { color: string; onPick: () => void; selected?: boolean; label?: string; texture?: Texture | undefined }) {
  return <Button type="button" variant="ghost" size="icon" className="color-swatch" aria-label={label ?? color} title={label ?? color} aria-pressed={selected} onClick={onPick}>
    <span style={texture && typeof document !== "undefined" ? { backgroundColor: color, backgroundImage: `url(${textureDataUrl(texture, true)})`, backgroundSize: "contain", backgroundRepeat: "no-repeat", backgroundPosition: "center" } : { background: color }} aria-hidden="true" />
  </Button>;
}