import { beforeEach, expect, it, vi } from "vitest";
import { newDoc, saveMap, listMaps } from "@/lib/map-state";
import { createFolder, deleteFolder, duplicateMap, listFolders, moveMap, renameFolder, searchMaps } from "@/lib/map-library";
beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
it("searches by name as input changes, without case or accent sensitivity", () => {
  const a = { ...newDoc(), title: "América" }, b = { ...newDoc(), title: "Europa" };
  expect(searchMaps([a, b], "amer").map((m) => m.id)).toEqual([a.id]);
  expect(searchMaps([a, b], "EURO").map((m) => m.id)).toEqual([b.id]);
  expect(searchMaps([a, b], "Ásia")).toEqual([]);
});
it("duplicates every saved field independently, preserving the original", () => {
  const original = { ...newDoc(), title: "Atlas", description: "Descrição", colors: { BRA: "#a0c4ff" }, legend: [{ id: "a", label: "Categoria", color: "#a0c4ff" }], notes: { BRA: "Nota" }, folderId: "folder", legendInExport: false };
  saveMap(original);
  const copy = duplicateMap(original, "Atlas (cópia)");
  expect(copy.id).not.toBe(original.id);
  expect(copy).toMatchObject({ description: "Descrição", colors: { BRA: "#a0c4ff" }, notes: { BRA: "Nota" }, folderId: "folder", legendInExport: false, legend: original.legend });
  copy.colors["BRA"] = "#ffffff";
  copy.legend[0]?.label && (copy.legend[0].label = "Alterada");
  expect(listMaps().find((m) => m.id === original.id)?.colors["BRA"]).toBe("#a0c4ff");
  expect(original.legend[0]?.label).toBe("Categoria");
});
it("gives repeated copies nonconflicting names", () => {
  const doc = { ...newDoc(), title: "Atlas" }; saveMap(doc);
  expect(duplicateMap(doc, "Atlas (cópia)").title).toBe("Atlas (cópia)");
  expect(duplicateMap(doc, "Atlas (cópia)").title).toBe("Atlas (cópia) 2");
});
it("persists folders and movement and supports maps saved before folders existed", () => {
  const doc = { ...newDoc(), title: "Antigo", colors: { BRA: "#a0c4ff" } }; saveMap(doc);
  const a = createFolder("América"), b = createFolder("Europa");
  moveMap(doc.id, a.id); expect(listMaps()[0]?.folderId).toBe(a.id);
  moveMap(doc.id, b.id); expect(listMaps()[0]?.folderId).toBe(b.id);
  renameFolder(b.id, "Viagens"); expect(listFolders().find((f) => f.id === b.id)?.name).toBe("Viagens");
  deleteFolder(b.id);
  expect(listFolders().some((f) => f.id === b.id)).toBe(false);
  expect(listMaps()[0]).toMatchObject({ id: doc.id, folderId: "", colors: { BRA: "#a0c4ff" } });
});
it("does not delete a folder if its maps cannot be safely relocated", () => {
  const f = createFolder("Atlas"); const doc = { ...newDoc(), folderId: f.id }; saveMap(doc);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Full"); });
  expect(() => deleteFolder(f.id)).toThrow("Full");
  expect(listMaps()[0]?.folderId).toBe(f.id);
  expect(listFolders()[0]?.id).toBe(f.id);
});
