import { RemoteNavigation } from "@/components/RemoteNavigation";
import { panDirection, panProgress, remoteDirection, type Direction } from "@/lib/dpad";
import { tr, useLang, countryName } from "@/lib/translation";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Plus, Minus, Maximize, Minimize, RotateCcw, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { MAP_W, type Country } from "@/lib/world";
import { type Texture, patternId, textureDataUrl, cellSize, cellHeight, singlePlacement } from "@/lib/textures";

interface Props {
  countries: Country[];
  mapH: number;
  colors: Record<string, string>;
  selected: string | null;
  visible: (c: Country) => boolean;
  onSelect: (id: string) => void;
  focus: { id: string; n: number } | null;
  textures?: Record<string, Texture> | undefined;
  /** Visual-only territory names in the interface language. */
  labels?: boolean;
  dpad?: boolean;
}

const MIN_Z = 1, MAX_Z = 200; // doubled range; the indicator stays capped at 1000%
const SLACK = 60; // px of vertical play beyond the edges
const clampY = (y: number, th: number, h: number) => th <= h ? Math.min((h - th) / 2 + SLACK, Math.max((h - th) / 2 - SLACK, y)) : Math.min(SLACK, Math.max(h - th - SLACK, y));
export const shownPct = (z: number) => Math.min(1000, Math.round(100 + ((z - 1) / 99) * 900));

