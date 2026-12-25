import { createHash } from "node:crypto";
import { afterEach, expect, it } from "vitest";
import { luminance } from "@/lib/color-order";
import { EXISTING_PRESET_GROUPS, ORIGINAL_PRESET_GROUPS, PRESET_GROUPS, PRESET_RAMPS, PRESETS, PALETTE_FAMILIES, listMaps, loadRecent, saveMap, newDoc } from "@/lib/map-state";

afterEach(() => localStorage.clear());

it("preserves all 506 original colours", () => {
  const original = ORIGINAL_PRESET_GROUPS.flatMap((g) => g.colors);
  expect(original).toHaveLength(506);
  expect(createHash("sha256").update([...original].sort().join(",")).digest("hex")).toBe("7730efa4907949d3192b6537329d032822d5ed973450af5e1d9123965840af4f");
  expect(original.every((c) => PRESETS.includes(c))).toBe(true);
});
it("preserves all 594 existing HEX values and adds intermediate shades", () => {
  const existing = EXISTING_PRESET_GROUPS.flatMap((g) => g.colors);
  expect(existing).toHaveLength(594);
  expect(createHash("sha256").update([...existing].sort().join(",")).digest("hex")).toBe("6422afdb05f8a7e39f9b0a32cde1b19c95102f763d94432bc6cbf51a075ea87f");
  expect(existing.every((c) => PRESETS.includes(c))).toBe(true);
  expect(PRESETS.length).toBeGreaterThan(594);
  expect(new Set(PRESETS).size).toBe(PRESETS.length);
});

it("has exactly the ten requested families in order", () => {
  expect(PRESET_GROUPS.map((g) => g.name)).toEqual([
    "Vermelhos, Rubis e Vinhos", "Rosas, Corais e Pêssegos", "Laranjas, Damascos e Terracotas",
    "Marrons, Caramelos, Beges e Cremes", "Amarelos e Mostardas", "Verdes, Olivas e Musgos",
    "Esmeraldas, Mentas e Turquesas", "Cianos, Azuis e Petróleos", "Violetas, Lavandas, Roxos e Ameixas", "Brancos, Cinzas e Pretos",
  ]);
});

it.each(PALETTE_FAMILIES)("preserves colours and orders $name from light to dark", ({ name, blocks }) => {
  const expected = blocks.flatMap((block) => EXISTING_PRESET_GROUPS.find((g) => g.name === block)!.colors);
  const colors = PRESET_GROUPS.find((g) => g.name === name)!.colors;
  expect(expected.every((c) => colors.includes(c))).toBe(true);
  colors.slice(1).forEach((c, i) => expect(luminance(c)).toBeLessThanOrEqual(luminance(colors[i]!)));
  colors.slice(1).forEach((c, i) => expect(luminance(colors[i]!) - luminance(c)).toBeLessThanOrEqual(0.041));
  expect(expected.length).toBeGreaterThan(0);
});

it("keeps saved custom HEX values, themes, settings and recent colour history", () => {
  const doc = { ...newDoc(), colors: { BRA: "#123abc" }, notes: { BRA: "Descrição original" } };
  const recent = ["#123abc", "#fef123", "#000000"];
  localStorage.setItem("eyw-maps", JSON.stringify([doc]));
  localStorage.setItem("eyw-recent", JSON.stringify(recent));
  localStorage.setItem("eyw-theme", "custom");
  localStorage.setItem("eyw-custom-theme", JSON.stringify({ land: "#123abc" }));
  localStorage.setItem("eyw-lang", "es");
  expect(listMaps()).toEqual([doc]);
  saveMap(doc);
  expect(listMaps()[0]?.colors).toEqual(doc.colors);
  expect(listMaps()[0]?.notes).toEqual(doc.notes);
  expect(loadRecent()).toEqual(recent);
  expect(localStorage.getItem("eyw-theme")).toBe("custom");
  expect(localStorage.getItem("eyw-custom-theme")).toBe('{"land":"#123abc"}');
  expect(localStorage.getItem("eyw-lang")).toBe("es");
});

it.each(PALETTE_FAMILIES)("shows coherent light-to-dark hue ramps in $name without losing any colours", ({ name, blocks }) => {
  const group = PRESET_GROUPS.find((group) => group.name === name)!;
  const display = PRESET_RAMPS.find((group) => group.name === name)!;
  expect(display.ramps).toHaveLength(blocks.length);
  expect(display.ramps.flat().sort()).toEqual([...group.colors].sort());
  blocks.forEach((block, index) => {
    const original = EXISTING_PRESET_GROUPS.find((group) => group.name === block)!.colors;
    const ramp = display.ramps[index]!;
    expect(original.every((color) => ramp.includes(color))).toBe(true);
    ramp.slice(1).forEach((color, i) => expect(luminance(color)).toBeLessThanOrEqual(luminance(ramp[i]!)));
  });
});