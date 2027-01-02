"use client";
// The partner map on /schools (founder, 2026-12-16): all 65 partner districts at the towns they
// serve, each one a plain dark dot (founder, 2026-12-29: "just turn these into dots"). On the whole country
// neighbors stand a little apart so each can be seen (partner-spread.ts); flown in on a state, they stand at
// their own towns. The outline traces in and the dots land west to east; then, while nobody is touching it,
// the map shows one district after another. Point at a state for its name and count; pick it (on the map or
// in the list) and the map flies in. Hover, tap, tab to or search a district to see its name.
// Reduced motion: no tour, and the map jumps instead of flying. Words: site-copy.ts section 105.
import { geoAlbersUsa } from "d3";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from "react";
import {
  findDistricts,
  PARTNER_DISTRICTS,
  PARTNER_TOTAL,
  partnerStates,
  type PartnerDistrict,
} from "@/data/partners/partner-districts";
import { PARTNER_SPREAD } from "@/data/partners/partner-spread";
import {
  US_NATION,
  US_SCALE,
  US_STATES,
  US_TRANSLATE,
  US_VIEWBOX,
} from "@/data/partners/us-states";
import CountUp from "@/components/site/CountUp";
import type { CopySection } from "@/lib/marketing/site-copy";
import {
  apart,
  box,
  dotRoom,
  fitBox,
  lerpBox,
  pathBox,
  roomAbove,
  type Box,
} from "./partner-map-geo";
import { onStill, prefersStill } from "@/lib/painting/motion";
import { useStill } from "@/lib/painting/useStill";

const W = US_VIEWBOX.w;
const H = US_VIEWBOX.h;
const WHOLE: Box = { x: 0, y: 0, w: W, h: H };
const STATES = partnerStates();
const project = geoAlbersUsa().scale(US_SCALE).translate(US_TRANSLATE);

type Spot = readonly [number, number];

interface Dot extends PartnerDistrict {
  /** The town itself. */
  town: Spot;
  /** Its state's place west to east, for the landing wave. */
  wave: number;
  /** Its place in the tour. */
  turn: number;
  /** How far the nearest dot that shows stands on the whole map, in map units. */
  room: number;
}

/** Each district with its town on the map, its landing wave, its turn in the tour and its room. */
function placeDots(): Dot[] {
  const west = [...STATES]
    .map((s) => ({ code: s.code, lon: Math.min(...s.districts.map((d) => d.lon)) }))
    .sort((a, b) => a.lon - b.lon)
    .map((s) => s.code);
  // The tour visits every state in turn, so it travels across the country instead of
  // reading one state at a time.
  const queues = STATES.map((s) => [...s.districts]);
  const tour: string[] = [];
  while (queues.some((q) => q.length))
    for (const q of queues) if (q.length) tour.push(q.shift()!.name);
  const rooms = dotRoom(PARTNER_DISTRICTS.map((d) => PARTNER_SPREAD[d.name]));
  return PARTNER_DISTRICTS.map((d, i) => ({
    ...d,
    town: project([d.lon, d.lat]) ?? [0, 0],
    wave: west.indexOf(d.state),
    turn: tour.indexOf(d.name),
    room: rooms[i],
  }));
}
const DOTS = placeDots();
/** Where every dot stands on the whole map, in the order of DOTS. */
const SPREAD: readonly Spot[] = DOTS.map((d) => PARTNER_SPREAD[d.name]);
/** A dot's whole width in map units, its clear edge included (.pm-rim, partner-map.css). */
const WIDE = 9.8;
/** A state's place in the wave that fills them, west to east. */
const west = (code: string) => DOTS.find((d) => d.state === code)?.wave ?? 0;
/** An outline without its smallest islands: on the whole map they are black specks that read as dots. */
const noSpecks = (d: string) =>
  d
    .split(/(?=M)/)
    .filter((ring) => {
      const b = pathBox(ring);
      return Math.max(b.w, b.h) > 9;
    })
    .join("");
const FAR_NATION = noSpecks(US_NATION);
const FAR_STATES: Record<string, string> = Object.fromEntries(
  Object.entries(US_STATES).map(([code, d]) => [code, noSpecks(d) || d])
);
/** The partner states last, so their black lines lie over their neighbors' quiet ones. */
const LAND = Object.keys(US_STATES)
  .map((code) => ({ code, on: STATES.some((s) => s.code === code) }))
  .sort((a, b) => Number(a.on) - Number(b.on));
