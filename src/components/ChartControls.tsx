import { tr } from "@/lib/translation";
import type { ChartStyle } from "@/lib/stats";

/** Shared controls; the owner supplies local settings, never global chart state. */
export function ChartControls({ value, onChange, dimensions = true }: { value: ChartStyle; onChange: (v: ChartStyle) => void; dimensions?: boolean }) {
  return <fieldset className="tab-enter space-y-2 rounded-lg border border-border p-2" aria-label={tr("Configurações do gráfico")}>
    {dimensions && <div className="grid grid-cols-2 gap-2">
      {(["width", "height"] as const).map((k) => <label key={k} className="text-xs">{tr(k === "width" ? "Largura (px)" : "Altura (px)")}
        <input type="number" min={200} max={2400} step={10} className="field mt-1" value={value[k] ?? (k === "width" ? 1200 : "")} placeholder={k === "height" ? tr("Automática") : undefined} onChange={(e) => onChange({ ...value, [k]: e.target.value === "" ? undefined : Math.max(200, Math.min(2400, +e.target.value)) })} />
      </label>)}
    </div>}
    <label className="flex min-h-9 items-center gap-2 text-xs"><input type="checkbox" checked={value.rounded ?? true} onChange={(e) => onChange({ ...value, rounded: e.target.checked })} />{tr("Arredondar linhas")}</label>
    <label className="block text-xs">{tr("Distância entre legendas")}: {value.legendGap ?? 0} px
      <input type="range" min={0} max={80} step={2} className="mt-1 w-full accent-primary" value={value.legendGap ?? 0} onChange={(e) => onChange({ ...value, legendGap: +e.target.value })} />
    </label>
  </fieldset>;
}