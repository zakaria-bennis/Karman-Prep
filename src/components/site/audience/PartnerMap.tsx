"use client";
// The partner map on /schools (founder, 2026-12-16): all 65 partner districts at the towns they
// serve. The outline traces in and the dots land west to east; then, while nobody is touching it,
// the map shows one district after another. Pick a state (on the map or in the list) and the map
// flies in so every district in it has room; hover, tap or search a district to see its name.
// Reduced motion: no tour, and the map jumps instead of flying. Words: site-copy.ts section 105.
import { geoAlbersUsa } from "d3";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  findDistricts,
  PARTNER_DISTRICTS,
  PARTNER_TOTAL,
  partnerStates,
  type PartnerDistrict,
} from "@/data/partners/partner-districts";
import {
  US_NATION,
  US_SCALE,
  US_STATES,
  US_TRANSLATE,
  US_VIEWBOX,
} from "@/data/partners/us-states";
import CountUp from "@/components/site/CountUp";
import type { CopySection } from "@/lib/marketing/site-copy";
import { box, fitBox, lerpBox, pathBox, roomAbove, type Box } from "./partner-map-geo";

const W = US_VIEWBOX.w;
const H = US_VIEWBOX.h;
const WHOLE: Box = { x: 0, y: 0, w: W, h: H };
const STATES = partnerStates();
const project = geoAlbersUsa().scale(US_SCALE).translate(US_TRANSLATE);

interface Dot extends PartnerDistrict {
  x: number;
  y: number;
  /** Its state's place west to east, for the landing wave. */
  wave: number;
  /** Its place in the tour. */
  turn: number;
}

/** Each district projected onto the map, with its landing wave and its turn in the tour. */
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
  return PARTNER_DISTRICTS.map((d) => {
    const [x, y] = project([d.lon, d.lat]) ?? [0, 0];
    return { ...d, x, y, wave: west.indexOf(d.state), turn: tour.indexOf(d.name) };
  });
}
const DOTS = placeDots();
/** A state's place in the wave that colors them, west to east. */
const west = (code: string) => DOTS.find((d) => d.state === code)?.wave ?? 0;
const TOUR = [...DOTS].sort((a, b) => a.turn - b.turn);

/** Where the map flies for a state: around its districts, or the whole state when it has one. */
function stateView(code: string): Box {
  const ds = DOTS.filter((d) => d.state === code);
  const to =
    ds.length < 2
      ? fitBox(pathBox(US_STATES[code]), W / H, 0.2, 60)
      : fitBox(box(ds.map((d) => [d.x, d.y])), W / H, 0.28, 22);
  // On a phone the "Back" button takes the top quarter of the small map: no dot may land under it.
  return window.matchMedia("(max-width: 560px)").matches ? roomAbove(to, 0.2) : to;
}

