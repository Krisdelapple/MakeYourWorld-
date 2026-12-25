import { memo, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type KeyboardEvent as RKeyboardEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, Undo2, Redo2, Save, FolderOpen, Download, Map as MapIcon, BarChart3, Type, ImagePlus, Trash2, Copy, ChevronUp, ChevronDown, ChevronsUp, ChevronsDown, Bold, Italic, AlignLeft, AlignCenter, AlignRight, FilePlus, X, Layers, Shapes, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ColorPicker";
import { ChartControls } from "@/components/ChartControls";
import { EditorSelect } from "@/components/EditorSelect";
import { ColorSwatch } from "@/components/ColorSwatch";
import { SHAPES, shapeDefinition, normalizeRotation, resizeShape } from "@/lib/shapes";
import { tr, useLang, loadLang, setLang } from "@/lib/translation";
import { listMaps, type MapDoc } from "@/lib/map-state";
import { loadThumbs } from "@/lib/thumbnails";
import { CHART_TYPES, type ChartType } from "@/lib/stats";
import { loadWorld, type Country } from "@/lib/world";
import { downloadBlob } from "@/lib/render-canvas";
import {
  elementActions, ART_SIZES, MAX_ART, MIN_ART, STUDIO_FONTS, clampSide, exportScale, pinchBox, addEl, clampBox, commit, deleteProject, duplicateEl, historyOf, listProjects, moveLayer, newProject, redo, removeEl, replace,
  saveProject, settle, snapshot, STUDIO_INCOMING, undo, updateEl, type El, type History, type StudioProject, type TextEl,
} from "@/lib/studio";
import { MAP_RATIO, chartUrl, importImage, mapUrl, renderProject, textFont } from "./studio-render";

import { LoadingScreen } from "@/components/LoadingScreen";

type AddTab = "maps" | "charts" | "text" | "image" | "shapes";
const uid = () => crypto.randomUUID();
const TEXT_PRESETS: { name: string; size: number; bold: boolean; h: number; background?: string }[] = [
  { name: "Título", size: 72, bold: true, h: 110 },
  { name: "Subtítulo", size: 44, bold: false, h: 70 },
  { name: "Legenda", size: 26, bold: false, h: 44 },
  { name: "Caixa de texto", size: 30, bold: false, h: 160, background: "#f3f4f6" },
];

/** embedded: the studio opened as a mode of "Baixar mapa", starting with a copy of the open map. */
export function Studio({ embedded }: { embedded?: { doc: MapDoc; onBack: () => void } } = {}) {
  useLang();
  useEffect(() => { setLang(loadLang()); }, []);
  const [h, setH] = useState<History>(() => historyOf(newProject()));
  const [sel, setSel] = useState<string | null>(null);
  const [backgroundSelected, setBackgroundSelected] = useState(false);
  const [tab, setTab] = useState<AddTab | null>(null);
  const [projects, setProjects] = useState<StudioProject[] | null>(null);
  const [countries, setCountries] = useState<Country[]>([]);
  const [exporting, setExporting] = useState(false);
  const [worldError, setWorldError] = useState(false);
  const p = h.present;
  const selected = p.elements.find((e) => e.id === sel);
  const incomingLoaded = useRef(false);
  useEffect(() => { loadWorld().then((w) => setCountries(w.countries)).catch(() => setWorldError(true)); }, []);
  // A map sent from "Baixar mapa" arrives once, as a copy, already selected.
  useEffect(() => {
    if (incomingLoaded.current) return;
    const raw = embedded ? JSON.stringify(embedded.doc) : sessionStorage.getItem(STUDIO_INCOMING); if (!raw) return;
    incomingLoaded.current = true;
    if (!embedded) sessionStorage.removeItem(STUDIO_INCOMING);
    try {
      const doc = snapshot(JSON.parse(raw) as MapDoc), id = uid(), w = 1400;
      setH((x) => commit(x, addEl(x.present, { id, kind: "map", doc, x: (x.present.width - w) / 2, y: (x.present.height - w * MAP_RATIO) / 2, w, h: w * MAP_RATIO })));
      setSel(id);
    } catch { /* ignore a broken hand-off */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (next: StudioProject) => setH((x) => commit(x, next));
  const patch = (id: string, v: Partial<El>) => change(updateEl(p, id, v));
  const add = (el: El) => { change(addEl(p, el)); setSel(el.id); setBackgroundSelected(false); setTab(null); };
  const center = (w: number, hh: number) => ({ x: (p.width - w) / 2, y: (p.height - hh) / 2, w, h: hh });

  // artboard scale to fit its area
  const area = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const fit = () => setScale(Math.min((el.clientWidth - 16) / p.width, Math.max(240, el.clientHeight - 16) / p.height));
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, [p.width, p.height]);

  // drag and resize: live changes, one undo step per gesture
  const drag = useRef<{ id: string; mode: "move" | "resize" | "rotate" | "width" | "height"; sx: number; sy: number; box: { x: number; y: number; w: number; h: number }; start: StudioProject; ratio?: number; rotation: number; center: { x: number; y: number }; angle: number } | null>(null);
  // two-finger pinch resizes the element being touched, as one undo step
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ id: string; d0: number; box: El; start: StudioProject } | null>(null);
  const dist = () => { const [a, b] = [...pointers.current.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const startPinch = () => {
    const d = drag.current, el = d && p.elements.find((x) => x.id === d.id);
    if (!d || !el || pointers.current.size !== 2) return;
    pinch.current = { id: el.id, d0: Math.max(1, dist()), box: { ...el, ...d.box } as El, start: d.start };
  };
  const down = (e: RPointerEvent, el: El, mode: "move" | "resize" | "rotate" | "width" | "height") => {
    e.stopPropagation(); e.preventDefault();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    if (pointers.current.size === 2 && drag.current) { startPinch(); return; }
    setSel(el.id); setBackgroundSelected(false);
    // maps, charts and images keep their proportions (Shift frees them); text boxes resize freely (Shift keeps them)
    const keep = (el.kind !== "text" && el.kind !== "shape" && el.kind !== "chart") !== e.shiftKey;
    const rect = (e.currentTarget as HTMLElement).closest('[data-testid="studio-element"]')?.getBoundingClientRect();
    const center = { x: rect ? rect.left + rect.width / 2 : e.clientX, y: rect ? rect.top + rect.height / 2 : e.clientY };
    drag.current = { id: el.id, mode, sx: e.clientX, sy: e.clientY, box: { x: el.x, y: el.y, w: el.w, h: el.h }, start: p, rotation: el.kind === "shape" ? el.rotation : 0, center, angle: Math.atan2(e.clientY - center.y, e.clientX - center.x), ...(keep ? { ratio: el.h / el.w } : {}) };
  };
  /** A second finger landing beside the element still starts a pinch. */
  const boardDown = (e: RPointerEvent) => {
    if (!drag.current || pointers.current.size !== 1) return;
    e.stopPropagation();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    startPinch();
  };
  const move = (e: RPointerEvent) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pc = pinch.current;
    if (pc) { const b = pinchBox(pc.box, dist() / pc.d0); setH((x) => replace(x, updateEl(x.present, pc.id, clampBox(b, p.width, p.height)))); return; }
    const d = drag.current; if (!d) return;
    if (d.mode === "rotate") {
      const angle = Math.atan2(e.clientY - d.center.y, e.clientX - d.center.x);
      const rotation = normalizeRotation(d.rotation + (angle - d.angle) * 180 / Math.PI);
      setH((x) => replace(x, updateEl(x.present, d.id, { rotation: e.shiftKey ? Math.round(rotation / 15) * 15 : rotation })));
      return;
    }
    const dx = (e.clientX - d.sx) / scale, dy = (e.clientY - d.sy) / scale;
    const isShape = d.start.elements.find((el) => el.id === d.id)?.kind === "shape";
    const b = isShape && d.mode !== "move" ? resizeShape(d.box, dx, dy, d.rotation, d.ratio, d.mode === "width" || d.mode === "height" ? d.mode : undefined) : d.mode === "move" ? { ...d.box, x: Math.round(d.box.x + dx), y: Math.round(d.box.y + dy) }
      : { ...d.box, w: Math.round(d.box.w + dx), h: Math.round(d.ratio ? (d.box.w + dx) * d.ratio : d.box.h + dy) };
    setH((x) => replace(x, updateEl(x.present, d.id, clampBox({ id: d.id, ...b }, p.width, p.height))));
  };
  const up = (e: RPointerEvent) => {
    pointers.current.delete(e.pointerId);
    const d = drag.current, pc = pinch.current;
    if (pc) { setH((x) => settle(x, pc.start)); pinch.current = null; drag.current = null; return; }
    if (d && !pointers.current.size) { setH((x) => settle(x, d.start)); drag.current = null; }
  };
  const nudge = (e: RKeyboardEvent, el: El) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const k = e.shiftKey ? 10 : 1;
    patch(el.id, clampBox({ ...el, x: el.x + (d[0] ?? 0) * k, y: el.y + (d[1] ?? 0) * k }, p.width, p.height));
  };

  const save = () => {
    if (saveProject(p)) toast.success(tr("Projeto do estúdio salvo"));
    else toast.error(tr("Sem espaço no navegador. Remova imagens grandes ou projetos antigos."));
  };
  const exportPng = async () => {
    if (exporting) return;
    if (!countries.length && p.elements.some((e) => e.kind === "map" || e.kind === "chart")) return;
    setExporting(true);
    try {
      const c = await renderProject(p, countries, exportScale(p.width, p.height));
      const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("PNG unavailable");
      downloadBlob(blob, `${p.title || "estudio"}.png`);
    } catch { toast.error(tr("Não foi possível exportar a imagem.")); }
    finally { setExporting(false); }
  };
  const openProject = (x: StudioProject) => { setH(historyOf(x)); setSel(null); setProjects(null); };

  return (
    <div className={`flex flex-col bg-background text-foreground ${embedded ? "h-full min-h-0" : "h-dvh"}`}>
      <header className="studio-header border-b border-border p-2">
        {embedded ? null : <Link to="/" search={{ view: "editor" }} aria-label={tr("Voltar ao mapa")} className="tool-btn"><ArrowLeft size={16} /></Link>}
        <div className={`min-w-0 ${embedded ? "col-span-2" : ""}`}>
          <p className="font-display text-xs font-semibold text-muted-foreground">{tr("Criar imagem")}</p>
          <input aria-label={tr("Nome do projeto")} className="w-full min-w-0 bg-transparent font-display text-base font-semibold focus:outline-none" placeholder={tr("Projeto sem título")} value={p.title} onChange={(e) => setH((x) => replace(x, { ...x.present, title: e.target.value }))} />
        </div>
        <div className="studio-header-actions">
        <Button variant="ghost" size="icon" aria-label={tr("Desfazer")} disabled={!h.past.length} onClick={() => setH(undo)}><Undo2 size={16} /></Button>
        <Button variant="ghost" size="icon" aria-label={tr("Refazer")} disabled={!h.future.length} onClick={() => setH(redo)}><Redo2 size={16} /></Button>
        <Button variant="ghost" size="icon" aria-label={tr("Projetos do estúdio")} onClick={() => setProjects(listProjects())}><FolderOpen size={16} /></Button>
        <Button variant="ghost" size="icon" aria-label={tr("Salvar projeto")} onClick={save}><Save size={16} /></Button>
        <Button size="sm" disabled={exporting || (!countries.length && p.elements.some((e) => e.kind === "map" || e.kind === "chart"))} onClick={exportPng}><Download size={14} />{tr(exporting ? "Exportando…" : "Exportar PNG")}</Button>
        </div>
      </header>

      {p.elements.some((e) => e.kind === "map" || e.kind === "chart") && !countries.length && <div className="absolute inset-0 z-50">{worldError ? <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 bg-background"><p>{tr("Esta página não carregou")}</p><Button onClick={() => window.location.reload()}>{tr("Tentar novamente")}</Button></div> : <LoadingScreen />}</div>}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <nav aria-label={tr("Ferramentas do estúdio")} className="flex shrink-0 gap-1 border-b border-border p-1.5 lg:w-20 lg:flex-col lg:border-b-0 lg:border-r">
          {([["maps", <MapIcon key="m" size={18} />, "Seus mapas"], ["charts", <BarChart3 key="c" size={18} />, "Gráficos"], ["text", <Type key="t" size={18} />, "Texto"], ["image", <ImagePlus key="i" size={18} />, "Imagem"], ["shapes", <Shapes key="s" size={18} />, "Formas"]] as const).map(([id, icon, label]) => (
            <button key={id} aria-pressed={tab === id} onClick={() => setTab(tab === id ? null : id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-md px-1 py-1.5 text-[11px] font-semibold transition-colors lg:flex-none ${tab === id ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>{icon}{tr(label)}</button>
          ))}
        </nav>
        {tab && <AddPanel tab={tab} project={p} current={embedded?.doc} countries={countries} onAdd={add} center={center} onClose={() => setTab(null)} />}

        <div ref={area} className="relative min-h-[40dvh] flex-1 overflow-auto bg-muted/60 p-2" onPointerDown={() => { if (!drag.current) { setSel(null); setBackgroundSelected(false); } }}>
          <div style={{ width: p.width * scale, height: p.height * scale }} className="mx-auto">
            <div data-testid="artboard" onPointerDown={(e) => { boardDown(e); if (!drag.current) { e.stopPropagation(); setSel(null); setBackgroundSelected(true); } }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
              style={{ width: p.width, height: p.height, transform: `scale(${scale})`, transformOrigin: "0 0", background: p.background, touchAction: sel ? "none" : undefined }}
              className="relative overflow-hidden shadow-panel">
              {p.elements.map((el) => (
                <div key={el.id} data-testid="studio-element" role="button" aria-label={tr(KIND[el.kind])} tabIndex={0}
                  onPointerDown={(e) => down(e, el, "move")} onFocus={() => setSel(el.id)} onKeyDown={(e) => nudge(e, el)}
                  style={{ left: el.x, top: el.y, width: el.w, height: el.h, touchAction: "none", transform: el.kind === "shape" ? `rotate(${el.rotation}deg)` : undefined }}
                  className={`absolute cursor-move select-none ${sel === el.id ? "outline outline-[3px] outline-primary" : "hover:outline hover:outline-2 hover:outline-primary/40"}`}>
                  <Content el={el} countries={countries} />
                  {sel === el.id && <span aria-label={tr("Redimensionar")} onPointerDown={(e) => down(e, el, "resize")} style={{ width: 32 / scale, height: 32 / scale, right: -16 / scale, bottom: -16 / scale, touchAction: "none" }} className="absolute cursor-nwse-resize rounded-full border-2 border-background bg-primary" />}
                  {sel === el.id && el.kind === "shape" && el.shape === "ellipse" && (["width", "height"] as const).map((axis) => <span key={axis} aria-label={tr(axis === "width" ? "Redimensionar largura" : "Redimensionar altura")} onPointerDown={(e) => down(e, el, axis)} style={{ width: 32 / scale, height: 32 / scale, ...(axis === "width" ? { right: -16 / scale, top: el.h / 2 - 16 / scale } : { bottom: -16 / scale, left: el.w / 2 - 16 / scale }), touchAction: "none" }} className={`absolute rounded-full border-2 border-background bg-primary ${axis === "width" ? "cursor-ew-resize" : "cursor-ns-resize"}`} />)}
                  {sel === el.id && el.kind === "shape" && <Button variant="secondary" size="icon" aria-label={tr("Rotacionar forma")} title={tr("Rotacionar forma")} onPointerDown={(e) => down(e, el, "rotate")} style={{ width: 32 / scale, height: 32 / scale, left: el.w / 2 - 16 / scale, top: -42 / scale }} className="absolute cursor-grab rounded-full border border-primary"><RotateCw style={{ width: 16 / scale, height: 16 / scale }} /></Button>}
                </div>
              ))}
              {selected && (() => {
                const a = elementActions(selected, p.width, p.height, scale, selected.kind === "shape" ? selected.rotation : 0);
                return <div data-testid="element-actions" role="group" aria-label={tr("Ações do elemento")} onPointerDown={(e) => e.stopPropagation()} className="absolute z-20 flex items-center justify-center gap-1 rounded-lg border border-border bg-card text-card-foreground shadow-sm" style={{ left: a.x, top: a.y, width: a.width, height: a.height }}>
                  <Button variant="ghost" size="icon" aria-label={tr("Duplicar")} style={{ width: 32 / scale, height: 32 / scale }} onClick={() => { const id = uid(); change(duplicateEl(p, selected.id, id)); setSel(id); }}><Copy style={{ width: 14 / scale, height: 14 / scale }} /></Button>
                  <Button variant="ghost" size="icon" aria-label={tr("Excluir elemento")} style={{ width: 32 / scale, height: 32 / scale }} onClick={() => { change(removeEl(p, selected.id)); setSel(null); }}><Trash2 style={{ width: 14 / scale, height: 14 / scale }} /></Button>
                </div>;
              })()}
              {!p.elements.length && <p className="studio-empty absolute inset-0 flex items-center justify-center text-muted-foreground">{tr("Adicione mapas, gráficos, textos e imagens")}</p>}
            </div>
          </div>
        </div>

        <aside className="max-h-[30dvh] shrink-0 space-y-3 overflow-auto border-t border-border p-3 lg:max-h-none lg:w-80 lg:border-l lg:border-t-0">
          {selected && <Props el={selected} project={p} patch={patch} />}
          <LayerList p={p} sel={sel} setSel={setSel} change={change} />
        </aside>
      </div>

      <footer className="studio-composition shrink-0 border-t border-border bg-card p-3" aria-label={tr("Configurações da imagem")}>
        <Settings p={p} change={change} backgroundSelected={backgroundSelected} />
      </footer>

      {projects && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3" onClick={() => setProjects(null)}>
          <div className="panel w-full max-w-md space-y-2 p-3" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={tr("Projetos do estúdio")}>
            <div className="flex items-center"><h2 className="flex-1 font-display font-semibold">{tr("Projetos do estúdio")}</h2><Button variant="ghost" size="icon" aria-label={tr("Fechar")} onClick={() => setProjects(null)}><X size={16} /></Button></div>
            <button className="primary-btn w-full" onClick={() => openProject(newProject())}><FilePlus size={14} /> {tr("Novo projeto")}</button>
            {!projects.length && <p className="text-sm text-muted-foreground">{tr("Nenhum projeto salvo ainda.")}</p>}
            <div className="max-h-[50dvh] space-y-1 overflow-auto">
              {projects.map((x) => (
                <div key={x.id} className="flex items-center gap-2 rounded-md border border-border p-2">
                  <button className="min-w-0 flex-1 text-left" onClick={() => openProject(x)}>
                    <p className="truncate text-sm font-semibold">{x.title || tr("Projeto sem título")}</p>
                    <p className="text-[11px] text-muted-foreground">{tr("{n} elementos", { n: x.elements.length })}</p>
                  </button>
                  <button aria-label={tr("Excluir projeto")} className="tool-btn" onClick={() => { deleteProject(x.id); setProjects(listProjects()); }}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const KIND: Record<El["kind"], string> = { map: "Mapa", chart: "Gráfico", text: "Texto", image: "Imagem", shape: "Forma" };

const Content = memo(function Content({ el, countries }: { el: El; countries: Country[] }) {
  const lang = useLang();
  const doc = el.kind === "map" || el.kind === "chart" ? el.doc : null;
  const chart = el.kind === "chart" ? `${el.chart}:${el.title}:${el.theme}:${el.hideNone}:${el.transparent}:${el.w}:${el.h}:${el.rounded}:${el.legendGap}` : "";
  const src = useMemo(() => (!countries.length ? "" : el.kind === "map" ? mapUrl(el, countries) : el.kind === "chart" ? chartUrl(el, countries) : ""), [el.kind, doc, chart, countries, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  if (el.kind === "map" || el.kind === "chart") return src ? <img src={src} alt="" draggable={false} className={`pointer-events-none h-full w-full ${el.kind === "chart" ? "object-fill" : "object-contain"}`} /> : <div className="h-full w-full animate-pulse bg-muted" />;
  if (el.kind === "image") return <img src={el.src} alt="" draggable={false} style={{ opacity: el.opacity, borderRadius: el.radius }} className="pointer-events-none h-full w-full object-contain" />;
  if (el.kind === "shape") return <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none h-full w-full" aria-hidden="true"><path d={shapeDefinition(el.shape).path} fill={el.color} /></svg>;
  const pad = el.background !== "transparent" ? 16 : 0;
  return <div style={{ font: textFont(el), color: el.color, textAlign: el.align, lineHeight: 1.25, padding: pad, background: el.background === "transparent" ? undefined : el.background, whiteSpace: "pre-wrap" }} className="h-full w-full overflow-hidden">{el.text}</div>;
});

function AddPanel({ tab, project, current, countries, onAdd, center, onClose }: { tab: AddTab; project: StudioProject; current?: MapDoc | undefined; countries: Country[]; onAdd: (e: El) => void; center: (w: number, h: number) => { x: number; y: number; w: number; h: number }; onClose: () => void }) {
  // maps are read only when the panel opens
  const maps = useMemo<MapDoc[]>(() => (tab === "maps" || tab === "charts" ? listMaps() : []), [tab]);
  const thumbs = useMemo(() => (tab === "maps" || tab === "charts" ? loadThumbs() : {}), [tab]);
  const [chart, setChart] = useState<ChartType>("pie");
  const file = useRef<HTMLInputElement>(null);
  const mw = project.width * 0.8;
  const addChart = (m: MapDoc) => onAdd({ id: uid(), kind: "chart", doc: snapshot(m), chart, title: m.title, theme: "light", hideNone: false, ...center(project.width * 0.5, project.width * 0.5 * (chart === "line" ? 0.6 : 0.62)) });
  const title = { maps: "Seus mapas", charts: "Gráficos", text: "Texto", image: "Imagem", shapes: "Formas" }[tab];
  const list = (pick: (m: MapDoc) => void) => maps.length ? (
    <div className="grid grid-cols-2 gap-2">
      {maps.map((m) => (
        <button key={m.id} onClick={() => pick(m)} className="overflow-hidden rounded-md border border-border text-left transition hover:border-primary">
          {thumbs[m.id] ? <img src={thumbs[m.id]!.url} alt="" className="aspect-[2/1] w-full object-cover" /> : <div className="aspect-[2/1] w-full bg-ocean" />}
          <p className="truncate px-1.5 py-1 text-[11px] font-semibold">{m.title || tr("Sem título")}</p>
        </button>
      ))}
    </div>
  ) : <p className="text-sm text-muted-foreground">{tr("Nenhum mapa salvo ainda. Salve um mapa no editor para usá-lo aqui.")}</p>;
  return (
    <section aria-label={tr(title)} className="panel absolute inset-x-2 top-[7.5rem] z-30 max-h-[60dvh] space-y-2 overflow-auto p-3 lg:static lg:inset-auto lg:z-auto lg:max-h-none lg:w-72 lg:rounded-none lg:shadow-none">
      <div className="flex items-center"><h2 className="flex-1 font-display text-sm font-semibold">{tr(title)}</h2><Button variant="ghost" size="icon" className="h-7 w-7" aria-label={tr("Fechar")} onClick={onClose}><X size={14} /></Button></div>
      {tab === "maps" && <>{<p className="text-[11px] text-muted-foreground">{tr("Cada mapa entra como uma cópia: o mapa original não muda.")}</p>}{list((m) => onAdd({ id: uid(), kind: "map", doc: snapshot(m), ...center(mw, mw * MAP_RATIO) }))}</>}
      {tab === "charts" && <>
        <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1 text-[11px] font-semibold" role="group" aria-label={tr("Tipo de gráfico")}>
          {CHART_TYPES.map((c) => <button key={c.id} aria-pressed={chart === c.id} onClick={() => setChart(c.id)} className={`rounded px-1 py-1.5 ${chart === c.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{tr(c.name)}</button>)}
        </div>
        {current && countries.length > 0 && <button className="primary-btn w-full" onClick={() => addChart(current)}><BarChart3 size={14} /> {tr("Gráfico deste mapa")}</button>}
        <p className="text-[11px] text-muted-foreground">{tr("Escolha o mapa com os dados do gráfico:")}</p>
        {countries.length ? list(addChart) : <p className="text-sm text-muted-foreground">{tr("Carregando o mundo…")}</p>}
      </>}
      {tab === "text" && <div className="grid gap-1.5">
        {TEXT_PRESETS.map((t) => (
          <button key={t.name} className="tool-btn justify-start" style={{ fontWeight: t.bold ? 700 : 400 }}
            onClick={() => onAdd({ id: uid(), kind: "text", text: tr(t.name), font: "Manrope", size: t.size, color: "#1f2a37", align: "left", bold: t.bold, italic: false, background: t.background ?? "transparent", ...center(project.width * 0.6, t.h) })}>{tr(t.name)}</button>
        ))}
      </div>}
      {tab === "image" && <>
        <input ref={file} type="file" accept="image/*" className="hidden" aria-label={tr("Importar imagem")} onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = "";
          if (!f) return;
          try { const img = await importImage(f); const w = Math.min(project.width * 0.5, img.w); onAdd({ id: uid(), kind: "image", src: img.src, opacity: 1, radius: 0, ...center(w, w * img.h / img.w) }); }
          catch { toast.error(tr("Não foi possível abrir a imagem.")); }
        }} />
        <button className="primary-btn w-full" onClick={() => file.current?.click()}><ImagePlus size={14} /> {tr("Importar do dispositivo")}</button>
      </>}
      {tab === "shapes" && <div className="grid grid-cols-4 gap-2">
        {SHAPES.map((s) => <Button key={s.id} variant="secondary" className="h-14" aria-label={tr(s.name)} title={tr(s.name)} onClick={() => onAdd({ id: uid(), kind: "shape", shape: s.id, color: "#e45a74", rotation: 0, ...center(project.width * 0.25, project.width * 0.25) })}>
          <svg viewBox="0 0 100 100" width="30" height="30" aria-hidden="true"><path d={s.path} fill="currentColor" /></svg>
        </Button>)}
      </div>}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-xs">{tr(label)}<div className="mt-1">{children}</div></label>;
}

function Props({ el, project, patch }: { el: El; project: StudioProject; patch: (id: string, v: Partial<El>) => void }) {
  const t = el as TextEl;
  const [colorPicker, setColorPicker] = useState(false);
  useEffect(() => { setColorPicker(false); }, [el.id]);
  return (
    <section className="tab-enter space-y-2" aria-label={tr("Propriedades")}>
      <div className="flex items-center gap-1">
        <h2 className="flex-1 font-display text-sm font-semibold">{tr(KIND[el.kind])}</h2>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {(["x", "y", "w", "h"] as const).map((k) => (
          <label key={k} className="text-[10px] uppercase text-muted-foreground">{k === "w" ? tr("Largura (px)") : k === "h" ? tr("Altura (px)") : k}
            <input type="number" className="field mt-0.5 px-1 text-xs" value={Math.round(el[k])} onChange={(e) => patch(el.id, clampBox({ ...el, [k]: +e.target.value }, project.width, project.height))} /></label>
        ))}
      </div>
      {el.kind === "map" && <p className="text-[11px] text-muted-foreground">{tr("Cópia de “{name}”. Arraste o canto para redimensionar; Shift libera a proporção.", { name: el.doc.title || tr("Sem título") })}</p>}
      {el.kind === "chart" && <>
        <Row label="Tipo de gráfico"><EditorSelect label={tr("Tipo de gráfico")} value={el.chart === "donut" ? "stacked" : el.chart} onChange={(v) => patch(el.id, { chart: v as ChartType })} options={CHART_TYPES.map((c) => ({ value: c.id, label: tr(c.name) }))} /></Row>
        <Row label="Título do gráfico"><input className="field" value={el.title} onChange={(e) => patch(el.id, { title: e.target.value })} /></Row>
        <ChartControls dimensions={false} value={{ rounded: el.rounded, legendGap: el.legendGap }} onChange={(v) => patch(el.id, v)} />
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={el.transparent ?? false} onChange={(e) => patch(el.id, { transparent: e.target.checked })} />{tr("Fundo transparente")}</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={el.hideNone} onChange={(e) => patch(el.id, { hideNone: e.target.checked })} />{tr("Ocultar não coloridos")}</label>
      </>}
      {el.kind === "text" && <>
        <Row label="Texto"><textarea className="field !h-24 py-1.5" value={t.text} onChange={(e) => patch(el.id, { text: e.target.value })} /></Row>
        <div className="grid grid-cols-2 gap-2">
          <Row label="Fonte"><EditorSelect label={tr("Fonte")} value={t.font} onChange={(v) => patch(el.id, { font: v })} options={STUDIO_FONTS.map((f) => ({ value: f, label: f }))} /></Row>
          <Row label="Tamanho"><input type="number" min={8} max={400} className="field" value={t.size} onChange={(e) => patch(el.id, { size: Math.max(8, Math.min(400, +e.target.value || 8)) })} /></Row>
        </div>
        <div className="flex items-center gap-1">
          <ColorSwatch color={t.color} label={tr("Cor do texto")} onPick={() => setColorPicker((v) => !v)} />
          {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([a, I]) => <Button key={a} variant={t.align === a ? "secondary" : "ghost"} size="icon" className="h-8 w-8" aria-label={tr({ left: "Alinhar à esquerda", center: "Centralizar", right: "Alinhar à direita" }[a])} aria-pressed={t.align === a} onClick={() => patch(el.id, { align: a })}><I size={14} /></Button>)}
          <Button variant={t.bold ? "secondary" : "ghost"} size="icon" className="h-8 w-8" aria-label={tr("Negrito")} aria-pressed={t.bold} onClick={() => patch(el.id, { bold: !t.bold })}><Bold size={14} /></Button>
          <Button variant={t.italic ? "secondary" : "ghost"} size="icon" className="h-8 w-8" aria-label={tr("Itálico")} aria-pressed={t.italic} onClick={() => patch(el.id, { italic: !t.italic })}><Italic size={14} /></Button>
        </div>
        <Row label="Fundo do texto"><div className="flex gap-2">{["transparent", "#ffffff", "#f3f4f6", "#121a26"].map((color) => <ColorSwatch key={color} color={color} label={color === "transparent" ? tr("Sem fundo") : color} selected={t.background === color} onPick={() => patch(el.id, { background: color })} />)}</div></Row>
      </>}
      {el.kind === "shape" && <>
        <Row label="Forma"><EditorSelect label={tr("Forma")} value={el.shape} onChange={(v) => { const shape = SHAPES.find((s) => s.id === v); if (shape) patch(el.id, { shape: shape.id }); }} options={SHAPES.map((s) => ({ value: s.id, label: tr(s.name) }))} /></Row>
        <Row label="Rotação"><div className="flex items-center gap-2"><input type="range" aria-label={tr("Rotação")} min={0} max={360} step={1} value={el.rotation} className="min-w-0 flex-1 accent-primary" onChange={(e) => patch(el.id, { rotation: normalizeRotation(+e.target.value) })} /><input type="number" aria-label={tr("Rotação em graus")} className="field w-20" value={Math.round(el.rotation)} onChange={(e) => patch(el.id, { rotation: normalizeRotation(+e.target.value) })} /><span className="text-xs">°</span></div></Row>
        <ColorSwatch color={el.color} label={tr("Cor da forma")} onPick={() => setColorPicker((v) => !v)} />
      </>}
      {colorPicker && (el.kind === "shape" || el.kind === "text") && <ColorPicker embedded title={tr(el.kind === "shape" ? "Cor da forma" : "Cor do texto")} value={el.color} recent={[]} onPick={(color) => patch(el.id, { color })} onClose={() => setColorPicker(false)} />}
      {el.kind === "image" && <>
        <Row label="Opacidade"><input type="range" min={0.1} max={1} step={0.05} className="w-full accent-primary" value={el.opacity} onChange={(e) => patch(el.id, { opacity: +e.target.value })} /></Row>
        <Row label="Cantos arredondados"><input type="range" min={0} max={200} step={2} className="w-full accent-primary" value={el.radius} onChange={(e) => patch(el.id, { radius: +e.target.value })} /></Row>
      </>}
    </section>
  );
}

function Settings({ p, change, backgroundSelected }: { p: StudioProject; change: (p: StudioProject) => void; backgroundSelected: boolean }) {
  const preset = ART_SIZES.find((x) => x.w === p.width && x.h === p.height);
  const [custom, setCustom] = useState(!preset);
  const [draft, setDraft] = useState({ w: String(p.width), h: String(p.height) });
  const [picker, setPicker] = useState(false);
  useEffect(() => { setDraft({ w: String(p.width), h: String(p.height) }); }, [p.width, p.height]);
  const applySize = () => { const w = clampSide(+draft.w), hh = clampSide(+draft.h); setDraft({ w: String(w), h: String(hh) }); if (w !== p.width || hh !== p.height) change({ ...p, width: w, height: hh }); };
  return (
    <section className="space-y-2" aria-label={tr("Composição")}>
      <h2 className="font-display text-sm font-semibold">{tr("Composição")}</h2>
      <p className="text-xs">{tr("Proporção")}</p>
      <div role="group" aria-label={tr("Proporção")} className="grid grid-cols-[repeat(4,minmax(0,1fr))_minmax(5.5rem,1.5fr)] gap-1 rounded-md bg-muted p-1 text-[11px] font-semibold">
        {ART_SIZES.map((s) => <button key={s.id} aria-pressed={!custom && preset?.id === s.id} onClick={() => { setCustom(false); change({ ...p, width: s.w, height: s.h }); }} className={`rounded px-1 py-1.5 transition-colors ${!custom && preset?.id === s.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{s.id}</button>)}
        <button aria-pressed={custom} onClick={() => setCustom(true)} className={`rounded px-1 py-1.5 transition-colors ${custom ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{tr("Personalizado")}</button>
      </div>
      {custom ? <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-1.5">
        {(["w", "h"] as const).map((k) => <label key={k} className="text-[11px] text-muted-foreground">{tr(k === "w" ? "Largura (px)" : "Altura (px)")}
          <input type="number" min={MIN_ART} max={MAX_ART} className="field mt-0.5 text-xs" value={draft[k]} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} onBlur={applySize} onKeyDown={(e) => { if (e.key === "Enter") applySize(); }} /></label>)}
        <Button size="sm" variant="secondary" onClick={applySize}>{tr("Aplicar")}</Button>
      </div> : <p className="text-[11px] text-muted-foreground">{p.width} × {p.height} px</p>}
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={p.background === "transparent"} onChange={(e) => change({ ...p, background: e.target.checked ? "transparent" : "#ffffff" })} />{tr("Fundo transparente")}</label>
      {backgroundSelected && <ColorSwatch color={p.background} label={tr("Cor de fundo")} onPick={() => setPicker((v) => !v)} />}
      {backgroundSelected && picker && <ColorPicker embedded title={tr("Cor de fundo")} value={p.background} recent={[]} onPick={(c) => change({ ...p, background: c })} onClose={() => setPicker(false)} />}
      <p className="text-[11px] text-muted-foreground">{tr("Toque em um elemento para editá-lo. Arraste para mover e use o círculo no canto para redimensionar.")}</p>
    </section>
  );
}

function LayerList({ p, sel, setSel, change }: { p: StudioProject; sel: string | null; setSel: (id: string) => void; change: (p: StudioProject) => void }) {
  if (!p.elements.length) return null;
  const label = (e: El) => e.kind === "text" ? e.text.slice(0, 24) || tr("Texto") : e.kind === "map" || e.kind === "chart" ? `${tr(KIND[e.kind])} · ${e.doc.title || tr("Sem título")}` : e.kind === "shape" ? tr(shapeDefinition(e.shape).name) : tr("Imagem");
  return (
    <section className="space-y-1 border-t border-border pt-3" aria-label={tr("Camadas")}>
      <h2 className="flex items-center gap-1.5 font-display text-sm font-semibold"><Layers size={14} />{tr("Camadas")}</h2>
      {[...p.elements].reverse().map((e, i, all) => (
        <div key={e.id} className={`flex items-center gap-0.5 rounded-md px-1 text-xs transition-colors ${sel === e.id ? "bg-accent" : ""}`}>
          <button className="min-w-0 flex-1 truncate py-1.5 text-left" onClick={() => setSel(e.id)}>{label(e)}</button>
          {([["top", ChevronsUp, "Trazer para frente"], ["up", ChevronUp, "Subir camada"], ["down", ChevronDown, "Descer camada"], ["bottom", ChevronsDown, "Enviar para trás"]] as const).map(([d, I, n]) => (
            <Button key={d} variant="ghost" size="icon" className="h-7 w-7" aria-label={tr(n)} disabled={d === "top" || d === "up" ? i === 0 : i === all.length - 1} onClick={() => change(moveLayer(p, e.id, d))}><I size={13} /></Button>
          ))}
        </div>
      ))}
    </section>
  );
}
