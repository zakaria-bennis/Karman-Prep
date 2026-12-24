"use client";
// Test Library 2, the trail: every skill of a subject is a stop on one paved path, every domain its own
// country, and Karman stands at the next one with Start beside him. Drag, scroll or tap to walk.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Fox } from "@/components/portal/Fox";
import { useStill } from "@/lib/painting/useStill";
import { LevelGem } from "../LevelGem";
import { useSkills } from "../portalData";
import type { Section } from "../skills72";
import { LEAD, NEXT, nextIn } from "./data";
import { Next, Places, useCover } from "./parts";
import { GAP, START_Z, STEP, type Zones } from "./trailLand";
import { DUSK, NIGHT, trailScene } from "./trailScene";
import type { WayProps } from "./LibraryWay";
import s from "./ways.module.css";

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Names stand beside this many stops ahead of where you are; further on there are only their gems. */
const NAMED = 3;

export default function Trail({ start, open }: WayProps) {
  const all = useSkills();
  const [section, setSection] = useState<Section>(LEAD);
  return (
    <Walk
      key={section}
      section={section}
      domains={all[section]}
      setSection={setSection}
      start={start}
      open={open}
    />
  );
}

function Walk({
  section,
  domains,
  setSection,
  start,
  open,
}: WayProps & {
  section: Section;
  domains: ReturnType<typeof useSkills>[Section];
  setSection: (s: Section) => void;
}) {
  useCover();
  const still = useStill();
  const { stops, zones } = useMemo(() => {
    let z = START_Z;
    const zones: number[] = [];
    const stops = domains.flatMap((d, k) => {
      if (k) {
        z += GAP;
        zones.push(z - STEP * 0.8);
      }
      return d.skills.map((skill) => {
        const at = z;
        z += STEP;
        return { z: at, skill, domain: k };
      });
    });
    return { stops, zones: zones as unknown as Zones };
  }, [domains]);
  const first = stops.findIndex((q) => q.skill.name === NEXT[section]);
  const [at, setAt] = useState(first);
  const [ready, setReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const signs = useRef<(HTMLButtonElement | null)[]>([]);
  const fox = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  /** Where the camera is, where Karman is, and the walk they are on. */
  const live = useRef({
    look: 0,
    karman: 0,
    here: first,
    speed: 0,
    walk: null as null | { t0: number; ms: number; look: number; karman: number; to: number },
  });

  const walkTo = useCallback(
    (i: number) => {
      const l = live.current;
      const to = stops[i].z;
      const ms = Math.min(2100, 620 + Math.abs(to - l.karman) * 260);
      l.walk = { t0: performance.now(), ms: still ? 1 : ms, look: l.look, karman: l.karman, to };
      l.here = i;
      l.speed = 0;
      setAt(i);
    },
    [stops, still]
  );

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const scene = trailScene(
      c,
      stops.map((q) => ({ z: q.z, level: q.skill.level })),
      zones,
      section === "Math" ? NIGHT : DUSK
    );
    if (!scene) return;
    const l = live.current;
    l.karman = stops[first].z;
    // it opens a little way back and walks up to the stop
    l.look = stops[first].z - (still ? 0 : 0.55);
    l.walk = {
      t0: performance.now() + 150,
      ms: still ? 1 : 1500,
      look: l.look,
      karman: l.karman,
      to: l.karman,
    };
    let raf = 0;
    let before = performance.now();
    const put = (el: HTMLElement | null, x: number, y: number, k: number, o: number) => {
      if (!el) return;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k.toFixed(3)})`;
      el.style.opacity = o.toFixed(2);
      el.style.visibility = o < 0.03 ? "hidden" : "visible";
    };
    const pixels = Number(new URLSearchParams(location.search).get("px")) || 700_000;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = Math.min(60, now - before);
      before = now;
      let hop = 0;
      if (l.walk) {
        const t = Math.max(0, Math.min(1, (now - l.walk.t0) / l.walk.ms));
        const e = ease(t);
        l.look = l.walk.look + (l.walk.to - l.walk.look) * e;
        const from = l.karman;
        l.karman = l.walk.karman + (l.walk.to - l.walk.karman) * e;
        const steps = Math.max(1, Math.round(Math.abs(l.walk.to - l.walk.karman) / 0.12));
        if (Math.abs(l.walk.to - l.walk.karman) > 0.01)
          hop = Math.abs(Math.sin(e * Math.PI * steps)) * 0.028 * (from === l.karman ? 0 : 1);
        if (t >= 1) l.walk = null;
      } else if (Math.abs(l.speed) > 0.00002) {
        l.look += l.speed * dt;
        l.speed *= Math.exp(-dt / 260);
      }
      l.look = Math.max(stops[0].z, Math.min(stops[stops.length - 1].z, l.look));
      const time = still ? 4 : now / 1000;
      scene.draw(l.look, time, l.here, pixels);
      const h = c.clientHeight;
      const w = c.clientWidth;
      const wide = w > 959;
      let named = 0;
      let clear = 1e4;
      stops.forEach((q, i) => {
        const el = signs.current[i];
        const p = scene.spot(q.z, l.look, time, 0.012);
        if (!el || !p || p.far > 2.6 || p.y > h + 60) return put(el, 0, 0, 1, 0);
        const chosen = i === l.here;
        const size = Math.max(0.5, Math.min(1.15, (p.k / h) * 1.05));
        // a name is never smaller than this, and none is drawn over the one before it
        const name = el.lastElementChild as HTMLElement;
        const words = Math.max(size, wide ? 0.95 : 0.88);
        const tall = name.offsetHeight * words + 5;
        const y = p.y - 14 * size;
        const shown = !chosen && q.z > l.look + 0.05 && named < NAMED && y + tall / 2 < clear;
        if (shown) {
          named++;
          clear = y - tall / 2;
        }
        el.dataset.words = String(shown);
        el.dataset.side = p.x > w * 0.52 ? "left" : "right";
        el.style.setProperty("--words", (words / size).toFixed(3));
        put(el, p.x, p.y, size, chosen ? 0 : Math.min(1, Math.max(0, (2.5 - p.far) / 0.5)));
      });
      const k = scene.spot(l.karman, l.look, time, 0.004 + hop);
      const g = scene.spot(l.karman, l.look, time, 0);
      const size = k ? Math.max(0.35, Math.min(1.25, (k.k / h) * 0.8)) : 1;
      put(fox.current, k?.x ?? 0, k?.y ?? 0, size, k ? 1 : 0);
      // the card stands just under the stop, or beside it on a wide screen, and never under the menu
      const el = card.current;
      if (el && g) {
        const cw = el.offsetWidth;
        const x = wide ? g.x + 96 : (w - cw) / 2;
        const y = wide ? g.y - el.offsetHeight * 0.55 : g.y + 40;
        const walking = l.walk && Math.abs(l.walk.to - l.walk.karman) > 0.01 ? 0 : 1;
        put(el, x, y, 1, y > h ? 0 : walking);
        el.style.setProperty("--nose", `${Math.max(26, Math.min(cw - 26, g.x - x))}px`);
      }
      if (!l.walk || now > l.walk.t0) setReady(true);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      scene.dispose();
    };
  }, [stops, zones, section, first, still]);

  /* the ground follows the finger; the wheel walks on */
  const drag = useRef<{ y: number; t: number; moved: boolean } | null>(null);
  const per = () => 0.9 / (canvas.current?.clientHeight ?? 800);
  return (
    <div
      className={s.world}
      data-ready={ready || undefined}
      data-light={section === "Math" ? "night" : "dusk"}
      onWheel={(e) => {
        live.current.walk = null;
        live.current.speed = e.deltaY * 0.000011;
      }}
      onPointerDown={(e) => {
        drag.current = { y: e.clientY, t: e.timeStamp, moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dy = e.clientY - d.y;
        if (!d.moved && Math.abs(dy) < 8) return;
        d.moved = true;
        const l = live.current;
        l.walk = null;
        l.look += dy * per();
        l.speed = (dy * per()) / Math.max(8, e.timeStamp - d.t);
        d.y = e.clientY;
        d.t = e.timeStamp;
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <canvas ref={canvas} className={s.canvas} aria-hidden="true" />
      <h1 className={s.hidden}>Library</h1>
      {stops.map((q, i) => (
        <button
          key={q.skill.name}
          ref={(el) => {
            signs.current[i] = el;
          }}
          type="button"
          className={s.stop}
          onClick={() => walkTo(i)}
        >
          <LevelGem level={q.skill.level} size={44} label />
          <span>{q.skill.name}</span>
        </button>
      ))}
      <div ref={fox} className={s.karman} aria-hidden="true">
        <i />
        <Fox size={104} />
      </div>
      <div ref={card} className={s.card}>
        <Next
          name={stops[at].skill.name}
          onStart={(from) => start(stops[at].skill, from)}
          onOpen={() => open(stops[at].skill, domains[stops[at].domain].name)}
        />
      </div>
      <Places
        section={section}
        domains={domains}
        at={stops[at].domain}
        onSection={setSection}
        onDomain={(k) =>
          walkTo(stops.findIndex((q) => q.skill.name === nextIn(domains[k], section).name))
        }
      />
    </div>
  );
}
