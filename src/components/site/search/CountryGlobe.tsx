"use client";

// The opening of /sat-prep: a painted globe that turns slowly, and beside it the list of the countries Karman has a
// page for (founder, 2026-12-27: "I want the globe to spin to their country and expand, and boom, they enter"). A row
// of the list, or the country itself on the ball, brings that country round; choosing it flies down until it fills
// the screen and opens its page. The rows are plain links, so they work before the globe is there, without it, from the
// keyboard and in a new tab. With reduced motion, and where a device cannot draw it, the globe is a still picture.
// The globe itself: src/lib/globe. It loads in its own chunk, on this page only.
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { keepCanvas, letCanvasGo } from "@/lib/flight/gl";
import type { Globe } from "@/lib/globe/engine";
import type { Slug } from "@/lib/globe/land";
import { motionPaused } from "../live/motion";
import styles from "./CountryGlobe.module.css";

export interface Door {
  slug: string;
  name: string;
  /** What is on its page. */
  text: string;
  href: string;
}

export default function CountryGlobe({
  doors,
  children,
}: {
  doors: readonly Door[];
  children: React.ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const name = useRef<HTMLParagraphElement>(null);
  const globe = useRef<Globe | null>(null);
  const [painted, setPainted] = useState(false);
  const [on, setOn] = useState<string | null>(null);
  const [going, setGoing] = useState(false);
  const go = useRef<(slug: string) => void>(() => {});

  useEffect(() => {
    go.current = (slug) => {
      const to = doors.find((d) => d.slug === slug);
      if (!to) return;
      if (!globe.current) return location.assign(to.href);
      setOn(slug);
      globe.current.enter(slug as Slug, () => {
        setGoing(true);
        /* the mist closes, then the page opens behind it */
        setTimeout(() => location.assign(to.href), 240);
      });
    };
  }, [doors]);

  useEffect(() => {
    const el = canvas.current;
    const ks = document.getElementById("ks");
    if (!el || !ks) return;
    keepCanvas(el);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let gone = false;
    let loading = false;
    const end = () => {
      globe.current?.dispose();
      globe.current = null;
      setPainted(false);
    };
    const begin = () => {
      if (reduce.matches || motionPaused()) return end();
      if (globe.current || loading) return;
      loading = true;
      void import("@/lib/globe/engine").then(
        async ({ Globe }) => {
          if (gone) return;
          const made = new Globe(el, {
            night: () => ks.dataset.mode === "dark",
            onReady: () => setPainted(true),
            onUp: setPainted,
            onPoint: setOn,
            onChoose: (slug) => go.current(slug),
            onName: (at) => {
              const p = name.current;
              if (!p) return;
              p.style.opacity = String(at?.seen ?? 0);
              if (at)
                p.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`;
            },
          });
          const drawn = await made.start();
          loading = false;
          if (!drawn) return;
          if (gone || reduce.matches || motionPaused()) made.dispose();
          else globe.current = made;
        },
        () => {
          loading = false;
        }
      );
    };
    begin();
    const mode = new MutationObserver(() => globe.current?.wake());
    mode.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
    document.addEventListener("karman:motion", begin);
    reduce.addEventListener("change", begin);
    /* the visitor came back with the browser's own button, to the page as it was left */
    const back = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setGoing(false);
      setOn(null);
      globe.current?.home();
    };
    addEventListener("pageshow", back);
    return () => {
      gone = true;
      mode.disconnect();
      document.removeEventListener("karman:motion", begin);
      reduce.removeEventListener("change", begin);
      removeEventListener("pageshow", back);
      globe.current?.dispose();
      globe.current = null;
      letCanvasGo(el);
    };
  }, []);

  const look = (slug: string | null) => {
    setOn(slug);
    globe.current?.look(slug as Slug | null);
  };
  const press = (e: MouseEvent, slug: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button || !globe.current) return;
    e.preventDefault();
    go.current(slug);
  };

  return (
    <div className={styles.stage}>
      <div className={styles.words}>
        {children}
        <ul className={`sp-glass ${styles.list}`}>
          {doors.map((d) => (
            <li key={d.slug}>
              <a
                href={d.href}
                data-on={on === d.slug || undefined}
                onPointerEnter={(e) => e.pointerType === "mouse" && look(d.slug)}
                onPointerLeave={(e) => e.pointerType === "mouse" && look(null)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && look(d.slug)}
                onBlur={() => look(null)}
                onClick={(e) => press(e, d.slug)}
              >
                <b>{d.name}</b>
                <span>{d.text}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.globe} data-painted={painted || undefined} aria-hidden="true">
        <canvas ref={canvas} className={styles.canvas} />
        <p ref={name} className={styles.name}>
          {doors.find((d) => d.slug === on)?.name}
        </p>
      </div>
      <div className={styles.mist} data-on={going || undefined} aria-hidden="true" />
    </div>
  );
}
