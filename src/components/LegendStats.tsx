import { useEffect, useMemo, useState } from "react";
import { tr, useLang } from "@/lib/translation";
import { ChartControls } from "@/components/ChartControls";
import { CHART_TYPES, legendStats, loadChartType, pct, saveChartType, drawStatsChart, LIGHT_CHART, type ChartStyle, type ChartType } from "@/lib/stats";
import { DEFAULT_FILL, type Country } from "@/lib/world";
import type { MapDoc } from "@/lib/map-state";

export function LegendStats({ doc, countries }: { doc: MapDoc; countries: Country[] }) {
  const lang = useLang();
  const rows = useMemo(() => legendStats(doc, countries.map((c) => c.id), DEFAULT_FILL), [doc, countries]);
  const [type, setType] = useState<ChartType>("line");
  useEffect(() => setType(loadChartType()), []);
  const pick = (t: ChartType) => { setType(t); saveChartType(t); };
  const [style, setStyle] = useState<ChartStyle>({});
  const [transparent, setTransparent] = useState(false);
  const image = useMemo(() => drawStatsChart(rows, "", type, { ...LIGHT_CHART, ...(transparent ? { bg: "transparent" } : {}) }, style).toDataURL("image/png"), [rows, type, style, transparent, lang]);
  const total = countries.length;

  return (
    <section aria-label={tr("Estatísticas")} className="space-y-3 rounded-2xl bg-muted/30 p-3">
      <h3 className="font-display text-sm font-semibold">{tr("Estatísticas")}</h3>
      <div className="grid grid-cols-4 gap-1 rounded-md bg-muted p-1 text-[10px] font-semibold leading-tight" role="group" aria-label={tr("Tipo de gráfico")}>
        {CHART_TYPES.map((c) => (
          <button key={c.id} aria-pressed={type === c.id} onClick={() => pick(c.id)}
            className={`rounded px-1 py-1.5 ${type === c.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{tr(c.name)}</button>
        ))}
      </div>

      <details className="rounded-lg border border-border p-2 text-xs">
        <summary className="cursor-pointer font-semibold">{tr("Configurações do gráfico")}</summary>
        <div className="mt-2 space-y-2"><ChartControls value={style} onChange={setStyle} />
          <label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} />{tr("Fundo transparente")}</label>
        </div>
      </details>
      <img src={image} alt={tr("Distribuição dos países por categoria")} className="block h-auto w-full rounded-lg" />
      <ul className="sr-only">{rows.map((x) => <li key={x.key}>{x.key === "other" || x.key === "none" ? tr(x.label) : x.label}: {x.count} · {pct(x.percent)}</li>)}</ul>
      <p className="text-[11px] text-muted-foreground">{tr("Total: {n} países e territórios.", { n: total })}</p>
    </section>
  );
}
