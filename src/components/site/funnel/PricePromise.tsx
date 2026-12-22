"use client";

// The price beside the promise: the live home page's guarantee section (Guarantee.tsx) with the plans and
// their prices put into it. The family slides to its latest SAT score and picks a plan; the score line shows
// how far we promise to take it, the stamp comes down again with that number, and the three outcomes are
// told in that plan's own points and money. Nothing is hidden behind a choice: every plan, its price and
// what it promises from that score are in the list the whole time.
//   The stamp, the pictures, the signature and their arrival are the live section's own.
//   `prices` off (founder, 2026-12-22: "give more first before I even show that I want money"): the same list
// and promises without a dollar in them, and a link to the Pricing page in the prices' place.
// Words and numbers arrive as props (deals.ts, the page's words.ts). Every state keeps the same height.
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { OutcomePic, Signature, StampFace } from "@/components/site/home/Guarantee";
import { fill, promisedFrom, type Deal, type DealId } from "./promised";

/** How long after the stamp starts to fall it hits the page (Guarantee.tsx). */
const IMPACT_MS = 390;
/** The score line, and the scores a family can slide to. */
const LOW = 800;
const TOP = 1600;
const HIGHEST = 1550;
const STEP = 10;

type Three = readonly (readonly [string, string])[];

export interface DealWords {
  plans: string;
  what: Record<DealId, string>;
  proUnit: string;
  points: string;
  higher: string;
  /** The stamp when the promise is only that the score rises: no money comes back for that one. */
  stampRises: string;
  stampRisesRing: string;
  rises: string;
  none: string;
  more: string;
  sliderSay: string;
  points3: Three;
  /** The same three with no price in them. */
  plain3: Three;
  pro3: Three;
  rises3: Three;
  days: { done: number; of: number };
}

/** The days Pro's guarantee asks for, as the ring the portal counts them on. */
function Days({ done, of }: { done: number; of: number }) {
  return (
    <svg className="gua-pic fn-days" viewBox="0 0 72 56" aria-hidden="true">
      <circle className="all" cx="36" cy="28" r="23" />
      <circle
        className="done"
        cx="36"
        cy="28"
        r="23"
        pathLength={of}
        strokeDasharray={`${done} ${of}`}
      />
      <text x="36" y="34">
        {done}
      </text>
    </svg>
  );
}

