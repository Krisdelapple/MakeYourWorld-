import { useEffect, useState } from "react";
import { Copy, FolderOpen, FolderPlus, Pencil, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FolderSelect } from "./FolderSelect";
import { tr, useLang } from "@/lib/translation";
import { deleteMap, listMaps, loadFavorites, toggleFavorite, type MapDoc } from "@/lib/map-state";
import { createFolder, deleteFolder, duplicateMap, listFolders, moveMap, renameFolder, searchMaps } from "@/lib/map-library";
import { deleteThumb, isStale, loadThumbs, renderMapImage, saveThumb } from "@/lib/thumbnails";
import type { Country } from "@/lib/world";

export function MapsList({ current, countries, onOpen }: { current: MapDoc; countries: Country[] | undefined; onOpen: (m: MapDoc) => void }) {
  const lang = useLang();
  const [thumbs, setThumbs] = useState<ReturnType<typeof loadThumbs>>({});
  const [zoom, setZoom] = useState<{ map: MapDoc; url: string } | null>(null);
  const [maps, setMaps] = useState<MapDoc[]>([]);
  const [folders, setFolders] = useState<ReturnType<typeof listFolders>>([]);
  const [favs, setFavs] = useState<string[]>([]);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState("all");
  const [edit, setEdit] = useState<{ id: string | null; name: string } | null>(null);
  const refresh = () => { setMaps(listMaps()); setFolders(listFolders()); };
  useEffect(() => { refresh(); setFavs(loadFavorites()); setThumbs(loadThumbs()); }, []);
  const run = (action: () => void) => {
    try { action(); refresh(); } catch { toast.error(tr("Não foi possível salvar. Verifique o espaço do navegador.")); }
  };
  useEffect(() => {
    if (!countries) return;
    const m = maps.find((m) => isStale(thumbs[m.id], m));
    if (!m) return;
    const id = setTimeout(() => { saveThumb(m, countries, m.updatedAt + 1000); setThumbs(loadThumbs()); }, 30);
    return () => clearTimeout(id);
  }, [maps, thumbs, countries]);
  const shown = searchMaps(maps, query).filter((m) => (!onlyFavs || favs.includes(m.id)) && (folder === "all" || (m.folderId || "") === folder));
  const selectedFolder = folders.find((f) => f.id === folder);
  return <div className="space-y-3">
    <input className="field" type="search" aria-label={tr("Pesquisar mapas")} placeholder={tr("Pesquisar mapas")} value={query} onChange={(e) => setQuery(e.target.value)} />
    <div className="flex gap-1">
      <FolderSelect folders={folders} value={folder} onChange={setFolder} all />
      <Button variant="secondary" size="icon" aria-label={tr("Criar pasta")} title={tr("Criar pasta")} onClick={() => setEdit({ id: null, name: "" })}><FolderPlus size={16} /></Button>
      {selectedFolder && <><Button variant="ghost" size="icon" aria-label={tr("Renomear pasta")} title={tr("Renomear pasta")} onClick={() => setEdit({ id: folder, name: selectedFolder.name })}><Pencil size={14} /></Button><Button variant="ghost" size="icon" aria-label={tr("Excluir pasta")} title={tr("Excluir pasta")} onClick={() => { if (window.confirm(tr("Excluir esta pasta? Os mapas serão mantidos sem pasta."))) run(() => { deleteFolder(folder); setFolder("all"); }); }}><Trash2 size={14} /></Button></>}
    </div>
    {edit && <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); run(() => { if (edit.id) renameFolder(edit.id, edit.name); else createFolder(edit.name); setEdit(null); }); }}><input autoFocus className="field min-w-0 flex-1" aria-label={tr("Nome da pasta")} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} maxLength={80} /><Button type="submit" disabled={!edit.name.trim()}>{tr("Salvar")}</Button><Button type="button" variant="ghost" size="icon" aria-label={tr("Cancelar")} onClick={() => setEdit(null)}><X size={14} /></Button></form>}
    <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1">
      <Button size="sm" variant={onlyFavs ? "ghost" : "secondary"} aria-pressed={!onlyFavs} onClick={() => setOnlyFavs(false)}>{tr("Todos")}</Button>
      <Button size="sm" variant={onlyFavs ? "secondary" : "ghost"} aria-pressed={onlyFavs} onClick={() => setOnlyFavs(true)}><Star size={12} />{tr("Favoritos")}</Button>
    </div>
    {!shown.length && <p role="status" className="text-sm text-muted-foreground">{query.trim() ? tr("Nenhum mapa corresponde à pesquisa.") : onlyFavs ? tr("Nenhum mapa favorito ainda.") : tr("Nenhum mapa salvo nesta pasta.")}</p>}
    {shown.map((m) => <div key={m.id} className={`rounded-md border border-border p-2 ${m.id === current.id ? "bg-accent" : ""}`}>
      <div className="flex items-center gap-2">
        <Button variant="ghost" aria-label={tr("Ampliar miniatura de {name}", { name: m.title || tr("Sem título") })} className="h-12 w-20 shrink-0 overflow-hidden rounded border border-border bg-ocean p-0" onClick={() => countries && setZoom({ map: m, url: renderMapImage(m, countries, 1200) })}>{thumbs[m.id]?.url && <img src={thumbs[m.id]?.url} alt="" className="h-full w-full object-cover" />}</Button>
        <Button variant="ghost" className="h-auto min-w-0 flex-1 flex-col items-start gap-1 whitespace-normal p-1 text-left" onClick={() => onOpen(m)}><span className="w-full truncate font-semibold">{m.title || tr("Sem título")}</span><span className="text-[10px] font-normal text-muted-foreground">{tr("{n} países", { n: Object.keys(m.colors).length })} · {new Date(m.updatedAt).toLocaleDateString(lang === "pt" ? "pt-BR" : lang)}</span></Button>
      </div>
      <div className="mt-2 flex items-center gap-1">
        <FolderSelect folders={folders} value={m.folderId || ""} onChange={(value) => run(() => moveMap(m.id, value))} />
        <Button variant="ghost" size="icon" aria-label={tr("Duplicar mapa")} title={tr("Duplicar mapa")} onClick={() => run(() => { duplicateMap(m, tr("{name} (cópia)", { name: m.title || tr("Sem título") })); })}><Copy size={14} /></Button>
        <Button variant="ghost" size="icon" aria-label={favs.includes(m.id) ? tr("Desfavoritar mapa") : tr("Favoritar mapa")} aria-pressed={favs.includes(m.id)} onClick={() => run(() => setFavs(toggleFavorite(m.id)))}><Star size={14} className={favs.includes(m.id) ? "fill-primary text-primary" : ""} /></Button>
        <Button variant="ghost" size="icon" aria-label={tr("Excluir mapa")} title={tr("Excluir mapa")} onClick={() => { if (window.confirm(tr("Excluir este mapa salvo?"))) run(() => { deleteMap(m.id); deleteThumb(m.id); }); }}><Trash2 size={14} /></Button>
      </div>
    </div>)}
    {zoom && <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-3" onClick={() => setZoom(null)}><div role="dialog" aria-label={zoom.map.title || tr("Sem título")} className="panel w-full max-w-3xl space-y-2 p-3" onClick={(e) => e.stopPropagation()}><div className="flex items-center gap-2"><h3 className="min-w-0 flex-1 truncate font-display font-semibold">{zoom.map.title || tr("Sem título")}</h3><Button variant="ghost" size="icon" aria-label={tr("Fechar")} onClick={() => setZoom(null)}><X size={14} /></Button></div><img src={zoom.url} alt={zoom.map.title || tr("Sem título")} className="w-full rounded-md" /><Button className="w-full" onClick={() => { onOpen(zoom.map); setZoom(null); }}><FolderOpen size={14} />{tr("Abrir mapa")}</Button></div></div>}
  </div>;
}
