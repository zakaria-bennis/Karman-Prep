"use client";

// Every student at a glance (founder, 2026-12-17, mockup 1): the website's picture of the school and
// tutor portals, built as part of the page. A row of figures that also filter, then a wall of small
// pieces of glass, one a student: the name, a two-week practice line in the parent line's language
// (the ground is a day with no practice), and what the portal itself says about them. The small line
// takes the color of that word, so a tile never says one thing in words and another in color: green
// on track, red stuck, grey quiet (coordinator, 2026-12-17). The words are the portals' own: the
// school's groups (On track, Stuck, Quiet: needOf, bits.tsx STATUS) and the tutor's roster
// (Predicted, On track or Quiet: rules.ts SLIP_WORDS). The tutor's roster lists the last day in a
// column headed "Last on"; a tile has no columns, so it says it as the school does ("Practiced
// today"). Every student is made up (sample.ts).
// While the wall is in view, now and then a student who has not practiced today starts, and the wall
// takes it in; under reduced motion, or with the painting held still, it stays as it is.
//   A figure is also a filter that moves nothing (coordinator, 2026-12-17: nothing jumps or changes
// size): every tile keeps its place, the ones it names stay as they are and the rest fade back, and a
// screen reader is told the same by hiding the faded ones. Pressing it again, or All, brings everyone
// back. On a phone the wall shows twelve until asked for all, and those twelve always hold every
// student a figure singles out (stuck, quiet, slipping), so a press always has someone to show.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { practice, rosterOf, type RosterStudent } from "./sample";

const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  !!document.getElementById("ks")?.classList.contains("still-motion");

type Kind = "school" | "tutor";
/** Tiles a phone shows before "Show all". */
const PHONE = 12;
type Filter = { key: string; label: string; keep: (s: RosterStudent) => boolean };

/** Days since the last practice, as both portals write them (tutorData.tsx ago; the school writes
 *  "Practiced today", in lower case, agoIn in school/_portal/dates.ts). */
const ago = (days: number) =>
  days <= 0
    ? "Today"
    : days === 1
      ? "Yesterday"
      : days < 14
        ? `${days} days ago`
        : `${Math.round(days / 7)} weeks ago`;
const agoIn = (days: number) => (days <= 1 ? ago(days).toLowerCase() : ago(days));

/** A student's place in the school's groups (lib/school/insights.ts needOf): stuck first, then no
 *  practice for seven days, then on track. */
const need = (s: RosterStudent) => (s.stuck ? "Stuck" : s.since > 7 ? "Quiet" : "On track");
/** The tutor's slip (rules.ts slipOf): only quiet can be read from practice alone. The word is the
 *  tutor portal's own (SLIP_WORDS.quiet, held equal in sample.test.ts), written here so the page does
 *  not load the portal's rules and prices. */
export const TUTOR_QUIET = "Quiet";
const slip = (s: RosterStudent) => (s.since > 5 ? TUTOR_QUIET : "On track");

/** The small line's color, from the tile's word: green on track, grey quiet, red for the rest (stuck,
 *  or a tutor's slipping). */
export const toneOf = (word: string) =>
  word === "On track" ? "up" : word === "Quiet" ? "rest" : "down";

const FILTERS: Record<Kind, Filter[]> = {
  school: [
    { key: "all", label: "All", keep: () => true },
    { key: "on", label: "On track", keep: (s) => need(s) === "On track" },
    { key: "stuck", label: "Stuck", keep: (s) => need(s) === "Stuck" },
    { key: "quiet", label: "Quiet", keep: (s) => need(s) === "Quiet" },
  ],
  tutor: [
    { key: "all", label: "All", keep: () => true },
    { key: "slipping", label: "Slipping", keep: (s) => slip(s) !== "On track" },
    { key: "private", label: "Private", keep: (s) => s.group === "Private" },
    { key: "class", label: "Class", keep: (s) => s.group === "Class" },
  ],
};

/** The two weeks as a small line: one scale for the whole wall, so a long day looks long anywhere. */
function Mini({ s }: { s: RosterStudent }) {
  const w = 180;
  const h = 34;
  const top = 75;
  const pad = 3;
  const floor = h - 2;
  const gap = (w - pad * 2) / 13;
  const dx = Math.min(gap * 0.24, 4);
  const x = (i: number) => pad + i * gap;
  const y = (m: number) => pad + (1 - Math.min(m, top) / top) * (floor - pad);
  // a day with no practice rests on the ground for a moment, so it reads as a day, not a dip
  const pts: [number, number, boolean][] = [];
  s.days.forEach((m, i) => {
    if (m === 0) {
      if (i > 0) pts.push([x(i) - dx, floor, true]);
      pts.push([x(i) + (i < 13 ? dx : 0), floor, true]);
    } else pts.push([x(i), y(m), false]);
  });
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
  const area = `${line}L${pts[pts.length - 1][0].toFixed(1)} ${floor}L${pts[0][0].toFixed(1)} ${floor}Z`;
  let rest = "";
  for (let i = 0; i < pts.length - 1; i++)
    if (pts[i][2] && pts[i + 1][2])
      rest += `M${pts[i][0].toFixed(1)} ${floor}L${pts[i + 1][0].toFixed(1)} ${floor}`;
  return (
    <svg
      className="kpw-mini"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path className="kpw-mini-ground" d={`M${pad} ${floor}H${w - pad}`} />
      <path className="kpw-mini-area" d={area} />
      <path className="kpw-mini-line" d={line} />
      <path className="kpw-mini-rest" d={rest} />
    </svg>
  );
}

