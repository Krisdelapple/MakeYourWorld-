export type Direction = "up" | "down" | "left" | "right";
/** Navigate towards the arrow: moving the camera right shifts geography left. */
export function panDirection<T extends { x: number; y: number }>(view: T, direction: Direction, step = 60): T {
  return { ...view, x: view.x + (direction === "left" ? step : direction === "right" ? -step : 0), y: view.y + (direction === "up" ? step : direction === "down" ? -step : 0) };
}
/** Frame-rate independent easing, shared by button and remote movement. */
export function panProgress(elapsed: number) { return 1 - Math.pow(1 - Math.min(1, Math.max(0, elapsed / 180)), 3); }
export function remoteDirection(key: string): Direction | null {
  return ({ ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" } as Record<string, Direction>)[key] ?? null;
}
/** Spatial focus navigation is active only when the owner enables the TV control. */
export function moveRemoteFocus(direction: Direction) {
  const current = document.activeElement as HTMLElement | null;
  const from = current?.getBoundingClientRect();
  const scope = current?.closest('[role="dialog"]') ?? document;
  const items = [...scope.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select,summary,[tabindex="0"]')].filter((el) => el.getClientRects().length && el.getAttribute("aria-hidden") !== "true");
  if (!from || current === document.body) { items[0]?.focus(); return; }
  const x = from.x + from.width / 2, y = from.y + from.height / 2;
  const candidates = items.filter((el) => el !== current).map((el) => { const r = el.getBoundingClientRect(); const dx = r.x + r.width / 2 - x, dy = r.y + r.height / 2 - y; const along = direction === "right" ? dx : direction === "left" ? -dx : direction === "down" ? dy : -dy; const across = direction === "right" || direction === "left" ? Math.abs(dy) : Math.abs(dx); return { el, along, score: along + across * 3 }; }).filter((v) => v.along > 1).sort((a, b) => a.score - b.score);
  candidates[0]?.el.focus();
}
