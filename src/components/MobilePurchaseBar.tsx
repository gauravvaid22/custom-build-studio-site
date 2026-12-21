import { useEffect, useState } from "react";
import { money } from "./Cart";

/** Returns to the same validated purchase form; never creates a parallel cart path. */
export function MobilePurchaseBar({ name, priceCents, compareAtCents, targetId, chooseOptions = false }: { name: string; priceCents: number; compareAtCents?: number | null; targetId: string; chooseOptions?: boolean }) {
  const [state, setState] = useState<{ visible: boolean; below: boolean }>({ visible: false, below: false });
  useEffect(() => {
    setState({ visible: false, below: false });
    const form = document.getElementById(targetId);
    if (!form || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setState({ visible: !entry.isIntersecting, below: entry.boundingClientRect.top > 0 }),
      { threshold: 0.12 },
    );
    observer.observe(form);
    return () => observer.disconnect();
  }, [targetId, name]);
  if (!state.visible) return null;
  const shortName = name.split(/\s+—\s+/)[0]?.trim() || name;
  return <aside className="shop-mobile-purchase" aria-label="Product purchase shortcut">
    <span><strong>{shortName}</strong><small>{money(priceCents)} CAD{compareAtCents && compareAtCents > priceCents ? <> · <s>{money(compareAtCents)}</s></> : null}</small></span>
    <button type="button" className="button" onClick={() => {
      const form = document.getElementById(targetId) as HTMLFormElement | null;
      if (!form) return;
      form.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      if (!chooseOptions) form.requestSubmit();
      else (form.querySelector('select, input[type="file"], button[type="submit"]') as HTMLElement | null)?.focus({ preventScroll: true });
    }}>{chooseOptions ? `Choose options ${state.below ? "↓" : "↑"}` : "Add to Cart +"}</button>
  </aside>;
}
