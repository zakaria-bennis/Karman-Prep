"use client";
// The legal pages' contents, standing beside the text on a laptop and a wide iPad (legal-wide.css). It stays in
// view while the text runs past, and marks the part being read. Without scripts it is still a working list. On an
// upright iPad, where the contents are a card above the text, it shows the way back to that card once it has gone by.
import { useEffect, useRef, type ReactNode } from "react";

/** How far down the window a part's heading has come when that part is the one being read: a third of the way. */
const LINE = 0.34;

export default function LegalIndex({ children }: { children: ReactNode }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const links = [...(nav.current?.querySelectorAll<HTMLAnchorElement>('a[href^="#"]') ?? [])];
    const parts = links.map((a) => document.getElementById(a.hash.slice(1)));
    let frame = 0;
    const mark = () => {
      frame = 0;
      const card = document.getElementById("contents");
      const up = document.querySelector<HTMLElement>(".lg-up");
      if (up && card) up.toggleAttribute("data-on", card.getBoundingClientRect().bottom < 90);
      // not shown on a phone or an upright iPad: nothing to mark there
      if (!nav.current?.getClientRects().length) return;
      const line = window.innerHeight * LINE;
      const atEnd =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const tops = parts.map((p) => p?.getBoundingClientRect().top ?? Infinity);
      const at = atEnd
        ? tops.length - 1
        : Math.max(0, tops.filter((top) => top <= line).length - 1);
      links.forEach((a, k) =>
        k === at ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")
      );
    };
    const ask = () => {
      frame ||= requestAnimationFrame(mark);
    };
    mark();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
    };
  }, []);
  return (
    <nav ref={nav} className="lg-side" aria-label="Contents">
      {children}
    </nav>
  );
}
