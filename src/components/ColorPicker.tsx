import { lightToDark } from "@/lib/color-order";
import { useEffect, useRef, useState } from "react";
import { tr, useLang } from "@/lib/translation";
import { X, RotateCcw, Grid3x3, Pipette, ArrowLeft, Pencil, TriangleAlert, Type, Smile } from "lucide-react";
import { PICKER_TEXTURES, LINE_KINDS, NOTE_KINDS, SUIT_KINDS, FILLABLE, isLineKind, isNoteKind, isSuitKind, isFaceKind, FACE_KINDS, isGlyphKind, cleanText, cleanEmoji, MAX_TEXT, textureDataUrl, type Texture } from "@/lib/textures";
import { PRESET_RAMPS, hexToHsv, hsvToHex, hexToRgb, rgbToHex, normHex } from "@/lib/map-state";
import { Button } from "@/components/ui/button";
import { ColorSwatch } from "@/components/ColorSwatch";

interface Props {
  title: string;
  subtitle?: string | undefined;
  value: string;
  recent: string[];
  onPick: (c: string) => void;
  onRestore?: (() => void) | undefined;
  onClose: () => void;
  bucket?: "off" | "paint" | "erase";
  legendColors?: { color: string; label: string; texture?: Texture | undefined }[];
  /** Picking a legend swatch applies its colour and pattern together. */
  onPickLegend?: (l: { color: string; texture?: Texture | undefined }) => void;
  texture?: Texture | undefined;
  textureMode?: boolean;
  onTextureMode?: (v: boolean) => void;
  onTexture?: (t: Texture) => void;
  onRemoveTexture?: (() => void) | undefined;
  /** True when the selected country already has a texture (nothing is applied just by opening the section). */
  textureActive?: boolean;
  onEyedropper?: (() => void) | undefined;
  embedded?: boolean;
}