/** Whether a dot is on the part of the map that shows: a name waits for its dot while the map flies. */
const inView = (d: Dot, v: Box) => d.x >= v.x && d.x <= v.x + v.w && d.y >= v.y && d.y <= v.y + v.h;

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function PartnerMap({ w }: { /** site-copy.ts section 105 */ w: CopySection }) {
  const [view, setView] = useState<Box>(WHOLE);
  const [state, setState] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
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
  const card = useRef<HTMLDivElement>(null);
  const flight = useRef(0);
  const viewNow = useRef(view);
  viewNow.current = view;

  const fly = useCallback((to: Box) => {
    cancelAnimationFrame(flight.current);
    const from = viewNow.current;
    if (reduced()) return setView(to);
    const t0 = performance.now();
    const ms = 900;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      // ease in and out, so the flight leaves gently and lands softly
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      setView(p < 1 ? lerpBox(from, to, e) : to);
      if (p < 1) flight.current = requestAnimationFrame(step);
    };
    flight.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => () => cancelAnimationFrame(flight.current), []);

  const open = useCallback(
    (code: string | null, district: string | null = null) => {
      setState(code);
      setPin(district);
      setTour(null);
      loadFine();
      fly(code ? stateView(code) : WHOLE);
    },
    [fly, loadFine]
  );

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
  const idle = !state && !hover && !pin && !query && !busy;
  useEffect(() => {
    if (!idle || reduced()) return setTour(null);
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
  }, [idle]);

  const results = useMemo(() => findDistricts(query).slice(0, 8), [query]);
  const shown = hover ?? pin ?? (tour !== null ? TOUR[tour].name : null);
  const lit = DOTS.find((d) => d.name === shown) ?? null;
  const current = STATES.find((s) => s.code === state) ?? null;
  const k = W / view.w; // how far in the map has flown
  const r = (4.6 + Math.min(1, (k - 1) / 4) * 2.4) / k; // dots keep their size on screen
  const count = (n: number) => `${n} ${n === 1 ? w.one : w.many}`;
  const states = STATES.length;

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
          data-near={k > 1.02 ? "" : undefined}
          onPointerEnter={() => {
            setBusy(true);
            loadFine();
          }}
          onPointerLeave={() => {
            setBusy(false);
            setHover(null);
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
              className="pm-map"
              viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
              role="img"
              aria-labelledby="pm-title"
            >
              <title id="pm-title">{`A map of the United States with Karman's ${PARTNER_TOTAL} partner districts marked`}</title>
              <path className="pm-land" d={US_NATION} pathLength={1} />
              {Object.entries(US_STATES).map(([code, d]) => {
                const on = STATES.some((s) => s.code === code);
                return (
                  <path
                    key={code}
                    className="pm-st"
                    data-state={code}
                    d={(k > 1.5 && fine?.[code]) || d}
                    data-on={on ? "" : undefined}
                    data-here={code === state ? "" : undefined}
                    data-lit={lit?.state === code && !state ? "" : undefined}
                    style={on ? ({ "--w": west(code) } as CSSProperties) : undefined}
                    onClick={on && code !== state ? () => open(code) : undefined}
                  />
                );
              })}
              {DOTS.map((d) => (
                // The place sits on an outer group: the landing animation moves the inner one,
                // and a CSS transform there would otherwise replace the translate.
                <g key={d.name} transform={`translate(${d.x.toFixed(2)} ${d.y.toFixed(2)})`}>
                  <g
                    className="pm-dot"
                    data-dim={state && d.state !== state ? "" : undefined}
                    style={{ "--w": d.wave, "--j": d.turn % 6 } as CSSProperties}
                    onPointerEnter={() => setHover(d.name)}
                    onPointerLeave={() => setHover(null)}
                    onClick={() => (state === d.state ? setPin(d.name) : open(d.state, d.name))}
                  >
                    <circle className="pm-hit" r={r * 2.4} />
                    <circle className="pm-core" r={r} strokeWidth={r * 0.36} />
                  </g>
                </g>
              ))}
              {/* The lit district again, on top of its neighbours. A layer of its own: moving the dot
                  itself to the end would re-insert dots and restart their landing. */}
              {lit && (
                <g
                  className="pm-on"
                  key={lit.name}
                  transform={`translate(${lit.x.toFixed(2)} ${lit.y.toFixed(2)})`}
                  aria-hidden="true"
                >
                  <circle className="pm-ring" r={r * 2.6} />
                  <circle className="pm-core" r={r * 1.45} strokeWidth={r * 0.4} />
                </g>
              )}
            </svg>
            {lit && inView(lit, view) && (
              <p
                className="pm-tip"
                aria-hidden="true"
                data-below={(lit.y - view.y) / view.h < 0.12 ? "" : undefined}
                data-side={
                  (lit.x - view.x) / view.w > 0.8
                    ? "left"
                    : (lit.x - view.x) / view.w < 0.2
                      ? "right"
                      : undefined
                }
                style={
                  {
                    left: `${((lit.x - view.x) / view.w) * 100}%`,
                    top: `${((lit.y - view.y) / view.h) * 100}%`,
                  } as CSSProperties
                }
                key={lit.name}
              >
                <b>{lit.name}</b>
                <span>{STATES.find((s) => s.code === lit.state)?.name}</span>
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
                      setQuery("");
                    }
                  }}
                />
              </span>
            </label>

            <div id="pm-list" className="pm-list" aria-live="polite">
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
                          data-state={d.state}
                          data-on={pin === d.name ? "" : undefined}
                          aria-pressed={pin === d.name}
                          onPointerEnter={() => setHover(d.name)}
                          onPointerLeave={() => setHover(null)}
                          onFocus={() => setHover(d.name)}
                          onBlur={() => setHover(null)}
                          onClick={() => setPin(pin === d.name ? null : d.name)}
                        >
                          <i aria-hidden="true" />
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
                          data-state={s.code}
                          data-on={lit?.state === s.code ? "" : undefined}
                          onClick={() => open(s.code)}
                        >
                          <i aria-hidden="true" />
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
