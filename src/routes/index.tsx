import { Link, createFileRoute } from "@tanstack/react-router";
import { deleteThumb, isStale, loadThumbs, renderMapImage, saveThumb } from "@/lib/thumbnails";
import { tr, useLang, countryName, setLang, loadLang } from "@/lib/translation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, FolderOpen, Save, Download, X, Plus, Trash2, FilePlus, Globe2, MoreVertical, Upload, Copy, Undo2, Redo2, RotateCcw, Terminal, Palette, Settings, PersonStanding, Map as MapIcon, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";
import { ColorSwatch } from "@/components/ColorSwatch";
import { Checkbox } from "@/components/ui/checkbox";
import { DEFAULT_TEXTURE, textureDataUrl, type Texture } from "@/lib/textures";
import { Grid3x3, Pipette } from "lucide-react";

/** Legend/stat swatch: colour with its pattern symbol on top. */
function swatch(color: string, t?: Texture) {
  if (!t || typeof document === "undefined") return { background: color };
  return { backgroundColor: color, backgroundImage: `url(${textureDataUrl(t, true)})`, backgroundSize: "contain", backgroundPosition: "center", backgroundRepeat: "no-repeat" };
}
import { click } from "@/lib/sound";
import { LegendStats } from "@/components/LegendStats";
import { exportBase, parseImport, type ImportResult } from "@/lib/legend-codes";
import { toast } from "sonner";
import { WorldMap } from "@/components/WorldMap";
import { FpsMonitor } from "@/components/FpsMonitor";
import { usePresence } from "@/hooks/use-presence";
import { continentTap, type ContinentTap } from "@/lib/interface-performance";
import { ContinentMiniMap } from "@/components/ContinentMiniMap";
import { Changelog } from "@/components/Changelog";
import { ColorPicker } from "@/components/ColorPicker";
import { Preview } from "@/components/Preview";
import { loadWorld, CONTINENTS, DEFAULT_FILL, applyTheme, type Country } from "@/lib/world";
import {
  newDoc, paintCountry, bucketPaint, copyLook, legendOf, eraseCountry, setCountryNote, countryInfo, sampleCountryColor, setCountryTexture, listMaps, saveMap, deleteMap, loadFavorites, toggleFavorite, loadRecent, pushRecent, normHex, type MapDoc,
} from "@/lib/map-state";

