import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type KeyboardEvent as RKeyboardEvent } from "react";
import { tr, useLang } from "@/lib/translation";
import { countryInfo, legendOf, type MapDoc } from "@/lib/map-state";
import { X, Play, Pause, RotateCcw, Image, Video, Download, BarChart3, ArrowUp, ArrowDown } from "lucide-react";
import { ChartControls } from "@/components/ChartControls";
import { EditorSelect } from "@/components/EditorSelect";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { legendStats, statsCsv, drawStatsChart, CHART_TYPES, loadChartType, saveChartType, type ChartType, type ChartStyle } from "@/lib/stats";
import { DEFAULT_FILL, CONTINENTS, type Country } from "@/lib/world";
import { drawMap, canvasHeight, mapHeight, downloadBlob, countryBounds } from "@/lib/render-canvas";
import { TOUR_ORDERS, tourOrder, fitCamera, tourState, tourDuration, advanceTourTime, type TourOrder } from "@/lib/tour";
import { DEFAULT_VIDEO_CHART, CHART_WHEN, MIN_CHART_W, chartBox, chartRows, chartVisible, clampChart, previewTime, type VideoChart } from "@/lib/video-chart";
import { loadExportMode, saveExportMode, type ExportMode } from "@/lib/studio";
import { Studio } from "@/components/studio/Studio";
import { DARK_CHART, LIGHT_CHART } from "@/lib/stats";

const W = 1600;
type Playback = "idle" | "playing" | "paused" | "ended";

