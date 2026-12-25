import { listMaps, replaceMaps, type MapDoc } from "./map-state";

export interface MapFolder { id: string; name: string }
const KEY = "eyw-map-folders";
export function listFolders(): MapFolder[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
export function uniqueName(base: string, names: string[]): string {
  const used = new Set(names.map((name) => name.trim().toLocaleLowerCase()));
  let name = base, n = 2;
  while (used.has(name.toLocaleLowerCase())) name = `${base} ${n++}`;
  return name;
}
export function duplicateMap(doc: MapDoc, base: string): MapDoc {
  const maps = listMaps();
  const copy = JSON.parse(JSON.stringify(doc)) as MapDoc;
  copy.id = crypto.randomUUID();
  copy.title = uniqueName(base, maps.map((m) => m.title));
  copy.updatedAt = Date.now();
  replaceMaps([copy, ...maps]);
  return copy;
}
export function createFolder(name: string): MapFolder {
  const folders = listFolders();
  if (!name.trim()) throw new Error("Empty name");
  const folder = { id: crypto.randomUUID(), name: uniqueName(name.trim(), folders.map((f) => f.name)) };
  localStorage.setItem(KEY, JSON.stringify([...folders, folder]));
  return folder;
}
export function renameFolder(id: string, name: string) {
  const folders = listFolders();
  if (!name.trim()) throw new Error("Empty name");
  const title = uniqueName(name.trim(), folders.filter((f) => f.id !== id).map((f) => f.name));
  localStorage.setItem(KEY, JSON.stringify(folders.map((f) => f.id === id ? { ...f, name: title } : f)));
}
export function moveMap(id: string, folderId: string) {
  if (folderId && !listFolders().some((f) => f.id === folderId)) throw new Error("Unknown folder");
  replaceMaps(listMaps().map((m) => m.id === id ? { ...m, folderId } : m));
}
export function deleteFolder(id: string) {
  // Persist map relocation first: a full store must never orphan or delete maps.
  replaceMaps(listMaps().map((m) => m.folderId === id ? { ...m, folderId: "" } : m));
  localStorage.setItem(KEY, JSON.stringify(listFolders().filter((f) => f.id !== id)));
}
export function searchMaps(maps: MapDoc[], query: string): MapDoc[] {
  const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
  const q = normalize(query.trim());
  return maps.filter((m) => normalize(m.title).includes(q));
}
