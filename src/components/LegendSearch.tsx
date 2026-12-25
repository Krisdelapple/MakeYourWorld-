import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { countryName, tr, useLang } from "@/lib/translation";
import { searchLegend } from "@/lib/legend-search";
import type { MapDoc } from "@/lib/map-state";
import type { Country } from "@/lib/world";
export function LegendSearch({ doc, countries, onLocate }: { doc: MapDoc; countries: Country[]; onLocate: (id: string) => void }) {
  const lang = useLang();
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchLegend(doc, countries, query), [doc, countries, query, lang]);
  return <section aria-label={tr("Pesquisa de legendas")} className="space-y-2">
    <div className="relative"><Search size={16} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" /><input type="search" className="field !pl-8" aria-label={tr("Pesquisar legendas, cores e territórios")} placeholder={tr("Pesquisar legendas, cores e territórios")} value={query} onChange={(e) => setQuery(e.target.value)} /></div>
    <div className="max-h-60 space-y-1 overflow-auto">
      {results.map((group) => <details key={group.key} className="rounded-xl bg-muted/40 p-2" open={query.trim() ? true : undefined}>
        <summary className="cursor-pointer text-xs"><span className="mr-2 inline-block h-3 w-3 rounded-sm align-middle" style={{ background: group.color }} /><span>{group.label} · {group.color} · {group.countries.length}</span></summary>
        {group.countries.length ? <div className="mt-1 grid gap-1">{group.countries.map((c) => <button key={c.id} className="min-h-9 rounded-lg px-2 text-left text-xs hover:bg-accent" onClick={() => onLocate(c.id)}>{countryName(c)}</button>)}</div> : <p className="mt-2 text-xs text-muted-foreground">{tr("Nenhum território com esta cor.")}</p>}
      </details>)}
      {!results.length && <p role="status" className="text-xs text-muted-foreground">{tr("Nenhum resultado para esta pesquisa.")}</p>}
    </div>
  </section>;
}
