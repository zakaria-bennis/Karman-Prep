"use client";
// What every activity's ending is made of (ActivityEnd.tsx), moved out of the old dev demo
// (founder, 2026-11-19): the portal's world and glass, the coin counter in the corner that the coins
// fly up into, the character with a face for the result, the one big button, and the small links after it.
import { useFocusTitle } from "@/components/learn/quiz-shell/focus-title";
import gsap from "gsap";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Coin } from "@/components/portal/Coin";
import { portalFontVars } from "@/components/portal/fonts";
import { QuizWorld } from "@/components/learn/quiz-shell/QuizWorld";
import { CoinBurst } from "@/components/quiz-flows/CoinBurst";
import type { Feeling } from "@/components/portal/karman/Karman";
import { prefersStill } from "@/lib/painting/motion";
// the animals, here before one cheers (drawnAnimal.tsx)
import "../DressedAnimal";
import { Buddy } from "../HomeworkBuddy";
import lib from "../library.module.css";
import shell from "../shell.module.css";
import p from "./endParts.module.css";

export type Tone = "perfect" | "strong" | "middle" | "tough";

/** How a result reads: every one right, three in four, half, or less. */
export function toneOf(share: number): Tone {
  return share >= 1 ? "perfect" : share >= 0.75 ? "strong" : share >= 0.5 ? "middle" : "tough";
}

/** The ring's color for how full it is: red, then orange, yellow and green as it fills, and gold
 *  only when it closes (every answer right). The whole ring is one color, moving as it fills. */
const STOPS: [number, [number, number, number]][] = [
  [0, [255, 75, 75]],
  [0.3, [255, 138, 42]],
  [0.55, [255, 201, 60]],
  [0.8, [47, 210, 122]],
  [0.97, [47, 210, 122]],
  [1, [247, 196, 52]],
];
export function ringColor(full: number) {
  const f = Math.max(0, Math.min(1, full));
  const at = STOPS.findIndex(([stop]) => stop >= f);
  if (at <= 0) return `rgb(${STOPS[0][1].join(" ")})`;
  const [a, ca] = STOPS[at - 1];
  const [b, cb] = STOPS[at];
  const k = (f - a) / (b - a || 1);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * k));
  return `rgb(${c.join(" ")})`;
}

/** The portal's world and glass around an ending: a small way out and the page's name at the top left, the
 *  coin counter at the top right. */
