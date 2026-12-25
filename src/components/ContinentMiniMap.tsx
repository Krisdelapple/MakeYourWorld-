import { memo, useEffect, useState } from "react";
import { MAP_W, CONTINENTS, type Country } from "@/lib/world";
import { tr } from "@/lib/translation";
import { loadContinentOutlines, type ContinentOutline } from "@/lib/continent-outlines";

/** Decorative + clickable mini world map for the Personalizar continent filter (empty selection = Todos). */
export const ContinentMiniMap = memo(function ContinentMiniMap({ countries, height, selected, onToggle }: { countries: Country[]; height: number; selected: Set<string>; onToggle: (k: string) => void }) {
  const [outlines, setOutlines] = useState<ContinentOutline[]>([]);
  useEffect(() => {
    let active = true;
    loadContinentOutlines().then((data) => { if (active) setOutlines(data); }).catch(() => { /* existing continent buttons remain available */ });
    return () => { active = false; };
  }, []);
  const on = (c: string) => selected.size === 0 || selected.has(c);
  return (
    <svg viewBox={`0 0 ${MAP_W} ${height}`} className="w-full touch-manipulation rounded-md border border-border bg-muted/40" role="img" aria-label={tr("Continentes")}>
      {outlines.map((c) => (
        <path
          key={c.continent} d={c.d} role="button" tabIndex={0} aria-label={tr(CONTINENTS[c.continent] ?? c.continent)} aria-pressed={on(c.continent)}
          className="cursor-pointer transition-opacity" fill={on(c.continent) ? "var(--primary)" : "var(--muted-foreground)"} fillOpacity={on(c.continent) ? 1 : 0.2}
          stroke={on(c.continent) ? "var(--primary)" : "var(--muted-foreground)"} strokeOpacity={on(c.continent) ? 1 : 0.2} strokeWidth={1} strokeLinejoin="round"
          onClick={() => onToggle(c.continent)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggle(c.continent); } }}
        >
          <title>{tr(CONTINENTS[c.continent] ?? c.continent)}</title>
        </path>
      ))}
    </svg>
  );
});
