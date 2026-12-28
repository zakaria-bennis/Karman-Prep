"use client";
// The picture behind a state's article: one quiet place in that state, standing still (founder, 2026-12-27:
// "something nice to look at, but not too distracting from the actual text"). It fades as the article ends, so the
// page closes in Karman's own valley and its lake, like every other page. The valley rests while it is covered.
// Which picture, by day, at night and on a phone: state-article.css.
import { useEffect, useRef } from "react";
import { cover } from "@/lib/flight/hold";

export const ARTICLE_ID = "state-article";

export default function StateBackdrop({ state }: { state: string }) {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = stage.current;
    const ks = document.getElementById("ks");
    const article = document.getElementById(ARTICLE_ID);
    if (!el || !ks || !article) return;
    const stop = new AbortController();
    let uncover: (() => void) | null = null;
    const look = () => {
      const under = innerHeight - article.getBoundingClientRect().bottom;
      const gone = Math.min(1, Math.max(0, under / (innerHeight * 0.32)));
      el.style.opacity = String(1 - gone);
      ks.toggleAttribute("data-above", gone > 0.5);
      if (gone === 0) uncover ??= cover();
      else {
        uncover?.();
        uncover = null;
      }
    };
    const o = { passive: true, signal: stop.signal };
    addEventListener("scroll", look, o);
    addEventListener("resize", look, o);
    look();
    return () => {
      stop.abort();
      uncover?.();
      ks.removeAttribute("data-above");
    };
  }, []);

  return (
    <div
      ref={stage}
      className="sa-backdrop"
      data-state={state}
      data-backdrop=""
      aria-hidden="true"
    />
  );
}
