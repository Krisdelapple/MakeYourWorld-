import { useEffect, useState } from "react";

/** Hints appear only after holding an icon for 5 seconds; they share the accessible name of each icon. */
export function IconHints() {
  const [hint, setHint] = useState<{ text: string; x: number; y: number } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => { clearTimeout(timer); setHint(null); };
    const show = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return;
      const el = target.closest<HTMLElement>("button[aria-label],button[data-hint]");
      if (!el || el.textContent?.trim()) return;
      const r = el.getBoundingClientRect();
      setHint({ text: el.dataset["hint"] || el.getAttribute("aria-label") || "", x: Math.max(100, Math.min(innerWidth - 100, r.left + r.width / 2)), y: r.top > 60 ? r.top - 44 : r.bottom + 6 });
    };
    const touch = (e: PointerEvent) => { clearTimeout(timer); const t = e.target; timer = setTimeout(() => show(t), 5000); };
    // The browser's own title tooltip shows instantly with another look; move titles into data-hint.
    const strip = (e: PointerEvent) => {
      if (!(e.target instanceof Element)) return;
      for (let el: Element | null = e.target; el; el = el.parentElement) {
        const t = el.getAttribute("title");
        if (t) { el.setAttribute("data-hint", t); el.removeAttribute("title"); }
      }
    };
    const release = () => { clearTimeout(timer); timer = setTimeout(clear, 1800); };
    document.addEventListener("pointerover", strip, true);
    document.addEventListener("pointerdown", touch);
    document.addEventListener("pointerup", release);
    document.addEventListener("pointercancel", clear);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", strip, true);
      document.removeEventListener("pointerdown", touch);
      document.removeEventListener("pointerup", release);
      document.removeEventListener("pointercancel", clear);
    };
  }, []);
  return hint ? <div role="tooltip" className="tool-btn pointer-events-none fixed z-[100] max-w-56 -translate-x-1/2 whitespace-nowrap border border-border shadow-panel backdrop-blur-md" style={{ left: hint.x, top: hint.y }}>{hint.text}</div> : null;
}