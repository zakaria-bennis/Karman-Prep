"use client";

// One real question the visitor answers on the page, on the quiz's own two panes of glass: the question in
// the middle, then, once a choice is pressed, it slides aside and the explanation comes in from the right,
// as in the portal. The letter they picked then flies to the three places an answer goes on Karman: the
// next Daily 10, the tutor and the parent's report, and each of them says what it does with that answer.
// The question is made up for this page (the page's words.ts); nothing is sent or kept.
//   On a phone the two panes share one place, so the page never changes height: the explanation slides over
// the question, and a button on each goes back and forth. The three places fill in as they are scrolled to.
//   Held still (reduced motion, or the footer's button): everything is simply there, nothing flies.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { fill } from "./promised";

export interface TryWords {
  skill: string;
  question: string;
  choices: { letter: string; text: string }[];
  answer: string;
  bars: { name: string; price: number }[];
  right: string;
  wrong: string;
  steps: string[];
  why: Record<string, string>;
  whyLabel: string;
  explanation: string;
  toExplanation: string;
  toQuestion: string;
  daily: { title: string; before: string; wrong: string; right: string };
  tutor: { title: string; before: string; wrong: string; right: string };
  parent: { title: string; before: string; after: string; none: string; score: string };
  with: string;
}

/** On a phone, how long the marked answer is looked at before the explanation slides over it. */
const LOOK_MS = 1100;
/** When the first letter takes off, how long one flight is, and the gap between two. */
const FLY_AT = 620;
const FLY_MS = 720;
const FLY_GAP = 170;
/** The first math question of a Daily 10 (five reading, then five math, weak skills first:
 *  src/lib/daily-ten/select.ts). */
const DOT = 5;
const DOTS = 10;
const PLACES = 3;

const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  !!document.getElementById("ks")?.classList.contains("still-motion");

/** Three prices as three bars from one line, with a dashed line where the first one ended. */
function Bars({ bars }: { bars: TryWords["bars"] }) {
  const LEFT = 92;
  const PER = 2;
  const first = bars[0].price;
  return (
    <svg className="fn-bars" viewBox="0 0 344 112" aria-hidden="true">
      {bars.map((b, i) => (
        <g key={b.name} transform={`translate(0 ${6 + i * 36})`}>
          <text x="0" y="18">
            {b.name}
          </text>
          <rect
            className="bar"
            data-last={i === bars.length - 1 || undefined}
            style={{ "--k": i } as CSSProperties}
            x={LEFT}
            y="0"
            width={b.price * PER}
            height="26"
            rx="5"
          />
          <text className="cost" x={LEFT + 10} y="18">
            ${b.price}
          </text>
        </g>
      ))}
      <path className="was" d={`M${LEFT + first * PER} 0V112`} />
    </svg>
  );
}