const TOUR = [...DOTS].sort((a, b) => a.turn - b.turn);

/** Where the map flies for a state: around its districts, or the whole state when it has one. */
function stateView(code: string): Box {
  const ds = DOTS.filter((d) => d.state === code);
  const to =
    ds.length < 2
      ? fitBox(pathBox(US_STATES[code]), W / H, 0.2, 60)
      : fitBox(box(ds.map((d) => d.town)), W / H, 0.28, 22);
  // On a phone the "Back" button takes the top quarter of the small map: no dot may land under it.
  return window.matchMedia("(max-width: 560px)").matches ? roomAbove(to, 0.2) : to;
}

/** Where the dots stand once the map has flown in on a state: at their towns, the state's own moved apart
 *  just enough not to touch. `size`: the styles' --dot. */
function stateSpots(code: string, v: Box, size: number): Spot[] {
  const own = DOTS.filter((d) => d.state === code);
  const at = apart(
    own.map((d) => d.town),
    WIDE * dotScale(v) * size
  );
  return DOTS.map((d) => (d.state === code ? at[own.indexOf(d)] : d.town));
}

/** Where a state's name points on the map: the top of its land, or the foot of a state too near the map's
 *  top edge for a name over it. */
function nameSpot(code: string): { at: Spot; below: boolean } {
  const b = pathBox(FAR_STATES[code]);
  const below = b.y / H < NEAR_TOP;
  return { at: [b.x + b.w / 2, below ? b.y + b.h : b.y], below };
}
/** The share of the map's height at its top where a name goes under its place, not over it. */
const NEAR_TOP = 0.14;

/** How far in the map has flown, as the styles read it. */
const zoom = (v: Box) => (W / v.w).toFixed(3);
/** How a dot is scaled in map units, so it grows only a little on the screen as the map comes near. */
const dotScale = (v: Box) => Math.min(2, 0.875 + W / v.w / 8) / (W / v.w);
const scaleVars = (v: Box) => ({ "--k": zoom(v), "--d": dotScale(v).toFixed(4) });
/** The styles' own size for a dot on this screen (--dot). */
const dotSize = (el: Element | null) =>
  Number(el && getComputedStyle(el).getPropertyValue("--dot")) || 1;
const put = ([x, y]: Spot) => `translate(${x.toFixed(2)} ${y.toFixed(2)})`;