import { HomeScreen } from "@/components/HomeScreen";
import { LoadingScreen } from "@/components/LoadingScreen";
import { GeneralCustomization } from "@/components/GeneralCustomization";
import { AccessibilitySettings } from "@/components/AccessibilitySettings";
import { LegendSearch } from "@/components/LegendSearch";
import { MapsList } from "@/components/library/MapsList";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { view?: "editor" | "maps" } => search["view"] === "editor" || search["view"] === "maps" ? { view: search["view"] } : {},
  head: () => ({
    meta: [
      { title: "Make Your World — pinte e personalize mapas-múndi" },
      { name: "description", content: "Pinte cada país do mundo, crie legendas, salve mapas e exporte em PNG ou vídeo timelapse." },
      { property: "og:title", content: "Make Your World" },
      { property: "og:description", content: "Ferramenta interativa para colorir e personalizar mapas mundiais." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Tool = "paint" | "erase" | "bucket" | "write" | "inspect";

/** Two-tone icons for the five map tools (soft fill + outline, follow the button text colour). */
function ToolIcon({ t }: { t: Tool }) {
  const soft = { fill: "currentColor", fillOpacity: 0.28, stroke: "none" } as const;
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {t === "paint" && <>
        <path d="M14.5 3.5 20.5 9.5 12 15l-3-3z" {...soft} />
        <path d="M14.5 3.5 20.5 9.5 12 15l-3-3z" /><path d="m11 13.5-1 1" />
        <path d="M8.2 13.2c-2.4.1-3.6 1.6-3.8 3.6-.2 1.5-.9 2.6-2.1 3.2 3.4.6 7.4-.2 8.1-3.6z" fill="currentColor" />
      </>}
      {t === "erase" && <>
        <path d="M9.5 20 4 14.5a1.5 1.5 0 0 1 0-2.1l3.4-3.4 7.6 7.6L12 20z" {...soft} />
        <path d="m7.4 9 6.9-6.9a1.5 1.5 0 0 1 2.1 0l5.5 5.5a1.5 1.5 0 0 1 0 2.1L12 20H9.5L4 14.5a1.5 1.5 0 0 1 0-2.1z" />
        <path d="m7.4 9 7.6 7.6" /><path d="M14 20h7" />
      </>}
      {t === "bucket" && <>
        <path d="M3.5 11.5 11 4l7.5 7.5L12 18a2.1 2.1 0 0 1-3 0l-5.5-5.5z" {...soft} />
        <path d="M3.5 11.5 11 4l7.5 7.5L12 18a2.1 2.1 0 0 1-3 0l-4.5-4.5a1.4 1.4 0 0 1-1-2z" /><path d="M3.5 11.5h15" />
        <path d="m8 2.5 3 1.5" />
        <path d="M20.5 14.5s-2 2.4-2 3.8a2 2 0 0 0 4 0c0-1.4-2-3.8-2-3.8z" fill="currentColor" />
      </>}
      {t === "write" && <>
        <path d="M15.5 4.5 19.5 8.5 9 19H5v-4z" {...soft} />
        <path d="M15.5 4.5 17.6 2.4a1.4 1.4 0 0 1 2 0l2 2a1.4 1.4 0 0 1 0 2L19.5 8.5 9 19H5v-4z" /><path d="m13.5 6.5 4 4" />
        <path d="M13 21.5h8" />
      </>}
      {t === "inspect" && <>
        <circle cx="10.5" cy="10.5" r="7" {...soft} />
        <circle cx="10.5" cy="10.5" r="7" /><path d="m21 21-5.5-5.5" strokeWidth="2.6" />
        <path d="M8.6 8.6a2 2 0 1 1 2.6 1.9c-.5.2-.7.6-.7 1.1v.4" /><path d="M10.5 14.3h.01" strokeWidth="2.4" />
      </>}
    </svg>
  );
}

type Panel = null | "search" | "legend" | "maps" | "custom";

function Index() {
  const { view } = Route.useSearch();
  return view ? <MapEditor initialMaps={view === "maps"} /> : <HomeScreen />;
}

function MapEditor({ initialMaps }: { initialMaps: boolean }) {
  const [loadError, setLoadError] = useState(false);
  const [rawWorld, setWorld] = useState<{ countries: Country[]; height: number } | null>(null);
  const lang = useLang();
  // country names follow the interface language; namePt keeps the map's own name for imports
  const world = useMemo(() => rawWorld && { ...rawWorld, countries: rawWorld.countries.map((c) => ({ ...c, namePt: c.name, name: countryName(c, lang) })) }, [rawWorld, lang]);
  const [doc, setDoc] = useState<MapDoc>(() => newDoc());
  const [selected, setSelected] = useState<string | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [panel, setPanel] = useState<Panel>(initialMaps ? "maps" : null);
  const [preview, setPreview] = useState(false);
  const [focus, setFocus] = useState<{ id: string; n: number } | null>(null);
  const [conts, setConts] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  /** Legend filter of the search: legend ids and "none" (Não pintados); empty = every territory. */
  const [legendFilter, setLegendFilter] = useState<Set<string>>(new Set());
  /** Personalizar mapa: continents that can be painted; empty = Todos. */
  const [paintable, setPaintable] = useState<Set<string>>(new Set());
  useEffect(() => { setLang(loadLang()); }, []);
  useEffect(() => { try { setPaintable(new Set(JSON.parse(localStorage.getItem("eyw-paintable") || "[]"))); } catch { /* keep Todos */ } }, []);
  const paintableRef = useRef(paintable);
  paintableRef.current = paintable;
  const lastContinentTap = useRef<ContinentTap | null>(null);
  const changePaintable = useCallback((k: string | null) => {
    const result = continentTap(paintableRef.current, k, performance.now(), lastContinentTap.current);
    lastContinentTap.current = result.tap;
    paintableRef.current = result.selection;
    setPaintable(result.selection);
    try { localStorage.setItem("eyw-paintable", JSON.stringify([...result.selection])); } catch { /* visual filter still works */ }
  }, []);
  const [showFps, setShowFps] = useState(false);
  const [customTab, setCustomTab] = useState<"geral" | "mapa" | "access">("geral");
  const [dpad, setDpad] = useState(false);
  useEffect(() => { setDpad(localStorage.getItem("eyw-dpad") === "true"); }, []);
  const changeDpad = (on: boolean) => { setDpad(on); localStorage.setItem("eyw-dpad", String(on)); };
  const [showNames, setShowNames] = useState(false);
  const panelPresence = usePresence(panel);
  const [bucketFull, setBucketFull] = useState(false);
  const [legendTexMode, setLegendTexMode] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuPresence = usePresence(menu);
  const [bucket, setBucket] = useState<"off" | "paint" | "erase">("off");
  const [bucketColor, setBucketColor] = useState<string | null>(null);
  const [bucketTex, setBucketTex] = useState<Texture | null>(null);
  const [eyedropper, setEyedropper] = useState(false);
  const [tool, setTool] = useState<Tool>("paint");
  const eyeForPicker = useRef(false);
  useEffect(() => {
    if (!eyedropper) return;
    const cancel = (e: KeyboardEvent) => { if (e.key === "Escape") setEyedropper(false); };
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, [eyedropper]);
  const [texMode, setTexMode] = useState(false);
  const [tex, setTex] = useState<Texture>(DEFAULT_TEXTURE);
  useEffect(() => {
    const h = (e: PointerEvent) => { if ((e.target as HTMLElement).closest("button:not(:disabled)")) click("tap"); };
    const k = (e: KeyboardEvent) => { if (!e.repeat && (e.target as HTMLElement).closest("input,textarea")) click("toggle"); };
    window.addEventListener("pointerdown", h);
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("pointerdown", h); window.removeEventListener("keydown", k); };
  }, []);
  const setTexture = (id: string, t: Texture | null) => change((d) => setCountryTexture(d, id, t, bucket));
  const [changelog, setChangelog] = useState(false);
  const changelogPresence = usePresence(changelog);
  const [legendPick, setLegendPick] = useState<string | null>(null);
  useEffect(() => { applyTheme(localStorage.getItem("eyw-theme") ?? "dark"); }, []);

  // undo / redo: snapshots of the whole map before each colour or legend change
  const past = useRef<MapDoc[]>([]);
  const future = useRef<MapDoc[]>([]);
  const docRef = useRef(doc);
  docRef.current = doc;
  useEffect(() => {
    const stored = selected ? docRef.current.textures?.[selected] : undefined;
    if (stored) setTex(stored);
  }, [selected, doc.textures]);
  const [, bump] = useState(0);
  const change = useCallback((f: (d: MapDoc) => MapDoc) => {
    const d = docRef.current;
    const n = f(d);
    if (n === d) return;
    past.current = [...past.current.slice(-99), d];
    future.current = [];
    docRef.current = n;
    setDoc(n);
    bump((x) => x + 1);
  }, []);
  const undo = () => {
    const p = past.current.pop();
    if (!p) return;
    future.current.push(docRef.current);
    docRef.current = { ...p, title: docRef.current.title, description: docRef.current.description, notes: docRef.current.notes };
    setDoc(docRef.current);
    bump((x) => x + 1);
  };
  const redo = () => {
    const f = future.current.pop();
    if (!f) return;
    past.current.push(docRef.current);
    docRef.current = { ...f, title: docRef.current.title, description: docRef.current.description, notes: docRef.current.notes };
    setDoc(docRef.current);
    bump((x) => x + 1);
  };
  const openDoc = (m: MapDoc) => { past.current = []; future.current = []; setDoc(m); };
  const resetMap = () => {
    if (!Object.keys(doc.colors).length) { toast(tr("O mapa já está sem cores")); return; }
    if (!window.confirm(tr("Resetar o mapa? Todas as cores serão removidas (você pode desfazer)."))) return;
    change((d) => ({ ...d, colors: {}, history: [], textures: {} }));
    setSelected(null);
  };
  useEffect(() => { loadWorld().then(setWorld).catch(() => setLoadError(true)); setRecent(loadRecent()); }, []);
  // mobile browsers leave the page scrolled after the on-screen keyboard closes, pushing the tools off screen
  useEffect(() => {
    const reset = () => { if (!(document.activeElement as HTMLElement | null)?.closest("input,textarea")) window.scrollTo(0, 0); };
    const vv = window.visualViewport;
    vv?.addEventListener("resize", reset);
    const out = () => setTimeout(reset, 50);
    document.addEventListener("focusout", out);
    return () => { vv?.removeEventListener("resize", reset); document.removeEventListener("focusout", out); };
  }, []);

  const visible = useCallback((c: Country) => conts.size === 0 || conts.has(c.continent), [conts]);
  /** Personalizar mapa filter is visual only: hidden continents are not drawn, but their MapDoc data stays intact. */
  const shownCountries = useMemo(() => (world ? (paintable.size === 0 ? world.countries : world.countries.filter((c) => paintable.has(c.continent))) : []), [world, paintable]);
  const canPaint = (id: string) => {
    const c = world?.countries.find((x) => x.id === id);
    if (!c) return false;
    if (paintable.size && !paintable.has(c.continent)) { toast(tr("Esse continente não está liberado em Personalizar mapa")); return false; }
    return true;
  };
  const sel = world?.countries.find((c) => c.id === selected);

  const onMapSelect = (id: string | null) => {
    if (eyedropper && id) {
      if (!world?.countries.some((c) => c.id === id)) return;
      const color = sampleCountryColor(docRef.current, id, DEFAULT_FILL);
      const sampled = docRef.current.textures?.[id];
      click("country");
      const forPicker = eyeForPicker.current;
      eyeForPicker.current = false;
      if (sampled) setTex({ ...sampled });
      if (forPicker && bucket === "off") {
        setEyedropper(false);
        if (selected && canPaint(selected)) change((d) => copyLook(d, selected, color, sampled));
        setRecent((r) => pushRecent(r, color));
        return;
      }
      setBucketColor(color);
      setBucketTex(sampled ? { ...sampled } : null);
      setRecent((r) => pushRecent(r, color));
      setEyedropper(false);
      setBucket("paint");
      setPanel(null);
      return;
    }
    if (tool === "erase" && id) {
      if (!canPaint(id)) return;
      click("paint");
      change((d) => eraseCountry(d, id));
      return;
    }
    if (bucket !== "off" && id) {
      if (bucket === "paint" && !bucketColor && !bucketTex) { toast(tr("Escolha uma cor ou um padrão primeiro")); return; }
      if (!canPaint(id)) return;
      click("paint");
      change((d) => bucket === "paint" ? bucketPaint(d, id, bucketColor, bucketTex) : paintCountry(d, id, null));
      setSelected(id);
      return;
    }
    if (id && tool === "paint" && !canPaint(id)) return;
    if (id) click("country");
    setSelected(id);
  };

  const updateTex = (t: Texture) => {
    if (bucket !== "off") { setBucketTex(t); return; }
    setTex(t);
    if (bucket === "off" && selected) setTexture(selected, t);
  };
  /** Switching tools only changes what a tap does; it never edits the map. */
  const selectTool = (t: Tool) => {
    click("tap");
    setEyedropper(false);
    setTexMode(false);
    setSelected(null);
    setBucket(t === "bucket" ? "paint" : "off");
    setBucketFull(false);
    setTool(t);
  };
  const changeTextureMode = (active: boolean) => {
    setEyedropper(false);
    setTexMode(active);
    if (bucket !== "off") return;
    if (active && selected) {
      const stored = docRef.current.textures?.[selected];
      // opening the section only shows the options; a texture is applied when the user picks one
      if (stored) setTex(stored);
    }
  };
  const pick = (color: string) => {
    if (texMode && bucket !== "off") { setTex((t) => ({ ...t, color })); setBucketTex((b) => b && { ...b, color }); setRecent((r) => pushRecent(r, color)); return; }
    if (texMode && !(selected && docRef.current.textures?.[selected])) { setTex((t) => ({ ...t, color })); setRecent((r) => pushRecent(r, color)); return; }
    if (texMode) { updateTex({ ...tex, color }); setRecent((r) => pushRecent(r, color)); return; }
    if (bucket !== "off") { setBucketColor(color); setBucket("paint"); setRecent((r) => pushRecent(r, color)); return; }
    if (!selected) return;
    change((d) => paintCountry(d, selected, color));
    setRecent((r) => pushRecent(r, color));
  };

  const results = useMemo(() => {
    if (!world) return [];
    const q = query.trim().toLowerCase();
    return world.countries
      .filter((c) => (conts.size === 0 || conts.has(c.continent)) && (!q || c.name.toLowerCase().includes(q)))
      .filter((c) => {
        if (!legendFilter.size) return true;
        if (legendFilter.has("none") && !doc.colors[c.id] && !doc.textures?.[c.id]) return true;
        const l = legendOf(doc, c.id);
        return !!l && legendFilter.has(l.id);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [world, query, conts, legendFilter, doc]);

  const save = () => {
    try { const at = Date.now(); saveMap(doc); if (rawWorld) saveThumb(doc, rawWorld.countries, at + 1000); toast.success(tr("Mapa salvo")); }
    catch { toast.error(tr("Não foi possível salvar. Verifique o espaço do navegador.")); }
  };

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-background font-sans">
      <header className="z-50 flex items-center gap-2 border-b border-border px-3 py-2">
        <Link to="/" search={{}} aria-label={tr("Tela inicial")} className="shrink-0 text-primary"><Globe2 size={28} /></Link>
        <h1 className="sr-only">{"Make Your World"}</h1>
        <div className="flex min-w-0 flex-1 flex-col">
          <input
            aria-label={tr("Título do mapa")}
            className="min-w-0 rounded-md border border-transparent bg-transparent px-2 py-0.5 font-display text-base font-semibold hover:border-border focus:border-primary focus:outline-none sm:text-lg"
            placeholder={tr("Sem título")}
            value={doc.title}
            onChange={(e) => setDoc({ ...doc, title: e.target.value })}
          />
          <input
            aria-label={tr("Descrição do mapa")}
            className="min-w-0 rounded-md border border-transparent bg-transparent px-2 py-0.5 text-xs text-muted-foreground hover:border-border focus:border-primary focus:outline-none"
            placeholder={tr("Adicione uma descrição")}
            value={doc.description}
            onChange={(e) => setDoc({ ...doc, description: e.target.value })}
          />
        </div>
        <nav className="flex shrink-0 gap-1">
          <button aria-label={tr("Pesquisar países")} className="tool-btn" onClick={() => setPanel(panel === "search" ? null : "search")}><Search size={16} /></button>
          <button aria-label={tr("Legenda")} className="tool-btn" onClick={() => setPanel(panel === "legend" ? null : "legend")}><LegendIcon /></button>
          <Button variant="ghost" size="icon" aria-label={tr("Configurações")} title={tr("Configurações")} className="tool-btn" onClick={() => setPanel(panel === "custom" ? null : "custom")}><Settings size={16} /></Button>
          <div className="relative">
            <button aria-label={tr("Mais opções")} className="tool-btn" onClick={() => setMenu(!menu)}><MoreVertical size={16} /></button>
            {menuPresence.shown && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
                <div className={`panel absolute right-0 top-full z-50 mt-1 w-48 p-1 ${menuPresence.exiting ? "interface-exit" : ""}`}>
                  {[
                    { icon: <Save size={15} />, label: tr("Salvar Mapa"), run: save },
                    { icon: <FolderOpen size={15} />, label: tr("Meus Mapas"), run: () => setPanel("maps") },
                    { icon: <Download size={15} />, label: tr("Baixar Mapa"), run: () => setPreview(true) },
                    { icon: <RotateCcw size={15} />, label: tr("Resetar mapa"), run: resetMap },
                    { icon: <Terminal size={15} />, label: tr("Changelog"), run: () => setChangelog(true) },
                  ].map((o) => (
                    <button key={o.label} className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-accent" onClick={() => { setMenu(false); o.run(); }}>
                      {o.icon} {o.label}
                    </button>
                  ))}
                  <p className="border-t border-border px-2 pt-1.5 pb-1 text-[11px] text-muted-foreground">{tr("Versão {v}", { v: "1.9.5" })}</p>
                </div>
              </>
            )}
          </div>
        </nav>
      </header>

      <main className="relative flex-1">
        {world ? (
          <WorldMap
            countries={shownCountries}
            mapH={world.height}
            colors={doc.colors}
            textures={doc.textures}
            selected={selected}
            visible={visible}
            onSelect={onMapSelect}
            focus={focus}
            labels={showNames}
            dpad={dpad}
          />
        ) : (
          loadError ? <div role="alert" className="flex h-full flex-col items-center justify-center gap-3"><p>{tr("Esta página não carregou")}</p><Button onClick={() => window.location.reload()}>{tr("Tentar novamente")}</Button></div> : <LoadingScreen />
        )}

        {showFps && <FpsMonitor />}
        <div className="absolute left-3 top-3 z-20 flex gap-1.5">
  <button aria-label={tr("Desfazer")} title={tr("Desfazer")} className="tool-btn panel" disabled={!past.current.length} onClick={undo}><Undo2 size={16} /></button>
  <button aria-label={tr("Refazer")} title={tr("Refazer")} className="tool-btn panel" disabled={!future.current.length} onClick={redo}><Redo2 size={16} /></button>
        </div>

        {doc.legend.length > 0 && (
          <div className="panel pointer-events-none absolute bottom-24 left-3 max-w-[60vw] space-y-1 p-2 text-xs">
            {doc.legend.map((l) => (
              <div key={l.id} className="flex items-center gap-2">
                <span className="h-3 w-4 shrink-0 rounded-sm" style={swatch(l.color, l.texture)} />
                <span className="truncate">{l.label || "—"}</span>
              </div>
            ))}
          </div>
        )}

        <div className="panel absolute bottom-3 left-3 z-20 p-1">
          <p className="mb-1 border-b border-border px-2 pb-1.5 pt-1 text-[11px] font-semibold">{tr("Barra de ferramentas")}</p>
          <div className="flex gap-1" role="toolbar" aria-label={tr("Ferramentas")}>
          {([["paint", tr("Pintar")], ["erase", tr("Borracha")], ["bucket", tr("Balde de tinta")], ["write", tr("Escrever")], ["inspect", tr("Inspecionar")]] as const).map(([t, l]) => (
            <Button variant="ghost" key={t} aria-label={l} title={l} aria-pressed={tool === t} onClick={() => selectTool(t)}
              className={`tool-btn !h-10 !min-w-10 !px-0 ${tool === t ? "!bg-primary !text-primary-foreground" : ""}`}><ToolIcon t={t} /></Button>
          ))}
          </div>
        </div>

        {sel && (tool === "write" || tool === "inspect") && (() => {
          const info = countryInfo(doc, sel.id, sel.name);
          return (
            <div className="panel absolute bottom-16 left-1/2 z-30 w-[min(22rem,calc(100%-1.5rem))] -translate-x-1/2 p-3 sm:bottom-auto sm:left-auto sm:right-16 sm:top-3 sm:translate-x-0">
              <div className="mb-2 flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-semibold leading-tight">{sel.name}</p>
                  <p className="text-[11px] text-muted-foreground">{tr(CONTINENTS[sel.continent] ?? sel.continent)}</p>
                </div>
                {tool === "inspect" && info.legend && <span className="max-w-[45%] truncate rounded bg-muted px-2 py-0.5 text-xs font-semibold">{info.legend}</span>}
                <button aria-label={tr("Fechar")} className="tool-btn !h-7 !min-w-7 !px-0" onClick={() => setSelected(null)}><X size={16} /></button>
              </div>
              {tool === "write" ? (
                <textarea aria-label={tr("Descrição de {name}", { name: sel.name })} rows={4} maxLength={500} autoFocus placeholder={tr("Escreva uma descrição sobre este país…")}
                  className="w-full resize-none rounded-md border border-border bg-background p-2 text-sm focus:border-primary focus:outline-none"
                  value={doc.notes?.[sel.id] ?? ""} onChange={(e) => setDoc(setCountryNote(doc, sel.id, e.target.value))} />
              ) : (
                <div className="space-y-2">
                  <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1 text-xs">
                    <dt className="text-muted-foreground">{tr("Cor")}</dt>
                    <dd className="flex items-center gap-1.5 font-mono font-semibold">
                      {info.color ? <><span className="h-3.5 w-3.5 rounded-sm border border-border" style={{ background: info.color }} />{info.color}</> : <span className="font-sans font-normal text-muted-foreground">{tr("Sem cor")}</span>}
                    </dd>
                    {info.pattern && <><dt className="text-muted-foreground">{tr("Padrão de território")}</dt><dd className="font-semibold">{tr(info.pattern)}</dd></>}
                    {info.legend && <><dt className="text-muted-foreground">{tr("Legenda")}</dt><dd className="font-semibold">{info.legend}</dd></>}
                  </dl>
                  {info.note && <p className="whitespace-pre-wrap border-t border-border pt-2 text-sm">{info.note}</p>}
                </div>
              )}
            </div>
          );
        })()}

        {!eyedropper && bucket === "paint" && !bucketFull && (
          <div className="panel absolute bottom-16 left-1/2 z-30 w-[min(22rem,calc(100%-1.5rem))] -translate-x-1/2 p-2 sm:bottom-auto sm:left-auto sm:right-16 sm:top-3 sm:translate-x-0" role="group" aria-label={tr("Balde de tinta")}>
            <div className="flex items-center gap-2">
              <button aria-label={tr("Abrir cores e padrões do balde")} title={tr("Cores e padrões")} onClick={() => setBucketFull(true)}
                className={`h-11 w-11 shrink-0 rounded-md border-2 ${bucketColor || bucketTex ? "border-border" : "border-dashed border-muted-foreground"}`}
                style={bucketColor || bucketTex ? swatch(bucketColor ?? DEFAULT_FILL, bucketTex ?? undefined) : undefined} />
              <p className="min-w-0 flex-1 text-xs leading-tight">{tr("Clique em um território para pintá-lo rapidamente")}</p>
              <button aria-label={tr("Conta-gotas")} title={tr("Conta-gotas: copia cor e padrão")} className="tool-btn !h-8 !min-w-8 !px-0" onClick={() => { eyeForPicker.current = false; setEyedropper(true); toast(tr("Toque num país para copiar a cor e o padrão dele")); }}><Pipette size={16} /></button>
              <button aria-label={tr("Fechar balde")} className="tool-btn !h-8 !min-w-8 !px-0" onClick={() => selectTool("paint")}><X size={16} /></button>
            </div>
            {(recent.length > 0 || doc.legend.length > 0) && (
              <div className="mt-2 flex flex-wrap gap-1">
                {doc.legend.map((l) => (
                  <ColorSwatch key={l.id} color={l.color} texture={l.texture} label={`${tr("Legenda")} ${l.label || l.color}`} onPick={() => { setBucketColor(l.color); setBucketTex(l.texture ? { ...l.texture } : null); }} />
                ))}
                {recent.slice(0, 10).map((c) => (
                  <ColorSwatch key={c} color={c} onPick={() => { setBucketColor(c); setRecent((r) => pushRecent(r, c)); }} />
                ))}
              </div>
            )}
            <button className="tool-btn mt-2 w-full !h-8 text-xs" onClick={() => setBucketFull(true)}><Grid3x3 size={14} /> {tr("Cores, padrões e personalizado")}</button>
          </div>
        )}

        {!eyedropper && (tool === "paint" || tool === "bucket") && (sel || bucket !== "off") && (bucket !== "paint" || bucketFull) && (
          <div className="absolute bottom-2 left-1/2 z-30 max-h-[50%] -translate-x-1/2 overflow-auto rounded-xl sm:max-h-[calc(100%-1.5rem)] sm:bottom-auto sm:left-auto sm:right-16 sm:top-3 sm:translate-x-0">
            <ColorPicker
              title={texMode ? (bucket !== "off" ? tr("Padrões do balde") : tr("Padrões")) : bucket !== "off" ? tr("Balde de tinta") : sel ? sel.name : ""}
              subtitle={!texMode && bucket === "off" && sel ? tr(CONTINENTS[sel.continent] ?? sel.continent) : undefined}
              value={texMode ? (bucket !== "off" ? (bucketTex ?? tex).color : tex.color) : bucket !== "off" ? bucketColor ?? "" : sel ? doc.colors[sel.id] ?? DEFAULT_FILL : DEFAULT_FILL}
              recent={recent}
              legendColors={doc.legend}
              onPickLegend={(l) => {
                if (bucket !== "off") { setBucketColor(l.color); setBucketTex(l.texture ? { ...l.texture } : null); setBucket("paint"); }
                else if (selected && canPaint(selected)) change((d) => copyLook(d, selected, l.color, l.texture));
                setRecent((r) => pushRecent(r, l.color));
              }}
              onPick={pick}
              onRestore={bucket === "off" && sel && doc.colors[sel.id] ? () => change((d) => paintCountry(d, sel.id, null)) : undefined}
              onClose={() => { if (bucket === "paint") { setBucketFull(false); setTexMode(false); return; } setSelected(null); setBucket("off"); setTool("paint"); setTexMode(false); }}
              bucket={bucket}
              texture={bucket !== "off" ? bucketTex ?? tex : tex}
              textureMode={texMode}
              onTextureMode={changeTextureMode}
              onTexture={updateTex}
              onRemoveTexture={bucket !== "off" ? (bucketTex ? () => setBucketTex(null) : undefined) : sel && doc.textures?.[sel.id] ? () => setTexture(sel.id, null) : undefined}
              textureActive={bucket !== "off" ? !!bucketTex : !!(sel && doc.textures?.[sel.id])}
              onEyedropper={() => { eyeForPicker.current = true; setEyedropper(true); toast(tr("Toque num país para copiar a cor e o padrão dele")); }}
            />
          </div>
        )}

        {panelPresence.shown && (
          <aside key={panelPresence.shown} className={`panel ${panelPresence.exiting ? "interface-exit" : ""} absolute left-2 right-2 top-2 z-40 max-h-[calc(100%-1rem)] overflow-auto p-3 sm:left-3 sm:right-auto ${panelPresence.shown === "custom" ? "sm:w-[420px]" : "sm:w-80"}`}>
            <div className="mb-3 flex items-center">
              <h2 className="flex-1 font-display text-base font-semibold">
                {{ search: tr("Pesquisar países"), legend: tr("Legenda"), maps: tr("Meus mapas"), info: tr("Descrição"), unpainted: tr("Países não pintados"), custom: tr("Configurações") }[panelPresence.shown]}
              </h2>
              <button aria-label={tr("Fechar painel")} className="tool-btn !h-8 !min-w-8 !px-0" onClick={() => setPanel(null)}><X size={18} /></button>
            </div>

            {panelPresence.shown === "custom" && (
              <div className="space-y-3">
                <div role="tablist" aria-label={tr("Configurações")} className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1 text-xs font-semibold">
                  {([["geral", tr("Personalização"), Palette], ["mapa", tr("Mapa"), MapIcon], ["access", tr("Acessibilidade"), PersonStanding]] as const).map(([k, l, Icon]) => (
                    <button key={k} role="tab" aria-selected={customTab === k} onClick={() => setCustomTab(k)} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 ${customTab === k ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-accent"}`}><Icon size={16} />{l}</button>
                  ))}
                </div>
                {customTab === "mapa" && (
                <div key="mapa" role="tabpanel" className="tab-enter space-y-4">
                <div className="rounded-md border border-border p-3">
                  <p className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"><Globe2 size={13} /> {tr("Continentes")}</p>
                  {world && <div className="mb-2"><ContinentMiniMap countries={world.countries} height={world.height} selected={paintable} onToggle={changePaintable} /></div>}
                  <div className="flex flex-wrap gap-1" role="group" aria-label={tr("Continentes")}>
                    <Button variant="ghost" aria-pressed={paintable.size === 0} onClick={() => changePaintable(null)} className={`h-auto touch-manipulation rounded-full px-2.5 py-1 text-[11px] font-semibold ${paintable.size === 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{tr("Todos")}</Button>
                    {Object.entries(CONTINENTS).map(([k, v]) => (
                      <Button variant="ghost" key={k} aria-pressed={paintable.has(k)} onClick={() => changePaintable(k)} className={`h-auto touch-manipulation rounded-full px-2.5 py-1 text-[11px] font-semibold ${paintable.has(k) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{tr(v)}</Button>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">{tr("Mostra só os continentes escolhidos. Pinturas e descrições dos outros ficam guardadas.")}</p>
                </div>
                <label htmlFor="show-names" className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md border border-border bg-secondary px-3 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-accent">
                  {tr("Mostrar nomes dos territórios")}
                  <Checkbox id="show-names" aria-label={tr("Mostrar nomes dos territórios")} checked={showNames} onCheckedChange={(checked) => setShowNames(checked === true)} className="h-5 w-5 rounded border-2 border-muted-foreground bg-background data-[state=checked]:border-primary" />
                </label>
                </div>
                )}
                {customTab === "access" && <div role="tabpanel"><AccessibilitySettings showFps={showFps} onShowFps={setShowFps} dpad={dpad} onDpad={changeDpad} /></div>}
                {customTab === "geral" && (
                  <div key="geral" role="tabpanel">
                    <GeneralCustomization recent={recent} onRecent={(color) => setRecent((current) => pushRecent(current, color))} />
                  </div>
                )}
              </div>
            )}

            {panelPresence.shown === "search" && (
              <div>
                <div className="relative">
                  <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input autoFocus className="field !pl-8" placeholder={tr("Nome do país…")} value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
                <div className="my-2 flex flex-wrap gap-1">
                  <button onClick={() => setConts(new Set())} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${conts.size === 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{tr("Todos")}</button>
                  {Object.entries(CONTINENTS).map(([k, v]) => (
                    <button
                      key={k}
                      onClick={() => setConts((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; })}
                      onDoubleClick={() => setConts(new Set([k]))}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${conts.has(k) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                    >
                      {tr(v)}
                    </button>
                  ))}
                </div>
                <p className="mb-1 text-[11px] text-muted-foreground">{tr("Toque para combinar continentes; toque duplo para ver só um. {n} países.", { n: results.length })}</p>
                <ul className="max-h-72 overflow-auto">
                  {results.map((c) => (
                    <li key={c.id}>
                      <button
                        className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent ${selected === c.id ? "bg-accent" : ""}`}
                        onClick={() => { setSelected(c.id); setFocus({ id: c.id, n: Date.now() }); if (window.innerWidth < 640) setPanel(null); }}
                      >
                        <span className="h-3 w-3 shrink-0 rounded-sm border border-border" style={{ background: doc.colors[c.id] ?? DEFAULT_FILL }} />
                        <span className={`flex-1 leading-tight ${c.name.length > 32 ? "text-[11px]" : c.name.length > 20 ? "text-xs" : ""}`}>{c.name}</span>
                        <span className="text-[10px] text-muted-foreground">{tr(CONTINENTS[c.continent] ?? c.continent)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {panelPresence.shown === "legend" && (
              <div className="space-y-2">
                {world && <LegendSearch doc={doc} countries={world.countries} onLocate={(id) => { setSelected(id); setFocus({ id, n: Date.now() }); setPanel(null); }} />}
                <p className="text-xs text-muted-foreground">{tr("Explique o que cada cor significa: faixas de valores, categorias ou informações.")}</p>
                {doc.legend.map((l) => (
                  <div key={l.id} className="flex items-center gap-1.5">
                    <button
                      aria-label={tr("Escolher cor")} className="h-9 w-9 shrink-0 rounded border border-border"
                      style={swatch(l.color, l.texture)} onClick={() => setLegendPick(legendPick === l.id ? null : l.id)}
                    />
                    <input
                      className="field" placeholder={tr("Coloque sua legenda aqui")} value={l.label}
                      onChange={(e) => setDoc((d) => ({ ...d, legend: d.legend.map((x) => (x.id === l.id ? { ...x, label: e.target.value } : x)) }))}
                    />
                    <button aria-label={tr("Remover item")} className="tool-btn shrink-0" onClick={() => change((d) => ({ ...d, legend: d.legend.filter((x) => x.id !== l.id) }))}><Trash2 size={14} /></button>
                  </div>
                ))}
                {legendPick && (() => {
                  const l = doc.legend.find((x) => x.id === legendPick);
                  if (!l) return null;
                  return (
                    <ColorPicker
                      embedded title={legendTexMode ? tr("Padrão da legenda") : tr("Cor da legenda")} value={legendTexMode ? (l.texture?.color ?? l.color) : l.color} recent={recent} legendColors={doc.legend}
                      texture={l.texture ?? { ...DEFAULT_TEXTURE, opacity: 1, density: 0 }}
                      textureMode={legendTexMode}
                      onTextureMode={setLegendTexMode}
                      textureActive={!!l.texture}
                      onTexture={(t) => change((d) => ({ ...d, legend: d.legend.map((x) => (x.id === l.id ? { ...x, texture: t } : x)) }))}
                      onRemoveTexture={l.texture ? () => change((d) => ({ ...d, legend: d.legend.map((x) => (x.id === l.id ? { ...x, texture: undefined } : x)) })) : undefined}
                      onPickLegend={(x) => change((d) => ({ ...d, legend: d.legend.map((y) => (y.id === l.id ? { ...y, color: x.color, texture: x.texture ? { ...x.texture } : undefined } : y)) }))}
                      onPick={(c) => { change((d) => ({ ...d, legend: d.legend.map((x) => (x.id !== l.id ? x : legendTexMode ? (x.texture ? { ...x, texture: { ...x.texture, color: c } } : x) : { ...x, color: c })) })); setRecent((r) => pushRecent(r, c)); }}
                      onClose={() => { setLegendPick(null); setLegendTexMode(false); }}
                    />
                  );
                })()}
                <button
                  className="tool-btn w-full"
                  onClick={() => change((d) => ({ ...d, legend: [...d.legend, { id: crypto.randomUUID(), color: recent[0] ?? "#e07a5f", label: "" }] }))}
                >
                  <Plus size={14} /> {tr("Adicionar cor")}
                </button>
                <label className="flex items-center gap-2 pt-1 text-sm">
                  <input type="checkbox" className="accent-primary" checked={doc.legendInExport} onChange={(e) => setDoc({ ...doc, legendInExport: e.target.checked })} />
                  {tr("Mostrar legenda na exportação")}
                </label>
                {world && <LegendStats doc={doc} countries={shownCountries} />}
                {world && (
                  <LegendData
                    doc={doc}
                    countries={world.countries}
                    onApply={(matches) => change((d) => matches.reduce((acc, m) => { const p = bucketPaint(acc, m.id, m.color, m.texture ?? null); return setCountryNote(p, m.id, m.note ?? ""); }, d))}
                  />
                )}
              </div>
            )}

            {panelPresence.shown === "maps" && <MapsList current={doc} countries={rawWorld?.countries} onOpen={(m) => { openDoc(m); setSelected(null); setPanel(null); }} />}
          </aside>
        )}
      </main>
      {changelogPresence.shown && <div className={changelogPresence.exiting ? "interface-exit" : ""}><Changelog onClose={() => setChangelog(false)} /></div>}

      {preview && world && <Preview doc={doc} countries={world.countries} onClose={() => setPreview(false)} />}
    </div>
  );
}

function LegendData({ doc, countries, onApply }: { doc: MapDoc; countries: Country[]; onApply: (m: ImportResult["matches"]) => void }) {
  useLang();
  const [mode, setMode] = useState<null | "export" | "import">(null);
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const exported = exportBase(doc, countries);
  const runImport = () => {
    const r = parseImport(text, doc.legend, countries);
    setErrors(r.errors);
    if (r.matches.length) {
      onApply(r.matches);
      toast.success(tr("{n} território(s) importado(s)", { n: r.matches.length }));
    }
    if (!r.matches.length && !r.errors.length) setErrors([tr("Nenhum dado encontrado. Cole uma linha por país.")]);
    if (!r.errors.length) setText("");
  };
  return (
    <div className="space-y-2 border-t border-border pt-2">
      <div className="flex gap-1.5">
        <button className={`tool-btn flex-1 ${mode === "export" ? "bg-accent" : ""}`} onClick={() => setMode(mode === "export" ? null : "export")}><Upload size={14} /> {tr("Copiar base")}</button>
        <button className={`tool-btn flex-1 ${mode === "import" ? "bg-accent" : ""}`} onClick={() => { setMode(mode === "import" ? null : "import"); setErrors([]); }}><Download size={14} /> {tr("Importar dados")}</button>
      </div>
      {mode === "export" && (
        doc.legend.length === 0 ? (
          <p className="text-xs text-muted-foreground">{tr("Coloque sua legenda aqui primeiro, com “Adicionar cor”.")}</p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">{tr("Cada código é o número da legenda seguido do primeiro dígito da cor. Use-os ao lado dos países para importar.")}</p>
            <textarea readOnly className="field !h-40 py-2 font-mono text-xs" value={exported} />
            <Button className="w-full" onClick={async () => { try { await copyText(exported); toast.success(tr("Códigos copiados")); } catch { toast.error(tr("Não foi possível copiar. Selecione o texto e copie manualmente.")); } }}><Copy size={14} /> {tr("Copiar texto completo")}</Button>
          </>
        )
      )}
      {mode === "import" && (
        <>
          <p className="text-xs text-muted-foreground">{tr("Uma linha por território: código, traço, nome e, se quiser, dois-pontos e uma descrição. Aceita nomes em português, inglês ou espanhol.")}</p>
          <textarea className="field !h-28 py-2 text-xs" placeholder={tr("Cole seus dados para importar")} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="primary-btn w-full" disabled={!text.trim()} onClick={runImport}>{tr("Aplicar dados")}</button>
          {errors.length > 0 && (
            <ul className="max-h-32 space-y-0.5 overflow-auto rounded-md bg-destructive/10 p-2 text-[11px] text-destructive">
              {errors.map((e) => <li key={e}>{e}</li>)}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function LegendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="5" height="4" rx="1" fill="currentColor" />
      <rect x="3" y="10" width="5" height="4" rx="1" />
      <rect x="3" y="16" width="5" height="4" rx="1" fill="currentColor" />
      <path d="M11 6h10M11 12h10M11 18h10" />
    </svg>
  );
}
