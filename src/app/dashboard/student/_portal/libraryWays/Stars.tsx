"use client";
// Test Library 3, the night sky: every skill is a star, every domain a constellation in the shape of what it
// teaches. The brighter the star, the better the skill is known. Swipe or tap to look round.
import { useCallback, useEffect, useRef, useState } from "react";
import { useStill } from "@/lib/painting/useStill";
import { useSkills } from "../portalData";
import { LEVELS, SECTIONS, type Section, type Skill } from "../skills72";
import { LEAD, NEXT, nextIn } from "./data";
import { FIGURES } from "./figures";
import { Next, Places, useCover } from "./parts";
import { NIGHT, trailScene } from "./trailScene";
import type { WayProps } from "./LibraryWay";
import s from "./ways.module.css";

const TURN = 0.24;

export default function Stars({ start, open }: WayProps) {
  useCover();
  const still = useStill();
  const all = useSkills();
  const skies = SECTIONS.flatMap((section) => all[section].map((domain) => ({ section, domain })));
  const firstOf = (section: Section) =>
    Math.max(
      0,
      skies.findIndex(
        (k) => k.section === section && k.domain.skills.some((q) => q.name === NEXT[section])
      )
    );
  const [at, setAt] = useState(() => firstOf(LEAD));
  const [star, setStar] = useState<Skill>(() => nextIn(skies[firstOf(LEAD)].domain, LEAD));
  const [ready, setReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const live = useRef({ pos: at, goal: at, drag: 0 });
  const { section, domain } = skies[at];
  const inSection = skies.filter((k) => k.section === section);
  const base = skies.findIndex((k) => k.section === section);

  const look = useCallback(
    (i: number) => {
      const to = Math.max(0, Math.min(skies.length - 1, i));
      live.current.goal = to;
      setAt(to);
      if (to !== at) setStar(nextIn(skies[to].domain, skies[to].section));
    },
    [skies, at]
  );

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const scene = trailScene(
      c,
      [
        { z: 1, level: 0 },
        { z: 2, level: 0 },
      ],
      [90, 91, 92],
      { ...NIGHT, elev: -15 }
    );
    if (!scene) return;
    let raf = 0;
    let before = performance.now();
    const from = before;
    const pixels = Number(new URLSearchParams(location.search).get("px")) || 700_000;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = Math.min(60, now - before);
      before = now;
      const l = live.current;
      l.pos += (l.goal - l.pos) * (still ? 1 : 1 - Math.exp(-dt / 190));
      const p = l.pos + l.drag;
      scene.draw(2.9, still ? 4 : now / 1000, -1, pixels, (p - 3.5) * TURN);
      if (strip.current) strip.current.style.setProperty("--pos", p.toFixed(4));
      if (now - from > 60) setReady(true);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      scene.dispose();
    };
  }, [still]);

  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const wheel = useRef(0);
  const let_go = () => {
    const l = live.current;
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    const by = Math.abs(l.drag) > 0.16 ? Math.sign(l.drag) : 0;
    l.pos += l.drag;
    l.drag = 0;
    look(at + by);
  };
  return (
    <div
      className={s.world}
      data-ready={ready || undefined}
      data-light="night"
      onPointerDown={(e) => (drag.current = { x: e.clientX, moved: false })}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        if (!d.moved && Math.abs(dx) < 10) return;
        d.moved = true;
        live.current.drag = Math.max(-1, Math.min(1, -dx / Math.min(620, innerWidth)));
      }}
      onPointerUp={let_go}
      onPointerCancel={let_go}
      onWheel={(e) => {
        const by = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(by) < 12 || e.timeStamp - wheel.current < 500) return;
        wheel.current = e.timeStamp;
        look(at + Math.sign(by));
      }}
    >
      <canvas ref={canvas} className={s.canvas} aria-hidden="true" />
      <h1 className={s.hidden}>Library</h1>
      <div ref={strip} className={s.skies}>
        {skies.map((k, i) => {
          const fig = FIGURES[k.domain.name];
          const here = i === at;
          return (
            <section
              key={k.domain.name}
              className={s.sky}
              data-here={here || undefined}
              style={{ "--i": i } as React.CSSProperties}
              aria-label={k.domain.name}
              inert={!here && Math.abs(i - at) > 1}
            >
              <svg
                className={s.lines}
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {fig.lines.map(([a, b], n) => (
                  <line
                    key={n}
                    x1={fig.at[a][0] * 100}
                    y1={fig.at[a][1] * 100}
                    x2={fig.at[b][0] * 100}
                    y2={fig.at[b][1] * 100}
                    data-lit={
                      (k.domain.skills[a].level > 1 && k.domain.skills[b].level > 1) || undefined
                    }
                    pathLength={1}
                    style={{ "--n": n } as React.CSSProperties}
                  />
                ))}
              </svg>
              {k.domain.skills.map((q, n) => (
                <button
                  key={q.name}
                  type="button"
                  className={s.star}
                  data-level={q.level}
                  aria-pressed={here && star.name === q.name}
                  style={{ left: `${fig.at[n][0] * 100}%`, top: `${fig.at[n][1] * 100}%` }}
                  onClick={() => {
                    if (drag.current?.moved) return;
                    if (!here) return look(i);
                    setStar(q);
                  }}
                >
                  <i />
                  <span>{q.name}</span>
                  <em className={s.hidden}>{LEVELS[q.level]}</em>
                </button>
              ))}
              {!here && <p className={s.skyName}>{k.domain.name}</p>}
            </section>
          );
        })}
      </div>
      <div className={s.foot}>
        <div className={s.card} data-plain>
          <Next
            name={star.name}
            onStart={(from) => start(star, from)}
            onOpen={() => open(star, domain.name)}
          />
        </div>
      </div>
      <Places
        section={section}
        domains={inSection.map((k) => k.domain)}
        at={at - base}
        onSection={(n) => look(firstOf(n))}
        onDomain={(k) => look(base + k)}
      />
    </div>
  );
}