export default function PartnerMap({ w }: { /** site-copy.ts section 105 */ w: CopySection }) {
  const [view, setView] = useState<Box>(WHOLE);
  const [state, setState] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  /** The state pointed at, on the map or in the list. */
  const [peek, setPeek] = useState<string | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [tour, setTour] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  // The detailed outlines, fetched once someone starts using the map, for when it flies in.
  const [fine, setFine] = useState<Record<string, string> | null>(null);
  const wantFine = useRef(false);
  const loadFine = useCallback(() => {
    if (wantFine.current) return;
    wantFine.current = true;
    import("@/data/partners/us-states-fine").then((m) => setFine(m.US_STATES_FINE));
  }, []);
  const [flying, setFlying] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const map = useRef<SVGSVGElement>(null);
  const flight = useRef(0);
  /** Puts the map where it is flying to. */
  const landing = useRef<(() => void) | null>(null);
  const still = useStill();
  const list = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);
  /** Whether the last press was a finger. */
  const touched = useRef(false);
  /** Where the map and its dots are this instant; `view` and `spots` are where they last stood still. */
  const viewNow = useRef(view);
  const [spots, setSpots] = useState(SPREAD);
  const spotsNow = useRef(SPREAD);
  const dots = useRef<(SVGGElement | null)[]>([]);

  // A flight moves the picture itself, frame by frame; React hears of it when it leaves and when it lands.
  const fly = useCallback((to: Box, toSpots: readonly Spot[]) => {
    cancelAnimationFrame(flight.current);
    const from = viewNow.current;
    const fromSpots = spotsNow.current;
    const show = (v: Box, at: readonly Spot[]) => {
      viewNow.current = v;
      spotsNow.current = at;
      const svg = map.current;
      svg?.setAttribute("viewBox", `${v.x} ${v.y} ${v.w} ${v.h}`);
      for (const [k, n] of Object.entries(scaleVars(v))) svg?.style.setProperty(k, n);
      at.forEach((p, i) => dots.current[i]?.setAttribute("transform", put(p)));
    };
    const land = () => {
      show(to, toSpots);
      setView(to);
      setSpots(toSpots);
      setFlying(false);
      landing.current = null;
    };
    if (prefersStill()) return land();
    setFlying(true);
    landing.current = land;
    const t0 = performance.now();
    const ms = 900;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      // ease in and out, so the flight leaves gently and lands softly
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      if (p === 1) return landing.current?.();
      show(
        lerpBox(from, to, e),
        toSpots.map(([x, y], i): Spot => {
          const [a, b] = fromSpots[i];
          return [a + (x - a) * e, b + (y - b) * e];
        })
      );
      flight.current = requestAnimationFrame(step);
    };
    flight.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => {
    // asked for less motion on the way, it is there at once
    const off = onStill(() => {
      cancelAnimationFrame(flight.current);
      landing.current?.();
    });
    return () => {
      off();
      cancelAnimationFrame(flight.current);
    };
  }, []);

  const open = useCallback(
    (code: string | null, district: string | null = null) => {
      setState(code);
      setPin(district);
      setTour(null);
      // the row or dot that set these may be gone with the old list, and would never take them back
      setPeek(null);
      setHover(null);
      refocus.current = !!list.current?.contains(document.activeElement);
      loadFine();
      if (!code) return fly(WHOLE, SPREAD);
      const to = stateView(code);
      fly(to, stateSpots(code, to, dotSize(map.current)));
    },
    [fly, loadFine]
  );

  /** The dot under the pointer, or the nearest one within reach of it: in a crowd the dots are too close for
   *  each to have room of its own to press. Flown in, only the state's own. */
  const dotAt = (e: PointerEvent | MouseEvent, reach: number): Dot | null => {
    const m = map.current?.getScreenCTM();
    if (!m || flying) return null;
    let best: Dot | null = null;
    let near = reach;
    DOTS.forEach((d, i) => {
      if (state ? d.state !== state : d.room < WIDE * dotSize(map.current)) return;
      const [x, y] = spots[i];
      const far = Math.hypot(m.a * x + m.e - e.clientX, m.d * y + m.f - e.clientY);
      if (far < near) [best, near] = [d, far];
    });
    return best;
  };
  /** The partner state whose land is under the pointer. */
  const landAt = (e: PointerEvent | MouseEvent) =>
    (e.target as Element).getAttribute("data-code") ?? null;
  const onPoint = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const d = dotAt(e, 13);
    setHover(d?.name ?? null);
    const code = d ? null : landAt(e);
    setPeek(code === state ? null : code);
  };
  /** A press takes the dot under it, else the state. A finger on the whole map means the state: a dot there is
   *  smaller than a fingertip. */
  const onPress = (e: MouseEvent) => {
    const finger = touched.current;
    const d = dotAt(e, finger ? 26 : 13);
    const code = landAt(e);
    if (state) {
      if (d) setPin(d.name === pin ? null : d.name);
      else if (code && code !== state) open(code);
    } else if (finger) {
      const to = code ?? d?.state;
      if (to) open(to);
    } else if (d) open(d.state, d.name);
    else if (code) open(code);
  };

  // The pressed row goes with its list: the keyboard goes on from the new list, not from the top of the page.
  useEffect(() => {
    if (refocus.current) {
      const chosen = list.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (chosen) chosen.focus();
      else list.current?.focus({ preventScroll: true });
    }
    refocus.current = false;
  }, [state, pin]);

  // Escape flies back out.
  useEffect(() => {
    const el = card.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && state) open(null);
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [state, open]);

  // The tour: on the whole map, while it is on screen and nobody is using it, one district after
  // another. It starts once the dots have landed.
  const idle = !state && !hover && !peek && !pin && !query && !busy;
  useEffect(() => {
    if (!idle || still) return setTour(null);
    const el = card.current;
    let seen = false;
    let timer: number | undefined;
    const next = () => {
      if (seen) setTour((t) => (t === null ? 0 : (t + 1) % TOUR.length));
      timer = window.setTimeout(next, 2600);
    };
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.4 });
    if (el) io.observe(el);
    timer = window.setTimeout(next, 3200);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, [idle, still]);

  const results = useMemo(() => findDistricts(query).slice(0, 8), [query]);
  const shown = hover ?? pin ?? (tour !== null ? TOUR[tour].name : null);
  const litAt = DOTS.findIndex((d) => d.name === shown);
  const lit = DOTS[litAt] ?? null;
  const pointed = lit ? null : (STATES.find((s) => s.code === peek) ?? null);
  const current = STATES.find((s) => s.code === state) ?? null;
  const near = flying || view !== WHOLE;
  /** The state whose edge is drawn stronger: the one flown into, or the lit district's. */
  const edge = lit?.state ?? pointed?.code ?? state;
  /** A state's outline: the detailed one while the map is near. */
  const outline = (code: string) => (near ? (fine?.[code] ?? US_STATES[code]) : FAR_STATES[code]);
  const count = (n: number) => `${n} ${n === 1 ? w.one : w.many}`;
  const states = STATES.length;
  /** The name to show, and the place on the map it belongs to: a district at its dot, a state at the edge
   *  of its land. */
  const tip = lit
    ? {
        at: spots[litAt],
        below: (spots[litAt][1] - view.y) / view.h < NEAR_TOP,
        name: lit.name,
        line: STATES.find((s) => s.code === lit.state)?.name ?? "",
      }
    : pointed
      ? { ...nameSpot(pointed.code), name: pointed.name, line: count(pointed.districts.length) }
      : null;
  const [tx, ty] = tip ? [(tip.at[0] - view.x) / view.w, (tip.at[1] - view.y) / view.h] : [-1, -1];
  // "Back" stands in the top left corner of a state: a name near it opens to the right
  const byBack = !!state && tx < 0.5 && ty < 0.3;
  // a name waits for its place while the map flies
  const tipShows = tip && !flying && tx >= 0 && tx <= 1 && ty >= 0 && ty <= 1;

  return (
    <section className="sect pg-sect" id="partners" aria-labelledby="partners-h">
      <div className="mist" aria-hidden="true" />
      <div className="pg-in sc-in rv pm">
        <div className="pg-say pm-say">
          <h2 id="partners-h">
            <CountUp>{PARTNER_TOTAL}</CountUp> {w.headline}
          </h2>
          <p className="lede">{(w.text ?? "").replace("{states}", String(states))}</p>
        </div>
        <div
          ref={card}
          className="pm-card"
          data-zoom={state ? "" : undefined}
          data-near={near ? "" : undefined}
          onPointerEnter={() => {
            setBusy(true);
            loadFine();
          }}
          onPointerLeave={() => {
            setBusy(false);
            setHover(null);
            setPeek(null);
          }}
          onFocus={() => {
            setBusy(true);
            loadFine();
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setBusy(false);
          }}
        >
          <div className="pm-stage">
            <svg
              ref={map}
              className="pm-map"
              viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
              style={scaleVars(view) as CSSProperties}
              onPointerMove={onPoint}
              onPointerDown={(e) => (touched.current = e.pointerType !== "mouse")}
              onClick={onPress}
              role="img"
              aria-labelledby="pm-title"
            >
              <title id="pm-title">{`A map of the United States with Karman's ${PARTNER_TOTAL} partner districts marked`}</title>
              <path className="pm-land" d={FAR_NATION} pathLength={1} />
              {LAND.map(({ code, on }) => (
                <path
                  key={code}
                  className="pm-st"
                  d={outline(code)}
                  data-on={on ? "" : undefined}
                  data-here={code === state ? "" : undefined}
                  data-lit={(lit?.state ?? pointed?.code) === code && !state ? "" : undefined}
                  data-code={on ? code : undefined}
                  style={on ? ({ "--w": west(code) } as CSSProperties) : undefined}
                />
              ))}
              {edge && <path className="pm-edge" d={outline(edge)} />}
              {DOTS.map((d, i) => (
                // The place sits on an outer group: the landing animation moves the inner one,
                // and a CSS transform there would otherwise replace the translate.
                <g key={d.name} ref={(el) => void (dots.current[i] = el)} transform={put(spots[i])}>
                  <g
                    className="pm-dot"
                    data-dim={state && d.state !== state ? "" : undefined}
                    data-own={d.state === state ? "" : undefined}
                    style={{ "--w": d.wave, "--j": d.turn % 6, "--room": d.room } as CSSProperties}
                  >
                    <circle className="pm-rim" r={WIDE / 2} />
                    <circle className="pm-core" r={4.1} />
                  </g>
                </g>
              ))}
              {/* The lit district again, on top of its neighbors. A layer of its own: moving the dot
                  itself to the end would re-insert dots and restart their landing. */}
              {lit && !flying && (
                <g key={lit.name} transform={put(spots[litAt])} aria-hidden="true">
                  <g className="pm-big">
                    <circle className="pm-rim" r={8.8} />
                    <circle className="pm-core" r={7.2} />
                  </g>
                </g>
              )}
            </svg>
            {tip && tipShows && (
              <p
                className="pm-tip"
                aria-hidden="true"
                data-below={tip.below ? "" : undefined}
                data-side={tx > 0.8 ? "left" : tx < 0.2 || byBack ? "right" : undefined}
                style={{ left: `${tx * 100}%`, top: `${ty * 100}%` }}
                key={tip.name}
              >
                <b>{tip.name}</b>
                <span>{tip.line}</span>
              </p>
            )}
            {current && (
              <button type="button" className="pm-back" onClick={() => open(null)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
                {w.back}
              </button>
            )}
          </div>

          <div className="pm-side">
            <label className="pm-find">
              <span className="pm-find-l">{w.search}</span>
              <span className="pm-find-box">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="11" cy="11" r="6.5" />
                  <path d="M16 16l4.5 4.5" />
                </svg>
                <input
                  type="search"
                  value={query}
                  placeholder={w["search hint"]}
                  autoComplete="off"
                  aria-controls="pm-list"
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && results[0]) {
                      open(results[0].state, results[0].name);
                      refocus.current = true;
                      setQuery("");
                    }
                  }}
                />
              </span>
            </label>

            <div ref={list} id="pm-list" className="pm-list" aria-live="polite" tabIndex={-1}>
              {query ? (
                results.length ? (
                  <ul key="found">
                    {results.map((d) => (
                      <li key={d.name}>
                        <button
                          type="button"
                          className="pm-row"
                          onPointerEnter={() => setHover(d.name)}
                          onPointerLeave={() => setHover(null)}
                          onFocus={() => setHover(d.name)}
                          onBlur={() => setHover(null)}
                          onClick={() => {
                            open(d.state, d.name);
                            setQuery("");
                          }}
                        >
                          <span>{d.name}</span>
                          <small>{d.state}</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="pm-none">
                    <a href="#call">{w.none}</a>
                  </p>
                )
              ) : current ? (
                <div key={current.code} className="pm-in">
                  <p className="pm-head">
                    <b>{current.name}</b>
                    <span>{count(current.districts.length)}</span>
                  </p>
                  <ul>
                    {current.districts.map((d, i) => (
                      <li key={d.name} style={{ "--i": i } as CSSProperties}>
                        <button
                          type="button"
                          className="pm-row"
                          data-on={shown === d.name ? "" : undefined}
                          aria-pressed={pin === d.name}
                          onPointerEnter={() => setHover(d.name)}
                          onPointerLeave={() => setHover(null)}
                          onFocus={() => setHover(d.name)}
                          onBlur={() => setHover(null)}
                          onClick={() => setPin(pin === d.name ? null : d.name)}
                        >
                          <span>{d.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div key="all" className="pm-in">
                  <p className="pm-head">
                    <b>{w.all}</b>
                    <span>{count(PARTNER_TOTAL)}</span>
                  </p>
                  <ul className="pm-states">
                    {STATES.map((s, i) => (
                      <li key={s.code} style={{ "--i": i } as CSSProperties}>
                        <button
                          type="button"
                          className="pm-row"
                          data-on={(lit?.state ?? pointed?.code) === s.code ? "" : undefined}
                          onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(s.code)}
                          onPointerLeave={() => setPeek(null)}
                          onFocus={(e) => e.target.matches(":focus-visible") && setPeek(s.code)}
                          onBlur={() => setPeek(null)}
                          onClick={() => open(s.code)}
                        >
                          <span>{s.name}</span>
                          <b className="num">{s.districts.length}</b>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