export function Frame({
  title,
  corner,
  wallet,
  onDone,
  noWorld,
  waiting,
  children,
}: {
  title: string;
  corner: RefObject<HTMLDivElement>;
  wallet: number;
  onDone: () => void;
  /** The host's own picture stays behind (the challenge's city): no landscape of its own. */
  noWorld?: boolean;
  /** The quiz is still in sight: this page is there, unseen, and leaves the live place with the quiz. */
  waiting?: boolean;
  children: ReactNode;
}) {
  // the ending lies on the page's body, outside the portal's frame, so it takes the student's light or
  // dark from the page itself: without it the glass stayed light while the words turned white
  // (found 2026-11-22, the words unreadable on a bright sky)
  const mode =
    typeof document !== "undefined" && document.documentElement.dataset.kpMode === "dark"
      ? "dark"
      : "light";
  const heading = useRef<HTMLHeadingElement>(null);
  useFocusTitle(heading, !waiting);
  return (
    <div
      className={`kp-shell ${portalFontVars} ${shell.shell} ${p.frame}`}
      data-mode={mode}
      data-no-world={noWorld || undefined}
      data-waiting={waiting || undefined}
    >
      {!noWorld && !waiting && <QuizWorld />}
      <div className={`${lib.library} ${p.page}`}>
        <header className={p.top}>
          <button type="button" className={p.leave} aria-label="Done" onClick={onDone}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path
                d="M7 7l10 10M17 7L7 17"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
          <h1 ref={heading} className={shell.title}>
            {title}
          </h1>
          <div className={p.corner} ref={corner} aria-label="Coins">
            <Coin size={26} />
            <b>{wallet}</b>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

/** Seconds by which the last coin has landed, and some more. */
const FLIGHT = 3;

/** The coins earned, as a small chip, that fly up into the corner counter by themselves `after`
 *  seconds, a tick as each lands. */
export function useCoins(
  set: { coins: number; wallet: number; unpaid?: boolean },
  corner: RefObject<HTMLDivElement | null>,
  after = 2.4,
  /** Whether the ending has begun: the wait for the coins starts then. */
  on = true
) {
  const chip = useRef<HTMLSpanElement>(null);
  const [play, setPlay] = useState(0);
  const [banked, setBanked] = useState(false);
  // the counter has the room of what it will say from the start, so its coin does not step aside at the hundred
  useEffect(() => {
    const b = corner.current?.querySelector("b");
    const ends = String(set.wallet + set.coins).length;
    if (!b || set.unpaid || ends === String(set.wallet).length) return;
    b.style.minWidth = `${ends}ch`;
    b.style.textAlign = "right";
  }, [corner, set.coins, set.wallet, set.unpaid]);
  useEffect(() => {
    if (!on) return;
    if (prefersStill()) {
      setCorner(corner.current, set.wallet + set.coins);
      setBanked(true);
      return;
    }
    const timer = window.setTimeout(() => setPlay(1), after * 1000);
    // on a device that cannot draw the coins none ever lands: the counter says what was earned all the same
    const sure = window.setTimeout(
      () => {
        if (set.unpaid) return;
        setCorner(corner.current, set.wallet + set.coins);
        setBanked(true);
      },
      (after + FLIGHT) * 1000
    );
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(sure);
    };
  }, [after, corner, set.coins, set.wallet, set.unpaid, on]);
  const burst = (
    <CoinBurst
      className={p.burst}
      // none earned, or kept unpaid (the multiplier unread): none fly to a counter that does not move
      coins={set.unpaid || set.coins < 1 ? 0 : Math.max(4, Math.min(10, Math.round(set.coins / 2)))}
      play={play}
      target={corner}
      from={chip}
      onLand={(landed, of) => {
        setCorner(corner.current, set.wallet + Math.round((set.coins * landed) / of));
        const face = corner.current?.querySelector("svg");
        if (face)
          gsap.fromTo(face, { scale: 1.35 }, { scale: 1, duration: 0.35, ease: "back.out(3)" });
        if (landed === of) setBanked(true);
      }}
    />
  );
  const coins = (
    <span className={p.chip} ref={chip} data-flown={play > 0 || undefined}>
      <Coin size={20} />+{set.coins}
    </span>
  );
  return { burst, coins, banked };
}

function setCorner(el: HTMLElement | null, n: number) {
  const b = el?.querySelector("b");
  if (b) b.textContent = String(n);
}

/** What a character feels about a result. */
const FEELS: Record<Tone, Feeling> = {
  perfect: "joy",
  strong: "proud",
  middle: "again",
  tough: "okay",
};

/** The student's character at the end of a set, acting what it feels about the result. */
export function EndCharacter({ tone, start }: { tone: Tone; start?: boolean }) {
  // with nothing to wait for, it lets the score count up first
  return (
    <span className={p.mood}>
      <Buddy
        size={104}
        cheer={0}
        feeling={FEELS[tone]}
        start={start}
        wait={start === undefined ? 1.5 : 0.1}
      />
    </span>
  );
}

/** The one main button, big and squared off for a thumb, with the website's own effects (founder,
 *  2026-12-23): a light on its face, a ring of light as it arrives and under a mouse, the arrow that slides,
 *  and a small lean toward the pointer. `note` is said small, before the arrow. */
export function Go({
  onClick,
  note,
  children,
}: {
  onClick: () => void;
  note?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={p.go}
      onClick={onClick}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || prefersStill()) return;
        const box = e.currentTarget.getBoundingClientRect();
        const lean = (at: number, middle: number, most: number) =>
          `${(Math.max(-1, Math.min(1, (at - middle) / (box.width / 2))) * most).toFixed(1)}px`;
        e.currentTarget.style.setProperty("--pull-x", lean(e.clientX, box.x + box.width / 2, 6));
        e.currentTarget.style.setProperty("--pull-y", lean(e.clientY, box.y + box.height / 2, 6));
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.removeProperty("--pull-x");
        e.currentTarget.style.removeProperty("--pull-y");
      }}
    >
      <span>{children}</span>
      {note && <small>{note}</small>}
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path
          d="M5 12h13M12.500 6.500L18 12l-5.500 5.500"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

/** The other steps, small, after the main one. */
export function Others({ links }: { links: { label: string; onClick: () => void }[] }) {
  return (
    <p className={p.others} data-others>
      {links.map((l) => (
        <button key={l.label} type="button" onClick={l.onClick}>
          {l.label}
        </button>
      ))}
    </p>
  );
}
