"use client";

// The guarantee on the preview home page (2026-12-04): the same paper as the opening, now one sheet held up
// against the sunset, with its number cut out so the sun going down shows through it. The words are
// ordinary HTML; paper.ts draws the sheet and its cut behind them. If the canvas cannot start, the sheet stays
// plain paper with the HTML number on it.
import { useEffect, useRef, type ReactNode } from "react";
import { Paper } from "./paper";

export default function PaperSheet({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ks = document.getElementById("ks");
    const el = host.current;
    const cv = canvas.current;
    if (!ks || !el || !cv) return;
    const paper = new Paper({ host: el, canvas: cv, sheet: true, bleed: 56 });
    let ready = false,
      off = false;
    const draw = () => {
      paper.layout();
      paper.draw(1, { x: 0, y: 0 });
    };
    const start = () => {
      if (off) return;
      ready = true;
      draw();
      /* the cut is only shown when the canvas really draws; otherwise the plain number stays */
      el.toggleAttribute("data-cut-ready", paper.ok());
    };
    document.fonts.ready.then(start, start);
    const size = new ResizeObserver(() => ready && draw());
    size.observe(el);
    /* a late font swap moves the number without resizing the sheet */
    for (const cut of el.querySelectorAll<HTMLElement>("[data-cut]")) size.observe(cut);
    /* the light and dark switch changes the sheet with the page */
    const modes = new MutationObserver(() => {
      if (!ready) return;
      paper.paint();
      paper.draw();
    });
    modes.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
    return () => {
      off = true;
      paper.dispose();
      size.disconnect();
      modes.disconnect();
    };
  }, []);

  return (
    <div className={`pv-sheet ${className}`} ref={host}>
      <canvas className="pv-paper" ref={canvas} aria-hidden="true" />
      {children}
    </div>
  );
}