export default function PricePromise({
  deals,
  line,
  ask,
  signed,
  stamp,
  words: w,
  first,
  from,
  action,
  link,
  prices,
}: {
  deals: Deal[];
  /** The section's one sentence. */
  line: string;
  /** "Their latest SAT score" */
  ask: string;
  /** What the signature says, for screen readers. */
  signed: string;
  stamp: { unit: string; ring: string };
  words: DealWords;
  /** The plan and the score it opens on. */
  first: DealId;
  from: number;
  /** The page's main button, with its note. */
  action: ReactNode;
  /** The full guarantee. */
  link: ReactNode;
  /** Each plan's price in the list, or else the link to them. */
  prices: { show: true } | { show: false; label: string; href: string };
}) {
  const [start, setStart] = useState(from);
  const [id, setId] = useState<DealId>(first);
  /** Counts the stamp's landings after its first. */
  const [hits, setHits] = useState(0);
  const host = useRef<HTMLDivElement>(null);

  const at = Math.max(
    0,
    deals.findIndex((d) => d.id === id)
  );
  const deal = deals[at];
  const promise = promisedFrom(deal, start);
  const gain = promise.kind === "points" ? promise.gain : 0;
  const goal = promise.kind === "points" ? String(start + gain) : w.higher;

  /* a plan with nothing promised from this score cannot be the one the guarantee is told for */
  const move = (nextStart: number, nextId: DealId) => {
    const s = Math.min(HIGHEST, Math.max(LOW, nextStart));
    const open = deals.find((d) => d.id === nextId && promisedFrom(d, s).kind !== "none");
    const next = open ?? deals.find((d) => promisedFrom(d, s).kind !== "none") ?? deal;
    const was = promisedFrom(deal, start);
    const now = promisedFrom(next, s);
    const same =
      was.kind === now.kind &&
      (was.kind !== "points" || (now.kind === "points" && was.gain === now.gain));
    setStart(s);
    setId(next.id);
    if (!same) setHits((n) => n + 1);
  };

  /* the headline jolts each time the stamp lands */
  const landed = (e: React.AnimationEvent<HTMLDivElement>) => {
    if (!e.animationName.startsWith("gua-stamp")) return;
    const section = host.current?.closest(".offer");
    setTimeout(() => {
      if (!section) return;
      section.classList.remove("hit");
      void (section as HTMLElement).offsetWidth;
      section.classList.add("hit");
    }, IMPACT_MS);
  };

  const slots = {
    gain,
    half: gain / 2,
    last: gain - STEP,
    halfPrice: deal.halfPrice,
    price: deal.price,
  };
  const three =
    promise.kind === "rises"
      ? w.rises3
      : deal.id === "pro"
        ? w.pro3
        : prices.show
          ? w.points3
          : w.plain3;
  /* each outcome's picture: the live section's three; Pro asks for days instead of splitting a price, and
     a promise with no points in it has no target to draw */
  const pic = (k: number) => {
    if (promise.kind === "rises") return null;
    if (deal.id !== "pro") return <OutcomePic k={k} />;
    return k === 0 ? <OutcomePic k={0} /> : k === 1 ? <OutcomePic k={2} /> : <Days {...w.days} />;
  };
  const place = (score: number) => (Math.min(TOP, score) - LOW) / (TOP - LOW);

  return (
    <div className="gua rv fn-deal" ref={host}>
      <p className="gua-line">{line}</p>
      <div
        className="gua-stamp"
        key={hits}
        data-again={hits ? "" : undefined}
        aria-hidden="true"
        onAnimationStart={landed}
      >
        <StampFace
          stamp={promise.kind === "points" ? `+${gain}` : w.stampRises}
          unit={promise.kind === "points" ? stamp.unit : ""}
          ring={promise.kind === "points" ? stamp.ring : w.stampRisesRing}
        />
      </div>

      <div className="fn-side">
        <div className="fn-score">
          <label htmlFor="fn-start">{ask}</label>
          <p className="fn-from num" aria-hidden="true">
            {start}
            <Arrow />
            <span>{goal}</span>
          </p>
          <div
            className="fn-line2"
            style={{ "--a": place(start), "--b": place(start + gain) } as CSSProperties}
          >
            <i className="fn-track" aria-hidden="true">
              <i className="now" />
              <i className="then" />
            </i>
            <input
              id="fn-start"
              type="range"
              min={LOW}
              max={TOP}
              step={STEP}
              value={start}
              aria-valuetext={fill(w.sliderSay, { start, plan: deal.name, goal })}
              onChange={(e) => move(Number(e.target.value), id)}
            />
          </div>
        </div>

        <div
          className="fn-plans"
          data-bare={prices.show ? undefined : ""}
          role="radiogroup"
          aria-label={w.plans}
          style={{ "--n": deals.length, "--at": at } as CSSProperties}
        >
          {deals.map((d, i) => {
            const p = promisedFrom(d, start);
            const none = p.kind === "none";
            return (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={i === at}
                aria-disabled={none || undefined}
                style={{ "--i": i } as CSSProperties}
                onClick={() => !none && move(start, d.id)}
              >
                <span className="who">
                  <b>{d.name}</b>
                  <small>{w.what[d.id]}</small>
                </span>
                <span
                  className="gain num"
                  data-kind={p.kind}
                  key={p.kind === "points" ? p.gain : p.kind}
                >
                  {p.kind === "points" ? `+${p.gain}` : none ? w.none : w.rises}
                  {p.kind === "points" ? <i> {w.points}</i> : null}
                </span>
                {prices.show ? (
                  <span className="cost">
                    <b className="num">{d.price}</b>
                    {d.id === "pro" ? <small>{w.proUnit}</small> : null}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <ul className="gua-cards">
        {three.map(([name, text], i) => (
          <li key={i} style={{ "--k": i } as CSSProperties} data-plain={pic(i) ? undefined : ""}>
            {pic(i)}
            <b>{name}</b>
            <span>{fill(text, slots)}</span>
          </li>
        ))}
      </ul>

      <div className="fn-close">
        {action}
        <p className="fn-links">
          <a className="lk" href={prices.show ? deal.href : prices.href}>
            {prices.show ? fill(w.more, { plan: deal.name }) : prices.label}
            <Arrow />
          </a>
          {link}
        </p>
        <Signature name={signed} />
      </div>
    </div>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2.500 8h11M9 3.500 13.500 8 9 12.500" />
    </svg>
  );
}