const CountryGeometry = memo(function CountryGeometry({ countries, colors, visible, textures }: Pick<Props, "countries" | "colors" | "visible" | "textures">) {
  return <>
      {countries.map((c) => (
        <path
          key={c.id}
          data-id={c.id}
          d={c.d}
          fill={colors[c.id] ?? "var(--land)"}
          opacity={visible(c) ? 1 : 0.25}
          className="cursor-pointer stroke-land-stroke hover:brightness-110"
          strokeWidth={0.6}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {textures && countries.map((c) => {
        const t = textures[c.id];
        if (!t) return null;
        if (t.density === 0) {
          const a = singlePlacement(c);
          return <image key={"t" + c.id} data-single-country={c.id} href={textureDataUrl(t, true)} x={a.x} y={a.y} width={a.size} height={a.size} transform={t.angle ? `rotate(${t.angle} ${a.x + a.size / 2} ${a.y + a.size / 2})` : undefined} opacity={visible(c) ? 1 : 0.25} className="pointer-events-none" />;
        }
        return <path key={"t" + c.id} d={c.d} fill={`url(#${patternId(t)})`} opacity={visible(c) ? 1 : 0.25} className="pointer-events-none" />;
      })}
  </>;
});

/** Names sit on the interior anchor; only territories wide enough on screen get one, so labels never pile up. */
const Labels = memo(function Labels({ countries, sc, lang }: { countries: Country[]; sc: number; lang: string }) {
  const fs = 11 / sc;
  return <g className="pointer-events-none" aria-hidden="true" data-lang={lang}>
    {countries.filter((c) => c.size * sc > 46).map((c) => {
      const a = c.symbol ?? { x: c.cx, y: c.cy };
      return <text key={"n" + c.id} data-label={c.id} x={a.x} y={a.y} fontSize={fs} textAnchor="middle" dominantBaseline="central" className="map-label" strokeWidth={2.5 / sc}>{countryName(c)}</text>;
    })}
  </g>;
});

const Tile = memo(function Tile({
  countries, colors, selected, visible, hitR, textures,
}: { countries: Country[]; colors: Record<string, string>; selected: string | null; visible: (c: Country) => boolean; hitR: number; textures?: Record<string, Texture> | undefined }) {
  return (
    <>
      <CountryGeometry countries={countries} colors={colors} visible={visible} textures={textures} />
      {/* enlarged hit targets so micro-states and islands stay clickable */}
      {countries.filter((c) => c.size < 6).map((c) => (
        <circle key={"h" + c.id} data-id={c.id} cx={c.cx} cy={c.cy} r={hitR} fill={colors[c.id] ?? "var(--land)"} fillOpacity={0.001} className="cursor-pointer" />
      ))}
      {selected && (() => {
        const c = countries.find((x) => x.id === selected);
        if (!c) return null;
        return (
          <>
            <path d={c.d} fill="none" className="pointer-events-none stroke-select" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
            {c.size < 6 && <circle cx={c.cx} cy={c.cy} r={hitR} fill="none" className="pointer-events-none stroke-select" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
          </>
        );
      })()}
    </>
  );
});

export function WorldMap({ countries, mapH, colors, selected, visible, onSelect, focus, textures, labels = false, dpad = false }: Props) {
  const lang = useLang();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const [view, setView] = useState({ z: 1, x: 0, y: 0 });
  const [fullscreen, setFullscreen] = useState(false);
  const [isNativeApp, setIsNativeApp] = useState(false);
  useEffect(() => {
    // Capacitor exposes this bridge in its native WebView. Keep the web control
    // on the regular site, but omit it from the installed Android app.
    const capacitorWindow = window as Window & {
      Capacitor?: { isNativePlatform?: () => boolean };
    };
    setIsNativeApp(Boolean(capacitorWindow.Capacitor?.isNativePlatform?.()));
  }, []);
  useEffect(() => {
    if (isNativeApp) return;
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    sync(); document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [isNativeApp]);
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        if (!document.documentElement.requestFullscreen) throw new Error("Fullscreen unavailable");
        await document.documentElement.requestFullscreen();
      }
    } catch { toast.error(tr("Tela cheia indisponível neste navegador.")); }
  };
  const viewRef = useRef(view);
  const sizeRef = useRef({ w: 1, h: 1, th: 1 });
  viewRef.current = view;
  const panFrame = useRef(0);
  const panTarget = useRef<typeof view | null>(null);
  const stopPan = () => { cancelAnimationFrame(panFrame.current); panTarget.current = null; };
  const pan = (direction: Direction) => {
    cancelAnimationFrame(panFrame.current);
    const start = viewRef.current;
    const next = panDirection(panTarget.current ?? start, direction, 48);
    next.y = clampY(next.y, sizeRef.current.th * next.z, sizeRef.current.h);
    panTarget.current = next;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setView(next); panTarget.current = null; return; }
    const began = performance.now();
    const tick = (now: number) => {
      const t = panProgress(now - began);
      const v = { ...start, x: start.x + (next.x - start.x) * t, y: start.y + (next.y - start.y) * t };
      viewRef.current = v; setView(v);
      if (t < 1) panFrame.current = requestAnimationFrame(tick);
      else panTarget.current = null;
    };
    panFrame.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(panFrame.current), []);
  useEffect(() => { if (!dpad) stopPan(); }, [dpad]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // base scale: fit whole rectangle in viewport
  const s0 = Math.min(size.w / MAP_W, size.h / mapH);
  const centerView = (z = 1) => ({ z, x: (size.w - MAP_W * s0 * z) / 2, y: (size.h - mapH * s0 * z) / 2 });
  useEffect(() => { setView(centerView()); }, [size.w, size.h, mapH]); // eslint-disable-line

  const zoomAt = (px: number, py: number, nz: number) => {
    stopPan();
    setView((v) => {
      const z = Math.min(MAX_Z, Math.max(MIN_Z, nz));
      const k = z / v.z;
      return { z, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
    });
  };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      zoomAt(e.clientX - r.left, e.clientY - r.top, viewRef.current.z * Math.exp(-dy * 0.002));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    if (!focus) return;
    const c = countries.find((x) => x.id === focus.id);
    if (!c) return;
    const z = Math.min(MAX_Z, Math.max(viewRef.current.z, Math.min(12, 300 / Math.max(c.size, 4))));
    const sc = s0 * z;
    setView({ z, x: size.w / 2 - c.cx * sc, y: (size.w < 640 ? size.h * 0.25 : size.h / 2) - c.cy * sc });
  }, [focus]); // eslint-disable-line

  // pointer handling: pan with drag, pinch with two pointers, click to select
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    stopPan();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 1) moved.current = 0;
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z: viewRef.current.z };
      moved.current = 99;
    }
  };
  const onMove = (e: React.PointerEvent) => {
    const p = pts.current.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2 && pinch.current) {
      const [a, b] = [...pts.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const element = box.current;
      if (!element) return;
      const r = element.getBoundingClientRect();
      zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, pinch.current.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d));
      return;
    }
    moved.current += Math.abs(dx) + Math.abs(dy);
    setView((v) => {
      const th = sizeRef.current.th * v.z;
      const h = sizeRef.current.h;
      const y = clampY(v.y + dy, th, h);
      return { ...v, x: v.x + dx, y };
    });
  };
  const onUp = (e: React.PointerEvent) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) pinch.current = null;
    if (pts.current.size === 0 && moved.current < 6) {
      const el = document.elementFromPoint(e.clientX, e.clientY) as Element | null;
      const id = el?.getAttribute("data-id");
      if (id) onSelect(id);
    }
  };

  // circular wrap: normalise offset into one tile, then repeat tiles to cover viewport
  const sc = s0 * view.z;
  const tw = MAP_W * sc, th = mapH * sc;
  sizeRef.current = { w: size.w, h: size.h, th: mapH * s0 };
  const ox = ((view.x % tw) + tw) % tw - tw;
  // vertical: no wrap, keep the map inside the viewport
  const oy = clampY(view.y, th, size.h);
  const nx = Math.ceil((size.w - ox) / tw), ny = 1;
  const hitR = 5 / sc;

  const tile = useMemo(
    () => <Tile countries={countries} colors={colors} selected={selected} visible={visible} hitR={hitR} textures={textures} />,
    [countries, colors, selected, visible, hitR, textures],
  );

  const patterns = useMemo(() => ([...new Map(Object.values(textures ?? {}).filter((t) => t.density !== 0).map((t) => [patternId(t), t])).values()].map((t) => {
            const k = cellSize(t);
            return (
              <pattern key={patternId(t)} id={patternId(t)} patternUnits="userSpaceOnUse" patternTransform={t.angle ? `rotate(${t.angle})` : undefined} width={k} height={cellHeight(t)}>
                <image href={textureDataUrl(t)} width={k} height={cellHeight(t)} preserveAspectRatio="none" />
              </pattern>
            );
          })), [textures]);

  const copies: [number, number][] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) copies.push([i, j]);

  return (
    <div
      ref={box}
      className="relative h-full w-full touch-none select-none overflow-hidden bg-ocean"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <RemoteNavigation enabled={dpad} />
      <svg data-testid="world-map" data-view-x={view.x} data-view-y={view.y} data-panning={panTarget.current ? "true" : "false"} width={size.w} height={size.h} className="block">
        <defs>
          {patterns}
        </defs>
        {copies.map(([i, j]) => (
          <g key={`${i}-${j}`} transform={`translate(${ox + i * tw},${oy + j * th}) scale(${sc})`}>
            {tile}
            {labels && <Labels countries={countries} sc={sc} lang={String(lang)} />}
          </g>
        ))}
      </svg>
      {dpad && <div role="group" aria-label={tr("Controle direcional")} className="absolute bottom-3 right-16 grid grid-cols-3 gap-1" onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => { const direction = remoteDirection(e.key); if (direction) { e.preventDefault(); e.stopPropagation(); pan(direction); } }}>
        {([["up", ArrowUp, "Mover mapa para cima", "col-start-2"], ["left", ArrowLeft, "Mover mapa para esquerda", "col-start-1 row-start-2"], ["right", ArrowRight, "Mover mapa para direita", "col-start-3 row-start-2"], ["down", ArrowDown, "Mover mapa para baixo", "col-start-2 row-start-3"]] as const).map(([direction, Icon, label, position]) => <Button key={direction} variant="secondary" size="icon" aria-label={tr(label)} className={`h-8 w-8 rounded-lg border border-border shadow-sm ${position}`} onClick={() => pan(direction)}><Icon size={14} /></Button>)}
      </div>}
      <div className="absolute bottom-3 right-3 flex flex-col gap-1" onPointerDown={(e) => e.stopPropagation()}>
        <button aria-label={tr("Aproximar")} className="tool-btn" onClick={() => zoomAt(size.w / 2, size.h / 2, view.z * 1.5)}><Plus size={16} /></button>
        <span className="panel px-1 py-0.5 text-center text-[10px] font-bold">{shownPct(view.z)}%</span>
        <button aria-label={tr("Afastar")} className="tool-btn" onClick={() => zoomAt(size.w / 2, size.h / 2, view.z / 1.5)}><Minus size={16} /></button>
        <Button variant="secondary" size="icon" aria-label={tr("Ver mapa inteiro")} title={tr("Ver mapa inteiro")} className="tool-btn" onClick={() => setView(centerView())}><RotateCcw size={16} /></Button>
        {!isNativeApp && <Button variant="secondary" size="icon" aria-label={tr(fullscreen ? "Sair da tela cheia" : "Tela cheia")} title={tr(fullscreen ? "Sair da tela cheia" : "Tela cheia")} aria-pressed={fullscreen} className="tool-btn" onClick={toggleFullscreen}>{fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}</Button>}
      </div>
    </div>
  );
}