export function Preview({ doc, countries, onClose }: { doc: MapDoc; countries: Country[]; onClose: () => void }) {
  const lang = useLang();
  const ref = useRef<HTMLCanvasElement>(null);
  const [withLegend, setWithLegend] = useState(doc.legendInExport);
  const [titleBox, setTitleBox] = useState(true);
  const [open, setOpen] = useState<"video" | "stats" | "image">("video");
  // Both modes stay mounted once opened, so switching never loses their settings.
  const [mode, setModeState] = useState<ExportMode>(() => loadExportMode());
  const [studioOpened, setStudioOpened] = useState(mode === "studio");
  const setMode = (m: ExportMode) => { if (recording) return; if (m === "studio") { setStudioOpened(true); if (playback === "playing") setPlayback("paused"); } setModeState(m); saveExportMode(m); };
  const [transparentChart, setTransparentChart] = useState(false);
  const [chartStyle, setChartStyle] = useState<ChartStyle>({});
  const [videoStyle, setVideoStyle] = useState<ChartStyle>({});
  const [chart, setChart] = useState<ChartType>("line");
  const [order, setOrder] = useState<TourOrder>("continent");
  const [custom, setCustom] = useState<string[]>([]);
  const [hold, setHold] = useState(2);
  const [transition, setTransition] = useState(1.5);
  const [speed, setSpeed] = useState(1);
  const [vc, setVc] = useState<VideoChart>(DEFAULT_VIDEO_CHART);
  const showChart = vc.enabled;
  const setChartCfg = (v: Partial<VideoChart>) => setVc((c) => ({ ...c, ...v }));
  const chartCache = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  /** Chart height / width, learnt from the last drawn chart so the drag frame matches it exactly. */
  const [aspect, setAspect] = useState(0.6);
  const frame = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ mode: "move" | "resize"; sx: number; sy: number; start: { x: number; y: number; w: number }; rw: number; rh: number } | null>(null);
  const [playback, setPlayback] = useState<Playback>("idle");
  const [time, setTime] = useState(0);
  const [recording, setRecording] = useState(false);
  const clock = useRef(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const mounted = useRef(true);
  const H = canvasHeight(W, doc.title, doc.description);
  const MH = mapHeight(W);
  const ids = useMemo(() => tourOrder(doc, countries, order, custom, Object.keys(CONTINENTS)), [doc, countries, order, custom]);
  const byId = useMemo(() => new Map(countries.map((c) => [c.id, c])), [countries]);
  const stops = useMemo(() => ids.map((id) => { const c = byId.get(id); return c ? fitCamera(countryBounds(W, c), W, MH) : { x: W / 2, y: MH / 2, z: 1 }; }), [ids, byId, MH]);
  const duration = tourDuration(ids.length, hold, transition);
  const name = doc.title || "make-your-world";
  const rows = () => legendStats(doc, countries.map((c) => c.id), DEFAULT_FILL);
  const options = {
    width: W, colors: doc.colors, title: doc.title, description: doc.description,
    legend: withLegend ? doc.legend : undefined, titleBox, textures: doc.textures,
    info: countries.filter((c) => doc.notes?.[c.id]?.trim()).map((c) => countryInfo(doc, c.id, c.name)),
  };
  // The main preview and the PNG download share this exact chart canvas.
  const statsCanvas = useMemo(() => open === "stats" && mode === "standard" ? drawStatsChart(rows(), doc.title || tr("Estatísticas"), chart, { ...LIGHT_CHART, ...(transparentChart ? { bg: "transparent" } : {}) }, chartStyle) : null, [open, mode, chart, transparentChart, chartStyle, lang, doc, countries]); // eslint-disable-line react-hooks/exhaustive-deps

  const draw = (t: number) => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    if (open === "stats") {
      if (statsCanvas) { ctx.clearRect(0, 0, statsCanvas.width, statsCanvas.height); ctx.drawImage(statsCanvas, 0, 0); }
      return;
    }
    if (open !== "video") { drawMap(ctx, countries, options); return; }
    const state = tourState(t, stops, { x: W / 2, y: MH / 2, z: 1 }, hold, transition, W);
    const id = ids[state.index];
    const c = id ? byId.get(id) : undefined;
    const item = id ? legendOf(doc, id) : undefined;
    drawMap(ctx, countries, { ...options, camera: state.cam, legend: withLegend && item ? [item] : undefined, info: c ? [countryInfo(doc, c.id, c.name)] : undefined });
    if (chartVisible(vc, t, duration, state.done)) {
      // Rows follow the territories already presented, so the chart fills in as the tour advances.
      const key = JSON.stringify(videoStyle) + `${vc.data === "shown" ? ids.slice(0, state.shown).join(",") : "all"}|${vc.type}|${vc.data}|${vc.hideNone}|${vc.hideOther}|${vc.hideEmpty}|${vc.showTitle}|${vc.title}|${vc.theme}|${lang}`;
      if (chartCache.current?.key !== key) {
        const rows = chartRows(doc, countries.map((c) => c.id), ids.slice(0, state.shown), vc, DEFAULT_FILL);
        // No card behind the chart: only the chart itself goes over the map.
        const theme = { ...(vc.theme === "dark" ? DARK_CHART : LIGHT_CHART), bg: "transparent" };
        chartCache.current = { key, canvas: drawStatsChart(rows, vc.showTitle ? vc.title || doc.title || tr("Estatísticas") : "", vc.type, theme, videoStyle) };
      }
      const img = chartCache.current.canvas, a = img.height / img.width;
      if (Math.abs(a - aspect) > 0.001) setAspect(a);
      const r = chartBox(vc, a, W, H);
      ctx.save(); ctx.globalAlpha = vc.opacity; ctx.drawImage(img, r.x, r.y, r.w, r.h); ctx.restore();
    }
  };

  useEffect(() => { setChart(loadChartType()); }, []);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; if (recorder.current?.state !== "inactive") recorder.current?.stop(); stream.current?.getTracks().forEach((t) => t.stop()); };
  }, []);
  useEffect(() => {
    let active = true;
    draw(clock.current);
    document.fonts?.ready.then(() => { if (active) draw(clock.current); });
    return () => { active = false; };
  }, [open, withLegend, titleBox, vc, videoStyle, lang, ids, hold, transition, statsCanvas]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (playback !== "playing") return;
    let frame = 0, previous = performance.now(), updated = previous;
    const tick = (now: number) => {
      clock.current = advanceTourTime(clock.current, (now - previous) / 1000, speed, true, duration);
      previous = now;
      draw(clock.current);
      if (now - updated > 100 || clock.current >= duration) { setTime(clock.current); updated = now; }
      if (clock.current >= duration) {
        setPlayback("ended");
        if (recorder.current?.state === "recording") recorder.current.stop();
      } else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playback, speed, duration, vc, withLegend, titleBox, lang, ids]); // eslint-disable-line react-hooks/exhaustive-deps

  const restart = () => { clock.current = 0; setTime(0); setPlayback("idle"); draw(0); };
  const togglePlayback = () => {
    if (playback === "playing") { setPlayback("paused"); if (recorder.current?.state === "recording") recorder.current.pause(); }
    else {
      if (playback === "ended") { clock.current = 0; setTime(0); }
      if (recorder.current?.state === "paused") recorder.current.resume();
      setPlayback("playing");
    }
  };
  const video = () => {
    const canvas = ref.current;
    if (!canvas || typeof MediaRecorder === "undefined" || !canvas.captureStream) { toast.error(tr("Gravação indisponível neste navegador.")); return; }
    try {
      restart();
      const media = canvas.captureStream(30);
      stream.current = media;
      const type = ["video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(media, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 6_000_000 });
      recorder.current = rec;
      const chunks: Blob[] = [];
      let failed = false;
      // The encoder starts asynchronously; do not finish a short tour before it is ready.
      rec.onstart = () => { if (mounted.current) setPlayback("playing"); };
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onerror = () => { failed = true; toast.error(tr("Não foi possível gravar o vídeo.")); rec.stop(); };
      rec.onstop = () => {
        media.getTracks().forEach((t) => t.stop());
        if (!mounted.current) return;
        setRecording(false);
        if (!failed && chunks.length) downloadBlob(new Blob(chunks, { type: rec.mimeType }), `${name}-video.${rec.mimeType.includes("mp4") ? "mp4" : "webm"}`);
        else if (!failed) toast.error(tr("Não foi possível gravar o vídeo."));
      };
      rec.start(); setRecording(true);
    } catch { stream.current?.getTracks().forEach((t) => t.stop()); setRecording(false); toast.error(tr("Não foi possível gravar o vídeo.")); }
  };
  const changeOrder = (id: string, offset: number) => {
    const next = [...ids], i = next.indexOf(id), j = i + offset;
    const a = next[i], b = next[j];
    if (!a || !b) return;
    next[i] = b; next[j] = a; setCustom(next); restart();
  };
  const section = (key: "video" | "stats" | "image") => { if (recording) return; restart(); setOpen(key); };
  const locked = recording || playback === "playing";
  const box = clampChart(vc, aspect, W, H);
  const grab = (e: RPointerEvent, mode: "move" | "resize") => {
    const r = frame.current?.getBoundingClientRect(); if (!r) return;
    e.stopPropagation(); e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    gesture.current = { mode, sx: e.clientX, sy: e.clientY, start: box, rw: r.width, rh: r.height };
  };
  const drag = (e: RPointerEvent) => {
    const g = gesture.current; if (!g) return;
    const dx = (e.clientX - g.sx) / g.rw, dy = (e.clientY - g.sy) / g.rh;
    const next = g.mode === "move" ? { ...g.start, x: g.start.x + dx, y: g.start.y + dy } : { ...g.start, w: g.start.w + dx };
    setChartCfg(clampChart(next, aspect, W, H));
  };
  const drop = () => { gesture.current = null; };
  const nudge = (e: RKeyboardEvent) => {
    const d = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key];
    if (!d) return;
    e.preventDefault(); setChartCfg(clampChart({ ...box, x: box.x + (d[0] ?? 0), y: box.y + (d[1] ?? 0) }, aspect, W, H));
  };
  const downloadPng = () => ref.current?.toBlob((b) => { if (b) downloadBlob(b, `${name}.png`); }, "image/png");
  const TABS = [["video", <Video key="v" size={15} />, "Vídeo"], ["stats", <BarChart3 key="s" size={15} />, "Estatísticas"], ["image", <Image key="i" size={15} />, "Imagem"]] as const;
  const status = tourState(time, stops, { x: W / 2, y: MH / 2, z: 1 }, hold, transition, W);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      <div className="flex items-center gap-2 border-b border-border p-3">
        <h2 className="mr-auto font-display text-lg font-semibold">{tr("Baixar mapa")}</h2>
        <div role="radiogroup" aria-label={tr("Modo")} className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-sm font-semibold">
          {(["standard", "studio"] as const).map((m) => <button key={m} role="radio" aria-checked={mode === m} disabled={recording} onClick={() => setMode(m)}
            className={`rounded-md px-3 py-1.5 transition-colors ${mode === m ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{tr(m === "standard" ? "Padrão" : "Estúdio")}</button>)}
        </div>
        <Button variant="ghost" size="icon" aria-label={tr("Fechar visualização")} onClick={onClose}><X size={18} /></Button>
      </div>
      {studioOpened && <div className={`min-h-0 flex-1 ${mode === "studio" ? "" : "hidden"}`}><Studio embedded={{ doc, onBack: () => setMode("standard") }} /></div>}
      <div className={`min-h-0 flex-1 flex-col gap-3 overflow-auto p-3 lg:flex-row ${mode === "standard" ? "flex" : "hidden"}`}>
        <div className="flex shrink-0 items-center justify-center lg:sticky lg:top-0 lg:min-h-0 lg:flex-1 lg:self-start">
          <div ref={frame} className="relative w-fit max-w-full" onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}>
            <canvas ref={ref} data-testid="export-preview" width={statsCanvas?.width ?? W} height={statsCanvas?.height ?? H} aria-label={open === "stats" ? tr("Prévia do gráfico") : tr("Prévia")} className="block h-auto max-h-[65dvh] max-w-full rounded-lg shadow-panel" />
            {open === "video" && vc.enabled && !locked && (
              <div data-testid="chart-frame" role="button" tabIndex={0} aria-label={tr("Mover gráfico")} onPointerDown={(e) => grab(e, "move")} onKeyDown={nudge}
                style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${((box.w * W * aspect) / H) * 100}%`, touchAction: "none" }}
                className="absolute cursor-move rounded-sm outline-2 outline-dashed outline-primary/70 transition-[outline-color] hover:outline-primary focus-visible:outline-solid focus-visible:outline-primary">
                <span data-testid="chart-resize" aria-hidden="true" onPointerDown={(e) => grab(e, "resize")} style={{ touchAction: "none" }} className="absolute -bottom-3 -right-3 h-6 w-6 cursor-nwse-resize rounded-full border-2 border-background bg-primary shadow" />
              </div>
            )}
          </div>
        </div>
        <div className="flex min-w-0 shrink-0 flex-col gap-3 lg:w-80">
          <div role="tablist" aria-label={tr("Baixar mapa")} className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
            {TABS.map(([id, icon, label]) => <button key={id} role="tab" aria-selected={open === id} disabled={recording} onClick={() => section(id)}
              className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-2 text-sm font-semibold transition-colors ${open === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{icon}{tr(label)}</button>)}
          </div>
          {open === "video" && <section role="tabpanel" aria-label={tr("Vídeo")} className="panel space-y-3 p-3">
              {!ids.length && <p className="text-sm text-muted-foreground">{tr("Pinte ao menos um território para criar o vídeo.")}</p>}
              <label className="block text-xs">{tr("Ordem dos territórios")}<EditorSelect label={tr("Selecionar opção")} value={String(order)} disabled={locked} onChange={(v) => { setOrder(v as TourOrder); restart(); }} options={TOUR_ORDERS.map((o) => ({ value: String(o.id), label: String(tr(o.name)) }))} /></label>
              {order === "custom" && <ol className="max-h-40 space-y-1 overflow-auto">{ids.map((id, i) => <li key={id} className="flex items-center gap-1 text-xs"><span className="min-w-0 flex-1 truncate">{byId.get(id)?.name}</span><Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`${tr("Subir")} ${byId.get(id)?.name}`} disabled={locked || i === 0} onClick={() => changeOrder(id, -1)}><ArrowUp size={14} /></Button><Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`${tr("Descer")} ${byId.get(id)?.name}`} disabled={locked || i === ids.length - 1} onClick={() => changeOrder(id, 1)}><ArrowDown size={14} /></Button></li>)}</ol>}
              {([ ["Tempo em cada território", hold, setHold, 0.5, 10], ["Duração da transição", transition, setTransition, 0.5, 5] ] as const).map(([label, value, setter, min, max]) => <label key={label} className="block text-xs">{tr(label)}: <b>{value} s</b><input aria-label={tr(label)} className="mt-1 w-full accent-primary" type="range" min={min} max={max} step={0.5} disabled={locked} value={value} onChange={(e) => { setter(+e.target.value); restart(); }} /></label>)}
              <label className="block text-xs">{tr("Velocidade")}<EditorSelect label={tr("Velocidade")} value={String(speed)} onChange={(v) => setSpeed(+v)} options={[0.5, 1, 1.5, 2, 4].map((n) => ({ value: String(n), label: `${n}×` }))} /></label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={withLegend} disabled={recording} onChange={(e) => setWithLegend(e.target.checked)} />{tr("Mostrar legenda")}</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={titleBox} disabled={recording} onChange={(e) => setTitleBox(e.target.checked)} />{tr("Caixa escura no título")}</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showChart} disabled={recording} onChange={(e) => setChartCfg({ enabled: e.target.checked })} />{tr("Mostrar gráfico")}</label>
              {showChart && <fieldset disabled={recording} className="space-y-2 rounded-md border border-border p-2" aria-label={tr("Gráfico do vídeo")}>
                <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1 text-[10px] font-semibold" role="group" aria-label={tr("Tipo de gráfico")}>
                  {CHART_TYPES.map((c) => <button key={c.id} type="button" aria-pressed={vc.type === c.id} onClick={() => setChartCfg({ type: c.id })} className={`rounded px-1 py-1.5 transition-colors ${vc.type === c.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{tr(c.name)}</button>)}
                </div>
                <label className="block text-xs">{tr("Dados apresentados")}<EditorSelect label={tr("Selecionar opção")} value={String(vc.data)} onChange={(v) => setChartCfg({ data: v as VideoChart["data"] })} options={[{ value: "shown", label: tr("Territórios já apresentados (atualiza durante o vídeo)") }, { value: "all", label: tr("Mapa inteiro desde o início") }]} /></label>
                <div className="grid gap-1 text-xs">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={vc.hideNone} onChange={(e) => setChartCfg({ hideNone: e.target.checked })} />{tr("Ocultar não coloridos")}</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={vc.hideOther} onChange={(e) => setChartCfg({ hideOther: e.target.checked })} />{tr("Ocultar outras cores e padrões")}</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={vc.hideEmpty} onChange={(e) => setChartCfg({ hideEmpty: e.target.checked })} />{tr("Ocultar categorias vazias")}</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={vc.showTitle} onChange={(e) => setChartCfg({ showTitle: e.target.checked })} />{tr("Mostrar título do gráfico")}</label>
                </div>
                {vc.showTitle && <input aria-label={tr("Título do gráfico")} className="field" placeholder={doc.title || tr("Estatísticas")} value={vc.title} onChange={(e) => setChartCfg({ title: e.target.value })} />}
                <p className="text-[11px] text-muted-foreground">{tr("Arraste o gráfico na prévia para movê-lo e puxe o canto para mudar o tamanho.")}</p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="col-span-2 block text-xs">{tr("Tamanho")}: <b>{Math.round(box.w * 100)}%</b><input aria-label={tr("Tamanho do gráfico")} type="range" min={MIN_CHART_W} max={1} step={0.01} className="mt-1 w-full accent-primary" value={box.w} onChange={(e) => setChartCfg(clampChart({ ...box, w: +e.target.value }, aspect, W, H))} /></label>

                  <label className="block text-xs">{tr("Opacidade")}: <b>{Math.round(vc.opacity * 100)}%</b><input type="range" min={0.3} max={1} step={0.05} className="mt-2 w-full accent-primary" value={vc.opacity} onChange={(e) => setChartCfg({ opacity: +e.target.value })} /></label>
                </div>
                <ChartControls value={videoStyle} onChange={setVideoStyle} />
                <label className="block text-xs">{tr("Quando aparece")}<EditorSelect label={tr("Selecionar opção")} value={String(vc.when)} onChange={(v) => setChartCfg({ when: v as VideoChart["when"] })} options={CHART_WHEN.map((o) => ({ value: String(o.id), label: String(tr(o.name)) }))} /></label>
                {vc.when === "range" && <div className="grid grid-cols-2 gap-2">{(["from", "to"] as const).map((k) => <label key={k} className="block text-xs">{tr(k === "from" ? "Início" : "Fim")}: <b>{vc[k]}%</b><input type="range" min={0} max={100} step={5} className="mt-1 w-full accent-primary" value={vc[k]} onChange={(e) => setChartCfg({ [k]: +e.target.value })} /></label>)}</div>}
                <Button type="button" variant="outline" size="sm" className="w-full" disabled={!ids.length || playback === "playing"} onClick={() => { const t = previewTime(vc, duration); clock.current = t; setTime(t); setPlayback("paused"); draw(t); }}><BarChart3 size={14} />{tr("Ver prévia do gráfico")}</Button>
              </fieldset>}
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" disabled={!ids.length} onClick={togglePlayback}>{playback === "playing" ? <Pause size={14} /> : <Play size={14} />}{tr(playback === "playing" ? "Pausar" : playback === "paused" ? "Retomar" : "Reproduzir")}</Button>
                <Button variant="ghost" size="icon" aria-label={tr("Reiniciar")} disabled={recording || !ids.length} onClick={restart}><RotateCcw size={16} /></Button>
              </div>
              <progress aria-label={tr("Territórios apresentados")} max={duration} value={time} className="h-2 w-full accent-primary" />
              <p className="text-xs tabular-nums text-muted-foreground" aria-live="off">{tr("Territórios apresentados")}: <span data-testid="tour-count">{status.shown}</span> / {ids.length} · <span data-testid="tour-time">{time.toFixed(1)}</span> / {(duration / speed).toFixed(1)} s</p>
              <Button className="w-full" disabled={recording || !ids.length} onClick={video}><Download size={14} />{tr("Baixar vídeo completo")}</Button>
              {recording && <p className="text-center text-xs text-primary">{tr("Gravando vídeo…")}</p>}
          </section>}
          {open === "stats" && <section role="tabpanel" aria-label={tr("Estatísticas")} className="panel space-y-3 p-3">
              <p className="text-xs text-muted-foreground">{tr("Quantidade e porcentagem de países por legenda (cor e padrão), incluindo os não coloridos.")}</p>
              <div className="grid grid-cols-2 gap-1" role="group" aria-label={tr("Tipo de gráfico")}>{CHART_TYPES.map((c) => <Button variant={chart === c.id ? "default" : "secondary"} key={c.id} size="sm" aria-pressed={chart === c.id} onClick={() => { setChart(c.id); saveChartType(c.id); }}>{tr(c.name)}</Button>)}</div>
              <ChartControls value={chartStyle} onChange={setChartStyle} />
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={transparentChart} onChange={(e) => setTransparentChart(e.target.checked)} />{tr("Fundo transparente")}</label>
              <div className="flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => statsCanvas?.toBlob((b) => { if (b) downloadBlob(b, `${name}-stats.png`); })}><Image size={14} />{tr("Gráfico PNG")}</Button><Button variant="secondary" className="flex-1" onClick={() => downloadBlob(new Blob([statsCsv(rows())], { type: "text/csv;charset=utf-8" }), `${name}-stats.csv`)}><Download size={14} />{tr("Planilha CSV")}</Button></div>
          </section>}
          {open === "image" && <section role="tabpanel" aria-label={tr("Imagem")} className="panel space-y-3 p-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={withLegend} onChange={(e) => setWithLegend(e.target.checked)} />{tr("Mostrar legenda")}</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={titleBox} onChange={(e) => setTitleBox(e.target.checked)} />{tr("Caixa escura no título")}</label>
            <Button className="w-full" onClick={downloadPng}><Download size={14} />{tr("Baixar PNG")}</Button>
          </section>}
        </div>
      </div>
    </div>
  );
}
