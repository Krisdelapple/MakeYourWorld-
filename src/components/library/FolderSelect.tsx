import { FolderOpen } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { tr } from "@/lib/translation";
import type { MapFolder } from "@/lib/map-library";

/** Uses the shared select for both library navigation and map relocation. */
export function FolderSelect({ folders, value, onChange, all = false }: { folders: MapFolder[]; value: string; onChange: (value: string) => void; all?: boolean }) {
  return <Select value={value || "unfiled"} onValueChange={(next) => onChange(next === "unfiled" ? "" : next)}>
    <SelectTrigger aria-label={tr(all ? "Pastas" : "Mover mapa para pasta")} className="h-10 min-w-0 flex-1 gap-2 bg-secondary text-xs">
      <FolderOpen size={16} className="shrink-0 text-primary" />
      <span className="min-w-0 flex-1 truncate text-left"><SelectValue /></span>
    </SelectTrigger>
    <SelectContent className="max-w-[calc(100vw-2rem)] border-border">
      {all && <SelectItem value="all" className="min-h-10">{tr("Todos os mapas")}</SelectItem>}
      <SelectItem value="unfiled" className="min-h-10">{tr("Sem pasta")}</SelectItem>
      {folders.map((folder) => <SelectItem key={folder.id} value={folder.id} className="min-h-10"><span className="block truncate">{folder.name}</span></SelectItem>)}
    </SelectContent>
  </Select>;
}