export default function TryOne({
  words: w,
  action,
}: {
  words: TryWords;
  /** The page's main button, once they have seen what an answer does. */
  action: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  /** Phones: which of the two panes is showing. */
  const [view, setView] = useState<"question" | "explanation">("question");
  /** The places the answer has reached. */
  const [landed, setLanded] = useState<boolean[]>(() => Array(PLACES).fill(false));
  const right = picked === w.answer;
  const land = (i: number) => setLanded((was) => was.map((x, k) => x || k === i));

  /* phones: a moment on the marked answer, then the explanation */
  useEffect(() => {
    if (!picked) return;
    const id = setTimeout(() => setView("explanation"), still() ? 0 : LOOK_MS);
    return () => clearTimeout(id);
  }, [picked]);

  /* phones: the pane that slid away takes the keyboard's place with it, so hand it to the one that came */
  useEffect(() => {
    if (!picked) return;
    const turns = [...(root.current?.querySelectorAll<HTMLElement>(".fn-turn") ?? [])];
    const next = turns[view === "explanation" ? 1 : 0];
    const held = document.activeElement;
    if (next?.offsetParent && held && held !== next && root.current?.contains(held))
      next.focus({ preventScroll: true });
  }, [picked, view]);

  /* the letter flies to each place that is on screen; a place further down fills in when it is reached */
  useEffect(() => {
    const host = root.current;
    if (!picked || !host) return;
    const places = [...host.querySelectorAll<HTMLElement>(".fn-place")];
    const timers: ReturnType<typeof setTimeout>[] = [];
    const flights: HTMLElement[] = [];
    const quiet = still();
    let turn = 0;
    /* measured as it takes off: the question has moved aside by then */
    const fly = (place: HTMLElement, i: number) => {
      const from = host.querySelector(".fn-choice[data-picked] .fn-letter");
      const to = place.querySelector(".fn-spot");
      const a = from?.getBoundingClientRect();
      const b = to?.getBoundingClientRect();
      const box = host.getBoundingClientRect();
      /* a letter that is off the screen has nowhere to fly from */
      if (!a || !b || a.width === 0 || a.bottom < 0 || a.right < 0) return land(i);
      const el = document.createElement("span");
      el.className = "fn-fly";
      el.dataset.right = String(picked === w.answer);
      el.textContent = picked;
      el.style.left = `${a.left - box.left}px`;
      el.style.top = `${a.top - box.top}px`;
      host.append(el);
      flights.push(el);
      const x = b.left + b.width / 2 - (a.left + a.width / 2);
      const y = b.top + b.height / 2 - (a.top + a.height / 2);
      const go = el.animate(
        [
          { transform: "translate(0, 0) scale(1)", easing: "cubic-bezier(.3,0,.5,1)" },
          {
            transform: `translate(${x * 0.42}px, ${Math.min(0, y * 0.1) - 34}px) scale(1.18)`,
            offset: 0.42,
            easing: "cubic-bezier(.5,0,.3,1)",
          },
          { transform: `translate(${x}px, ${y}px) scale(.86)` },
        ],
        { duration: FLY_MS, fill: "both" }
      );
      go.onfinish = () => {
        el.remove();
        land(i);
      };
    };
    const seen = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          seen.unobserve(e.target);
          const i = places.indexOf(e.target as HTMLElement);
          if (quiet) land(i);
          else
            timers.push(
              setTimeout(() => fly(e.target as HTMLElement, i), FLY_AT + FLY_GAP * turn++)
            );
        }),
      { threshold: 0.6 }
    );
    places.forEach((p) => seen.observe(p));
    return () => {
      seen.disconnect();
      timers.forEach(clearTimeout);
      flights.forEach((el) => el.remove());
    };
  }, [picked, w.answer]);

  const why = picked ? (right ? "A" : picked) : "A";
  const said = { letter: picked ?? "", right: right ? 1 : 0 };
  /* what each place says: before an answer, after a wrong one, after a right one */
  const lines = (place: "daily" | "tutor") =>
    [w[place].before, w[place].wrong, w[place].right].map((x) => fill(x, said));
  const now = (i: number) => (landed[i] ? (right ? 2 : 1) : 0);

  return (
    <div
      className="fn-try"
      ref={root}
      data-done={picked ? "" : undefined}
      data-right={picked ? String(right) : undefined}
      data-view={view}
    >
      <div className="fn-panes">
        <div className="fn-pane fn-q fn-glass">
          <div className="fn-head">
            <b className="num">1</b>
            <span>{w.skill}</span>
            <button
              type="button"
              className="fn-turn"
              tabIndex={picked ? undefined : -1}
              onClick={() => setView("explanation")}
            >
              {w.toExplanation}
              <Chevron />
            </button>
          </div>
          <p className="fn-stem" id="fn-stem">
            {w.question}
          </p>
          <div className="fn-choices" role="group" aria-labelledby="fn-stem">
            {w.choices.map((c) => (
              <button
                key={c.letter}
                type="button"
                className="fn-choice"
                aria-disabled={picked ? true : undefined}
                aria-pressed={picked === c.letter}
                data-picked={picked === c.letter || undefined}
                data-mark={
                  picked
                    ? c.letter === w.answer
                      ? "right"
                      : c.letter === picked
                        ? "wrong"
                        : undefined
                    : undefined
                }
                onClick={() => !picked && setPicked(c.letter)}
              >
                <i className="fn-letter">{c.letter}</i>
                <span>{c.text}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="fn-pane fn-x fn-glass" aria-hidden={picked ? undefined : true}>
          <div className="fn-head">
            <button
              type="button"
              className="fn-turn fn-back"
              tabIndex={picked ? undefined : -1}
              onClick={() => setView("question")}
            >
              <Chevron />
              {w.toQuestion}
            </button>
            <h3>{w.explanation}</h3>
          </div>
          <p className="fn-says" role="status">
            {picked ? (right ? w.right : w.wrong) : w.right}
          </p>
          <Bars bars={w.bars} />
          <ol className="fn-steps">
            {w.steps.map((s, i) => (
              <li key={s} style={{ "--k": i } as CSSProperties}>
                {s}
              </li>
            ))}
          </ol>
          <Swap
            className="fn-why"
            at={Object.keys(w.why).indexOf(why)}
            all={Object.entries(w.why).map(([letter, reason]) => (
              <>
                <b>{fill(w.whyLabel, { letter })}</b> {reason}
              </>
            ))}
          />
        </div>
      </div>

      <ul className="fn-places">
        <Place title={w.daily.title} lines={lines("daily")} at={now(0)}>
          <span className="fn-dots" aria-hidden="true">
            {Array.from({ length: DOTS }, (_, i) => (
              <i key={i} className={i === DOT ? "fn-spot" : undefined} />
            ))}
          </span>
        </Place>
        <Place title={w.tutor.title} lines={lines("tutor")} at={now(1)}>
          <span className="fn-seen" aria-hidden="true">
            <i className="fn-spot">{picked}</i>
            <span>{w.skill}</span>
          </span>
        </Place>
        <Place
          title={w.parent.title}
          lines={[w.parent.before, w.parent.after]}
          at={landed[2] ? 1 : 0}
        >
          <span className="fn-row" aria-hidden="true">
            <span>{w.skill}</span>
            <span className="fn-swap fn-spot">
              <small>{w.parent.none}</small>
              <b className="num">{fill(w.parent.score, said)}</b>
            </span>
          </span>
        </Place>
      </ul>
      <div className="fn-next">
        {action}
        <p className="fn-with">{w.with}</p>
      </div>
    </div>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 8 14" aria-hidden="true">
      <path d="m1.500 1.500 5 5.500-5 5.500" />
    </svg>
  );
}

/** Several sentences in one place, one of them showing. All of them keep their room from the start, so the
 *  page never changes height when the one showing changes. */
function Swap({ all, at, className = "" }: { all: ReactNode[]; at: number; className?: string }) {
  return (
    <div className={`fn-says-one ${className}`}>
      {all.map((x, i) => (
        <p key={i} data-was={i < at || undefined} aria-hidden={i === at ? undefined : true}>
          {x}
        </p>
      ))}
    </div>
  );
}

/** One place an answer goes: what happens there, then what happened with this one. */
function Place({
  title,
  lines,
  at,
  children,
}: {
  title: string;
  lines: string[];
  at: number;
  children: ReactNode;
}) {
  return (
    <li className="fn-place fn-glass" data-landed={at > 0 || undefined}>
      <h3>{title}</h3>
      <div className="fn-piece">{children}</div>
      <Swap all={lines} at={at} />
    </li>
  );
}
