import { countryAliases, countryName, getLang, tr, type Lang } from "./translation";
import { legendOf, type LegendItem, type MapDoc } from "./map-state";
import type { Texture } from "./textures";

/** Code = legend number (2 digits) + first hex digit of its colour, e.g. "01a". */
export function legendCode(l: LegendItem, i: number): string {
  return String(i + 1).padStart(2, "0") + l.color.replace("#", "").charAt(0).toLowerCase();
}

export function exportLegend(legend: LegendItem[]): string {
  return legend.map((l, i) => `${legendCode(l, i)} — ${l.label || tr("(sem descrição)")}`).join("\n");
}

type Terr = { id: string; name: string; iso2?: string };

/** "Copiar base": header, one "[Código] - [Nome] : [Descrição]" line per legend territory (names in the interface language), then the import hint. */
export function exportBase(doc: Pick<MapDoc, "title" | "legend" | "colors" | "textures"> & { notes?: Record<string, string> | undefined }, countries: Terr[], l: Lang = getLang()): string {
  const full = { ...doc, id: "", description: "", history: [], legendInExport: true, updatedAt: 0 } as MapDoc;
  const lines = countries
    .map((c) => ({ c, n: countryName(c, l) }))
    .sort((a, b) => a.n.localeCompare(b.n))
    .flatMap(({ c, n }) => {
      const it = legendOf(full, c.id);
      const note = doc.notes?.[c.id]?.trim().replace(/\s*\n\s*/g, " ");
      return it ? [`${legendCode(it, doc.legend.indexOf(it))} - ${n}${note ? ` : ${note}` : ""}`] : [];
    });
  const codes = doc.legend.map((item, i) => `${legendCode(item, i)} — ${item.label.trim() || tr("Sem descrição", undefined, l)}`).join("\n");
  return `${tr("Base do mapa interativo, com o objetivo de {title}", { title: doc.title.trim() || tr("Sem título", undefined, l) }, l)}\n\n${tr("Assim seguem os códigos. Tenha cuidado para manter os códigos preservados, sem modificações, para evitar bugs durante a importação.", undefined, l)}\n\n${codes}\n\n${lines.join("\n")}\n\n${tr("Importe assim os dados:", undefined, l)}\n${tr("[Código] - [Nome do território] : [Descrição opcional]", undefined, l)}`;
}

/** Header/hint lines of a base in any language (and legacy "01a — legenda" lines) that import must skip. */
const isBaseLine = (l: string) =>
  /^base (do mapa interativo|del mapa interactivo|of the interactive map)/i.test(l) || /^(assim seguem|aqu[ií] siguen|here are the codes)/i.test(l) ||
  /^(importe assim|importa los datos|import the data)/i.test(l) || /^\[c[oó]d/i.test(l) || /^\d{2}[0-9a-f]\s+—/i.test(l);

const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export interface ImportResult {
  matches: { id: string; color: string; texture?: Texture | undefined; note?: string | undefined; line: number }[];
  errors: string[];
}

/** Reads "01a - Brasil : nota" (current), "01a - Brasil" and "Brasil - 01a" (older); names in PT/EN/ES or the internal id. */
export function parseImport(text: string, legend: LegendItem[], countries: Terr[]): ImportResult {
  const byName = new Map<string, string>();
  for (const c of countries) for (const n of countryAliases(c)) if (!byName.has(norm(n))) byName.set(norm(n), c.id);
  const res: ImportResult = { matches: [], errors: [] };
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || isBaseLine(line)) return;
    const n = i + 1;
    const a = line.match(/^(\d{1,2})([0-9a-f])?\s*[-–—;,\t]\s*([^:]+?)\s*(?::\s*(.*))?$/i);
    const b = a ? null : line.match(/^(.*?)[\s\-–—:;,\t]+(\d{1,2})([0-9a-f])?\s*$/i);
    if (!a && !b) return void res.errors.push(tr("Linha {n}: formato não reconhecido (\"{line}\")", { n, line }));
    const [num, letter, name, note] = a ? [a[1] ?? "", a[2], a[3] ?? "", a[4]?.trim()] : [b?.[2] ?? "", b?.[3], b?.[1] ?? "", undefined];
    const id = byName.get(norm(name));
    if (!id) return void res.errors.push(tr("Linha {n}: território \"{name}\" não encontrado", { n, name: name.trim() }));
    const idx = parseInt(num, 10) - 1;
    const item = legend[idx];
    if (!item) return void res.errors.push(tr("Linha {n}: legenda {code} não existe", { n, code: num.padStart(2, "0") }));
    if (letter && legendCode(item, idx).slice(-1) !== letter.toLowerCase())
      return void res.errors.push(tr("Linha {n}: código \"{code}\" não corresponde à cor da legenda {legend}", { n, code: num + letter, legend: legendCode(item, idx) }));
    res.matches.push({ id, color: item.color, texture: item.texture, note: note || undefined, line: n });
  });
  return res;
}