export function ColorPicker({ title, subtitle, value, recent, onPick: pickRaw, onRestore, onClose, bucket = "off", legendColors = [], onPickLegend, texture, textureMode = false, onTextureMode, onTexture, onRemoveTexture, textureActive = true, onEyedropper, embedded = false }: Props) {
  useLang();
  // ignore the tap that opened the panel (on touch it lands on a swatch and painted by itself)
  const openedAt = useRef(Date.now());
  const onPick = (c: string) => { if (Date.now() - openedAt.current > 400) pickRaw(c); };
  useEffect(() => { openedAt.current = Date.now(); }, [title]);
  // pattern previews use the theme's text colour so they stay readable on the panel
  const [ink, setInk] = useState("#1f2a37");
  useEffect(() => {
    const refresh = () => setInk(getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim());
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "data-theme"] });
    return () => observer.disconnect();
  }, []);
  const [tab, setTab] = useState<"preset" | "custom">("preset");
  const [glyphs, setGlyphs] = useState(() => !!texture && isGlyphKind(texture.kind));
  const [warn, setWarn] = useState(false);
  const [draft, setDraft] = useState(texture?.text ?? "");
  const [hsv, setHsv] = useState<[number, number, number]>(() => hexToHsv(value || "#c0392b"));
  const [hex, setHex] = useState(value);
  const cur = hsvToHex(...hsv);

  useEffect(() => {
    if (value) setHsv(hexToHsv(value));
    setHex(value);
  }, [value]);

  const setFromHex = (h: string) => {
    setHsv(hexToHsv(h));
    setHex(h);
  };

  return (
    <div className={embedded ? "flex w-full min-w-0 gap-3 border-t border-border pt-3" : "panel flex w-[min(420px,calc(100vw-1rem))] gap-3 p-3"}>
      <div className="min-w-0 flex-1">
      <div className="mb-2 flex items-center gap-2">
        {value ? <span className="h-6 w-6 shrink-0 rounded-md border border-border" style={{ background: value }} /> : <span aria-label={tr("Nenhuma cor escolhida")} className="h-6 w-6 shrink-0 rounded-md border border-dashed border-muted-foreground" />}
        {textureMode && onTextureMode && (
          <button aria-label={tr("Voltar ao seletor de cores")} title={tr("Voltar ao seletor de cores")} className="tool-btn !h-8 !min-w-8 !px-0" onClick={() => onTextureMode(false)}>
            <ArrowLeft size={18} />
          </button>
        )}
        <div className="min-w-0 flex-1 leading-tight">
          <h3 className="truncate font-display text-base font-semibold">{title}</h3>
          {subtitle && <p className="text-[11px] text-muted-foreground">{subtitle}</p>}
        </div>
        {onEyedropper && (
          <button aria-label={tr("Conta-gotas")} title={tr("Conta-gotas: toque num país para copiar a cor")} className="tool-btn !h-8 !min-w-8 !px-0" onClick={onEyedropper}>
            <Pipette size={16} />
          </button>
        )}
        <button aria-label={tr("Fechar seletor de cores")} className="tool-btn !h-8 !min-w-8 !px-0" onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      {onTextureMode && !textureMode && (
        <Button variant="secondary" size="sm" aria-pressed={textureMode} className="tool-btn mb-2 w-full !h-8" onClick={() => onTextureMode(true)}>
          <Grid3x3 size={14} /> {tr("Padrões")}
        </Button>
      )}
      {bucket !== "off" && (
        <p className="mb-2 text-[11px] text-muted-foreground">
          {bucket === "paint" ? tr("Toque nos países para preenchê-los com a cor e o padrão do balde.") : tr("Toque nos países para remover a cor deles.")}
        </p>
      )}
      {textureMode && texture && onTexture && (
        <div className="mb-3 space-y-2 border-y border-border py-2">
          <div className="flex items-center gap-1">
            <p className="flex-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{tr("Padrões")}</p>
            <button aria-label={tr("Texto e emojis")} title={tr("Texto e emojis")} aria-pressed={glyphs} className={`tool-btn !h-7 !min-w-7 !px-0 ${glyphs ? "!bg-primary !text-primary-foreground" : ""}`} onClick={() => setGlyphs(!glyphs)}><Pencil size={14} /></button>
            <button aria-label={tr("Aviso sobre padrões")} title={tr("Aviso")} aria-pressed={warn} className="tool-btn !h-7 !min-w-7 !px-0" onClick={() => setWarn(!warn)}><TriangleAlert size={14} /></button>
          </div>
          {warn && <p role="alert" className="rounded-md border border-border bg-muted p-2 text-[11px]">{tr("⚠ Usar muitos padrões ao mesmo tempo pode causar travamentos em alguns dispositivos.")}</p>}
          {glyphs && (() => {
            const kind = isGlyphKind(texture.kind) ? texture.kind : null;
            const apply = (k: "text" | "emoji", raw: string) => {
              const v = k === "text" ? cleanText(raw) : cleanEmoji(raw);
              setDraft(k === "text" ? v : raw === "" ? "" : v || draft);
              if (v) onTexture({ ...texture, kind: k, text: v, density: k === "emoji" ? 0 : texture.kind === "emoji" ? 5 : texture.density });
            };
            return (
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1">
                  {([["text", tr("Texto"), Type], ["emoji", tr("Emojis"), Smile]] as const).map(([k, l, I]) => (
                    <button key={k} aria-pressed={kind === k && textureActive} className={`tool-btn !h-8 ${kind === k && textureActive ? "!bg-primary !text-primary-foreground" : ""}`}
                      onClick={() => { const v = kind === k ? texture.text ?? "" : k === "text" ? "ABC" : "🙂"; apply(k, v); }}>
                      <I size={14} /> {l}
                    </button>
                  ))}
                </div>
                {kind && textureActive && (
                  <input aria-label={kind === "text" ? tr("Texto do padrão") : tr("Emoji do padrão")} className="field text-center" maxLength={kind === "text" ? 20 : 16}
                    placeholder={kind === "text" ? tr("Até {n} caracteres", { n: MAX_TEXT }) : tr("Um emoji (sem bandeiras)")}
                    value={kind === "text" ? texture.text ?? "" : draft}
                    onFocus={() => setDraft(texture.text ?? "")}
                    onChange={(e) => apply(kind, e.target.value)} />
                )}
                {kind === "emoji" && textureActive && <p className="text-[11px] text-muted-foreground">{tr("Emojis usam sempre o modo único.")}</p>}
              </div>
            );
          })()}
          <div className="grid grid-cols-7 gap-1">
            {PICKER_TEXTURES.map((t) => {
              const same = (f: (k: Texture["kind"]) => boolean) => f(t.kind) && f(texture.kind);
               const on = textureActive && (same(isLineKind) || same(isNoteKind) || same(isSuitKind) || same(isFaceKind) || texture.kind === t.kind || (t.kind === "star" && texture.kind === "starline"));
               const kind = same(isLineKind) || same(isNoteKind) || same(isSuitKind) || same(isFaceKind) ? texture.kind : t.kind;
              return (
                <Button variant="ghost" size="icon"
                  key={t.kind} title={tr(t.name)} aria-label={tr(t.name)} aria-pressed={on}
                  onClick={() => onTexture(texture.kind === "starline" && kind === "star" ? { ...texture, kind, outline: true } : { ...texture, kind })}
                  className={`texture-preview h-auto w-full aspect-square rounded border p-0 ${on ? "border-primary ring-1 ring-primary" : "border-border"}`}
                ><img alt="" className="h-full w-full object-contain" src={textureDataUrl({ ...texture, kind, opacity: 1, size: 0.5 }, true)} /></Button>
              );
            })}
          </div>
          {!textureActive && <p className="text-[11px] text-muted-foreground">{tr("Escolha um padrão para aplicá-lo ao país.")}</p>}
           {textureActive && (isLineKind(texture.kind) || isNoteKind(texture.kind) || isSuitKind(texture.kind) || isFaceKind(texture.kind)) && (() => {
             const face = isFaceKind(texture.kind);
             const opts = isLineKind(texture.kind) ? LINE_KINDS : isSuitKind(texture.kind) ? SUIT_KINDS : face ? FACE_KINDS : NOTE_KINDS;
            return (
               <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${face ? 4 : opts.length}, minmax(0, 1fr))` }} role="group" aria-label={isLineKind(texture.kind) ? tr("Estilo das linhas") : isSuitKind(texture.kind) ? tr("Naipe de baralho") : face ? tr("Emoção") : tr("Símbolo musical")}>
                {opts.map((l) => (
                   <Button variant="ghost" key={l.kind} title={tr(l.name)} aria-label={tr(l.name)} aria-pressed={texture.kind === l.kind} onClick={() => onTexture({ ...texture, kind: l.kind })}
                     className={`h-auto min-w-0 flex flex-col items-center gap-0.5 rounded border p-1 text-[9px] leading-tight ${texture.kind === l.kind ? "border-primary ring-1 ring-primary" : "border-border"}`}>
                    <img alt="" className="h-7 w-7" src={textureDataUrl({ ...texture, kind: l.kind, color: ink, opacity: 1, size: 0.5 }, true)} />
                    <span className="block w-full whitespace-normal break-words text-center">{tr(l.name)}</span>
                   </Button>
                ))}
              </div>
            );
          })()}
          {textureActive && FILLABLE.includes(texture.kind) && (
            <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1 text-[11px] font-semibold" role="group" aria-label={tr("Preenchimento")}>
              {([[false, tr("Preenchido")], [true, tr("Contorno")]] as const).map(([o, l]) => (
                <button key={l} aria-pressed={!!texture.outline === o} onClick={() => onTexture({ ...texture, outline: o })}
                  className={`rounded py-1 ${!!texture.outline === o ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{l}</button>
              ))}
            </div>
          )}
           {textureActive && ([[tr("Transparência"), "opacity", 0, 100, 100, 5], [tr("Espessura"), "size", 20, 100, 100, 5], [tr("Ângulo"), "angle", 0, 180, 1, 15], [tr("Quantidade"), "density", 1, 10, 1, 1]] as const).filter(([, k]) => k !== "density" || texture.kind !== "emoji").map(([l, k, min, max, div, step]) => {
            const cur = k === "angle" ? Math.round(texture.angle ?? 0) : Math.round(texture[k] * div);
            const set = (v: number) => onTexture({ ...texture, [k]: Math.min(max, Math.max(min, v)) / div });
            const off = k === "density" && texture.density === 0;
            return (
            <label key={k} className="flex items-center gap-2 text-[11px]">
              <span className="w-[4.5rem] shrink-0 text-muted-foreground">{l}</span>
              {k === "density" && (
                <button type="button" aria-label={tr("Único")} title={tr("Único: um símbolo por país")} aria-pressed={texture.density === 0}
                  onClick={(e) => { e.preventDefault(); onTexture({ ...texture, density: texture.density === 0 ? 5 : 0 }); }}
                  className={`h-6 w-6 shrink-0 rounded-full border-2 transition-colors ${texture.density === 0 ? "border-primary bg-primary shadow-[0_0_0_3px_hsl(var(--primary)/0.25)]" : "border-muted-foreground bg-background hover:border-foreground"}`} />
              )}
              <button type="button" aria-label={tr("Diminuir {name}", { name: l })} disabled={off || cur <= min} onClick={(e) => { e.preventDefault(); set(cur - step); }} className="tool-btn !h-6 !min-w-6 !px-0 text-sm">−</button>
              <input
                aria-label={l} type="range" min={min} max={max} step={k === "angle" ? 5 : 1} className={`min-w-0 flex-1 accent-primary ${off ? "opacity-40" : ""}`}
                value={off ? 1 : cur}
                onChange={(e) => set(+e.target.value)}
              />
              <button type="button" aria-label={tr("Aumentar {name}", { name: l })} disabled={off || cur >= max} onClick={(e) => { e.preventDefault(); set(cur + step); }} className="tool-btn !h-6 !min-w-6 !px-0 text-sm">+</button>
              <output className="w-10 shrink-0 text-right tabular-nums">{off ? tr("Único") : `${cur}${k === "density" ? "" : k === "angle" ? "°" : "%"}`}</output>
            </label>
          );})}
          {onRemoveTexture && <Button variant="secondary" size="sm" className="tool-btn !h-8 w-full" onClick={onRemoveTexture}><X size={14} /> {tr("Remover textura")}</Button>}
        </div>
      )}
      <div className="mb-3 grid grid-cols-2 gap-1 rounded-md bg-muted p-1 text-xs font-semibold">
        {(["preset", "custom"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded py-1.5 ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            {t === "preset" ? tr("Paleta") : tr("Personalizado")}
          </button>
        ))}
      </div>

      {tab === "preset" ? (
        <div className="max-h-64 space-y-2 overflow-auto pr-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{tr("Paleta")}</p>
          {PRESET_RAMPS.map((group) => (
            <section key={group.name} aria-label={tr(group.name)}>
              <h4 className="mb-1 text-[10px] font-semibold text-muted-foreground">{tr(group.name)}</h4>
              <div className="space-y-1.5">
                {group.ramps.map((colors, index) => (
                  <div key={index} className="palette-grid" data-testid="palette-ramp">
                    {colors.map((color) => <ColorSwatch key={color} color={color} label={`${tr(group.name)} · ${color}`} selected={value.toLowerCase() === color} onPick={() => onPick(color)} />)}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <CustomPicker hsv={hsv} onChange={(v) => { setHsv(v); setHex(hsvToHex(...v)); }} onRgb={setFromHex} cur={cur} onApply={() => onPick(cur)} />
      )}

      <div className="mt-3 flex gap-2">
        <div className="relative flex-1">
          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">HEX</span>
          <input
            className="field !pl-10 font-mono uppercase"
            value={hex}
            onChange={(e) => {
              setHex(e.target.value);
              const n = normHex(e.target.value);
              if (n) setHsv(hexToHsv(n));
            }}
            onKeyDown={(e) => {
              const n = normHex(hex);
              if (e.key === "Enter" && n) onPick(n);
            }}
          />
        </div>
        <button className="primary-btn" disabled={!normHex(hex)} onClick={() => { const n = normHex(hex); if (n) onPick(n); }}>
          {tr("Aplicar")}
        </button>
      </div>

      {onRestore && (
        <button className="tool-btn mt-3 w-full" onClick={onRestore}>
          <RotateCcw size={14} /> {tr("Restaurar cor original")}
        </button>
      )}
      </div>
      <div className="w-[78px] shrink-0 border-l border-border pl-2">
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{tr("Recentes")}</p>
        <div className="grid grid-flow-col grid-cols-2 grid-rows-8 gap-1">
          {Array.from({ length: 16 }, (_, i) => lightToDark(recent, (color) => color)[i]).map((c, i) =>
            c ? <ColorSwatch key={c} color={c} onPick={() => onPick(c)} />
              : <span key={"e" + i} className="h-8 w-8 rounded-sm border border-dashed border-border" />)}
        </div>
        {legendColors.length > 0 && (
          <>
            <hr className="my-2 border-border" />
            <p className="mb-1 text-[10px] font-semibold uppercase leading-tight tracking-wider text-muted-foreground">{tr("Legenda")}</p>
            <div className="grid grid-cols-2 gap-1">
              {lightToDark(legendColors.slice(0, 16), (item) => item.color).map((l, i) => (
                <ColorSwatch key={l.color + i} color={l.color} texture={l.texture} label={l.label || l.color}
                  onPick={() => { if (Date.now() - openedAt.current <= 400) return; if (onPickLegend) onPickLegend(l); else pickRaw(l.color); }} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function useDrag(onMove: (x: number, y: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const handler = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent | React.PointerEvent) => {
      const r = el.getBoundingClientRect();
      onMove(
        Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)),
        Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)),
      );
    };
    move(e);
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };
  return { ref, onPointerDown: handler };
}

function CustomPicker({
  hsv, onChange, onRgb, cur, onApply,
}: { hsv: [number, number, number]; onChange: (v: [number, number, number]) => void; onRgb: (h: string) => void; cur: string; onApply: () => void }) {
  const [h, s, v] = hsv;
  const sv = useDrag((x, y) => onChange([h, x, 1 - y]));
  const hue = useDrag((x) => onChange([x * 359.9, s, v]));
  const rgb = hexToRgb(cur);
  const [mode, setMode] = useState<"rgb" | "hsv">("rgb");
  return (
    <div className="space-y-3">
      <div
        {...sv}
        className="relative h-40 w-full touch-none cursor-crosshair rounded-md"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hsvToHex(h, 1, 1)})` }}
      >
        <span
          className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-foreground shadow"
          style={{ left: `${s * 100}%`, top: `${(1 - v) * 100}%`, background: cur }}
        />
      </div>
      <div
        {...hue}
        className="relative h-4 w-full touch-none cursor-pointer rounded-full"
        style={{ background: "linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)" }}
      >
        <span className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-foreground" style={{ left: `${(h / 360) * 100}%`, background: hsvToHex(h, 1, 1) }} />
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1 text-[11px] font-semibold">
        {(["rgb", "hsv"] as const).map((m) => (
          <button key={m} onClick={() => setMode(m)} className={`rounded py-1 ${mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{m.toUpperCase()}</button>
        ))}
      </div>
      {mode === "hsv" && ([["H", 359, h, 1], ["S", 100, s * 100, 100], ["V", 100, v * 100, 100]] as const).map(([k, max, val, div], i) => (
        <label key={k} className="flex items-center gap-2 text-xs">
          <span className="w-3 font-bold text-muted-foreground">{k}</span>
          <input
            type="range" min={0} max={max} value={Math.round(val)} className="flex-1 accent-primary"
            onChange={(e) => { const n: [number, number, number] = [h, s, v]; n[i] = +e.target.value / div; onChange(n); }}
          />
          <span className="w-8 text-right font-mono">{Math.round(val)}</span>
        </label>
      ))}
      {mode === "rgb" && (["R", "G", "B"] as const).map((k, i) => (
        <label key={k} className="flex items-center gap-2 text-xs">
          <span className="w-3 font-bold text-muted-foreground">{k}</span>
          <input
            type="range" min={0} max={255} value={rgb[i]} className="flex-1 accent-primary"
            onChange={(e) => { const n: [number, number, number] = [...rgb]; n[i] = +e.target.value; onRgb(rgbToHex(n[0], n[1], n[2])); }}
          />
          <span className="w-8 text-right font-mono">{rgb[i]}</span>
        </label>
      ))}
      <div className="flex items-center gap-2">
        <span className="h-9 flex-1 rounded-md border border-border" style={{ background: cur }} />
        <button className="primary-btn" onClick={onApply}>{tr("Usar esta cor")}</button>
      </div>
    </div>
  );
}
