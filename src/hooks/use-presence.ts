import { useEffect, useState } from "react";

/** Retain closing overlays briefly; reduced-motion users skip their exit delay. */
export function usePresence<T>(value: T) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    const timer = window.setTimeout(() => setShown(value), 120);
    return () => window.clearTimeout(timer);
  }, [value]);
  return { shown: value || shown, exiting: !value && Boolean(shown) };
}