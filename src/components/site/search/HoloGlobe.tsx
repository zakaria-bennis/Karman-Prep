"use client";

// The opening of /sat-prep: a hologram of the Earth in grays, with the countries and states Karman works in lit in the
// site's button color (founder, 2026-12-27), and beside it the list of them. A name in the list, or the place itself on
// the ball, brings that place round; choosing one with a page flies down until it fills the screen and opens it. A state
// whose page is not up yet is lit and can be turned to, and opens nothing. The rows with a page are plain links, so they
// work before the globe is there, without it, from the keyboard and in a new tab. The visitor turns the globe by hand or
// with the arrow keys. With reduced motion it stands still until it is turned; where a device cannot draw it there is a
// still picture. The states of the partner districts are lit too; the list gives them one line. The globe itself: src/lib/globe. It loads in its own chunk, on this page only.
import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { keepCanvas, letCanvasGo } from "@/lib/flight/gl";
import type { Globe } from "@/lib/globe/engine";
import type { Slug } from "@/lib/globe/land";
import { motionPaused } from "../live/motion";
import styles from "./HoloGlobe.module.css";

export interface Door {
  slug: string;
  name: string;
  /** Its page, and what is on it; neither while the page is not up. */
  text?: string;
  href?: string;
}
export interface Group {
  title: string;
  doors: readonly Door[];
}
const ARROWS: Record<string, [east: number, north: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

const doorOf = (groups: readonly Group[], unlisted: readonly Door[], slug: string | null) =>
  [...groups.flatMap((g) => g.doors), ...unlisted].find((d) => d.slug === slug);

export default function HoloGlobe({
  groups,
  unlisted,
  line,
  label,
  children,
}: {
  groups: readonly Group[];
  /** Places the globe lights and names that have no row in the list. */
  unlisted: readonly Door[];
  /** What the list says of them, in one line that leads to them. */
  line: { text: string; href: string };
  /** What a screen reader says of the globe, and how the keys turn it. */
  label: string;
  children: React.ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const name = useRef<HTMLParagraphElement>(null);
  const globe = useRef<Globe | null>(null);
  const [drawn, setDrawn] = useState(false);
  const [on, setOn] = useState<string | null>(null);
  const [going, setGoing] = useState(false);
  const go = useRef<(slug: string) => void>(() => {});

  useEffect(() => {
    go.current = (slug) => {
      const to = doorOf(groups, unlisted, slug);
      if (!to) return;
      const { href } = to;
      if (!href) {
        setOn(slug);
        return globe.current?.look(slug as Slug);
      }
      if (!globe.current) return location.assign(href);
      setOn(slug);
      globe.current.enter(slug as Slug, () => {
        setGoing(true);
        /* the mist closes, then the page opens behind it */
        setTimeout(() => location.assign(href), 240);
      });
    };
  }, [groups, unlisted]);

  useEffect(() => {
    const el = canvas.current;
    const ks = document.getElementById("ks");
    if (!el || !ks) return;
    keepCanvas(el);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let gone = false;
    let loading = false;
    const calm = () => reduce.matches || motionPaused();
    const begin = () => {
      if (globe.current) return globe.current.wake();
      if (loading) return;
      loading = true;
      void import("@/lib/globe/engine").then(
        async ({ Globe }) => {
          if (gone) return;
          const made = new Globe(el, {
            night: () => ks.dataset.mode === "dark",
            calm,
            go: () => getComputedStyle(el).getPropertyValue("--holo-go").trim(),
            onReady: () => setDrawn(true),
            onUp: setDrawn,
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
          const up = await made.start();
          loading = false;
          if (!up) return;
          if (gone) made.dispose();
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

  const turn = (e: KeyboardEvent) => {
    const way = ARROWS[e.key];
    if (!way || e.metaKey || e.ctrlKey || e.altKey || !globe.current) return;
    e.preventDefault();
    setOn(null);
    globe.current.push(...way);
  };
  const point = (slug: string) => ({
    "data-on": on === slug || undefined,
    onPointerEnter: (e: PointerEvent) => e.pointerType === "mouse" && look(slug),
    onPointerLeave: (e: PointerEvent) => e.pointerType === "mouse" && look(null),
    onFocus: (e: FocusEvent) => e.currentTarget.matches(":focus-visible") && look(slug),
    onBlur: () => look(null),
  });
  const here = doorOf(groups, unlisted, on);

  return (
    <div className={styles.stage}>
      <div className={styles.words}>
        {children}
        <div className={`sp-glass ${styles.list}`}>
          {groups.map((g) => (
            <section key={g.title} aria-label={g.title}>
              <h2>{g.title}</h2>
              <ul>
                {g.doors.map((d) => (
                  <li key={d.slug}>
                    {d.href ? (
                      <a href={d.href} {...point(d.slug)} onClick={(e) => press(e, d.slug)}>
                        <b>{d.name}</b>
                        <span>{d.text}</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled={!drawn}
                        aria-pressed={on === d.slug}
                        {...point(d.slug)}
                        onClick={() => look(d.slug)}
                      >
                        <b>{d.name}</b>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <a className={styles.line} href={line.href}>
            {line.text}
          </a>
        </div>
      </div>
      <div className={styles.globe} data-drawn={drawn || undefined}>
        <canvas
          ref={canvas}
          className={styles.canvas}
          role="application"
          aria-label={label}
          tabIndex={drawn ? 0 : -1}
          onKeyDown={turn}
        />
        <p ref={name} className={styles.name} aria-hidden="true">
          <b>{here?.name}</b>
          {here?.text ? <span>{here.text}</span> : null}
        </p>
      </div>
      <div className={styles.mist} data-on={going || undefined} aria-hidden="true" />
    </div>
  );
}
