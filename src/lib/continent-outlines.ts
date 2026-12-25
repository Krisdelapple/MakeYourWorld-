export interface ContinentOutline { continent: string; d: string }

// One bounded, shared request; no unions, projection or country geometry copies on phones.
let outlines: Promise<ContinentOutline[]> | undefined;
export function loadContinentOutlines(): Promise<ContinentOutline[]> {
  if (!outlines) {
    outlines = fetch("/continent-outlines.json?v=1.9.5").then(async (response) => {
      if (!response.ok) throw new Error("Continent outlines unavailable");
      const data = await response.json() as { outlines: ContinentOutline[] };
      return data.outlines;
    }).catch((error) => { outlines = undefined; throw error; });
  }
  return outlines;
}