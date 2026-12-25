import { legendOf, PRESET_GROUPS, type MapDoc } from "./map-state";
import { countryName, tr } from "./translation";
import { DEFAULT_FILL, type Country } from "./world";
import { lightToDark } from "./color-order";
export interface LegendResult { key: string; label: string; color: string; countries: Country[] }
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Search derived from the current map, never a stale saved copy. User labels are not translated. */
export function searchLegend(doc: MapDoc, countries: Country[], query: string): LegendResult[] {
  const groups: LegendResult[] = doc.legend.map((l) => ({ key: l.id, label: l.label || l.color, color: l.color, countries: [] }));
  const none: LegendResult = { key: "none", label: tr("Territórios não pintados"), color: DEFAULT_FILL, countries: [] };
  groups.push(none);
  for (const c of countries) {
    if (!doc.colors[c.id] && !doc.textures?.[c.id]) { none.countries.push(c); continue; }
    const legend = legendOf(doc, c.id);
    const key = legend?.id ?? `color:${doc.colors[c.id] ?? DEFAULT_FILL}`;
    let group = groups.find((g) => g.key === key);
    if (!group) { group = { key, label: tr("Outras cores disponíveis"), color: doc.colors[c.id] ?? DEFAULT_FILL, countries: [] }; groups.push(group); }
    group.countries.push(c);
  }
  const q = norm(query.trim());
  if (q) {
    const used = new Set(groups.map((g) => g.color.toLowerCase()));
    for (const p of PRESET_GROUPS) for (const color of p.colors) {
      if (!used.has(color) && norm(`${tr(p.name)} ${color}`).includes(q)) groups.push({ key: `palette:${color}`, label: tr(p.name), color, countries: [] });
    }
  }
  return lightToDark(groups.flatMap((g) => {
    if (!q || norm(`${g.label} ${g.color}`).includes(q)) return [g];
    const matches = g.countries.filter((c) => norm(countryName(c)).includes(q));
    return matches.length ? [{ ...g, countries: matches }] : [];
  }), (g) => g.color);
}