export default function Roster({
  kind,
  count,
  groups,
  seed,
  showAll,
  heading,
  sample,
  children,
}: {
  kind: Kind;
  count: number;
  groups: readonly string[];
  seed: number;
  /** "Show all {n}", for the phone's button. */
  showAll: string;
  /** The section's own small heading, over the figures. */
  heading: string;
  /** "A sample school. Every name and number here is made up." */
  sample: string;
  /** What the section says first, beside the figures (the page's h2 and its rows). */
  children: ReactNode;
}) {
  const [list, setList] = useState(() =>
    rosterOf(count, groups, seed).sort((a, b) =>
      a.group === b.group
        ? a.name.localeCompare(b.name)
        : groups.indexOf(a.group) - groups.indexOf(b.group)
    )
  );
  const [filter, setFilter] = useState("all");
  const [cut, setCut] = useState(true);
  const [lit, setLit] = useState<number | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const filters = FILTERS[kind];

  // the afternoon goes on: a student who has not practiced yet starts, or one who has adds a little
  const now = useRef(list);
  now.current = list;
  useEffect(() => {
    if (still() || !host.current) return;
    let seen = false;
    const watch = new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.15 });
    watch.observe(host.current);
    let n = 0;
    const t = setInterval(
      () => {
        if (!seen || document.hidden) return;
        n++;
        const all = now.current;
        const waiting = all.filter((s) => s.since > 0 && s.since <= 2);
        const going = all.filter((s) => s.since === 0);
        const pool = waiting.length && n % 3 ? waiting : going;
        if (!pool.length) return;
        const one = pool[(n * 7) % pool.length];
        const minutes = one.since ? 9 + (n % 12) : 4 + (n % 8);
        setList(all.map((s) => (s.id === one.id ? practice(s, minutes) : s)));
        setLit(one.id);
      },
      kind === "school" ? 1600 : 2000
    );
    return () => {
      clearInterval(t);
      watch.disconnect();
    };
  }, [kind]);

  const keep = filters.find((f) => f.key === filter)!.keep;
  const wordOf = (s: RosterStudent) => (kind === "school" ? need(s) : slip(s));
  // the phone's twelve: everyone singled out, then the rest in the wall's order
  const flagged = list.filter((s) => wordOf(s) !== "On track");
  const phone = new Set([
    ...flagged.map((s) => s.id),
    ...list
      .filter((s) => wordOf(s) === "On track")
      .slice(0, Math.max(0, PHONE - flagged.length))
      .map((s) => s.id),
  ]);
  return (
    <div className="kpw kpw-roster" ref={host} data-kind={kind}>
      <div className="kpw-top">
        {children}
        <div className="kpw-side">
          <h3 className="pg-h3">{heading}</h3>
          <div className="kpw-glass kpw-figbox">
            <div className="kpw-figs" role="group" aria-label={heading}>
              {filters.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={filter === f.key}
                  onClick={() => setFilter(filter === f.key ? "all" : f.key)}
                >
                  <b className="num">{list.filter(f.keep).length}</b>
                  <span>{f.label}</span>
                </button>
              ))}
            </div>
            <p className="kpw-sample">{sample}</p>
          </div>
        </div>
      </div>
      <ul className="kpw-wall" data-cut={cut || undefined}>
        {list.map((s) => {
          const word = wordOf(s);
          const out = !keep(s);
          return (
            <li
              key={s.id}
              className="kpw-tile kpw-glass"
              aria-hidden={out || undefined}
              data-dim={out || undefined}
              data-later={!phone.has(s.id) || undefined}
              data-lit={lit === s.id || undefined}
              data-way={toneOf(word)}
              onAnimationEnd={() => setLit(null)}
            >
              <p className="kpw-t1">
                <b>{s.name}</b>
                {kind === "tutor" ? (
                  <span className="kpw-pred num" title="Predicted">
                    {s.predicted}
                  </span>
                ) : (
                  <span className="kpw-pill" data-tone={word}>
                    {word}
                  </span>
                )}
              </p>
              <Mini s={s} />
              <p className="kpw-t3">
                <span>
                  {(kind === "school" && s.stuck) || (
                    <>
                      {/* a phone's tile has room for the day alone, as the tutor's roster writes it */}
                      <span className="kpw-long">Practiced {agoIn(s.since)}</span>
                      <span className="kpw-short">{ago(s.since)}</span>
                    </>
                  )}
                </span>
                {kind === "tutor" ? (
                  <span className="kpw-pill" data-tone={word}>
                    {word}
                  </span>
                ) : (
                  <>
                    <span className="kpw-group">{s.group}</span>
                    {/* on a phone the word moves down here, so the name has the top line */}
                    <span className="kpw-pill kpw-low" data-tone={word}>
                      {word}
                    </span>
                  </>
                )}
              </p>
            </li>
          );
        })}
      </ul>
      {cut && list.length > PHONE && (
        <button type="button" className="kpw-all kpw-glass" onClick={() => setCut(false)}>
          {showAll.replace("{n}", String(list.length))}
        </button>
      )}
    </div>
  );
}
