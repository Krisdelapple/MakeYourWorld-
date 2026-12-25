import { describe, expect, it } from "vitest";
import { shownPct } from "@/components/WorldMap";

describe("zoom indicator", () => {
  it("starts at 100%", () => expect(shownPct(1)).toBe(100));
  it("reaches 1000% at the old limit", () => expect(shownPct(100)).toBe(1000));
  it("never shows more than 1000% at the doubled limit", () => expect(shownPct(200)).toBe(1000));
});
