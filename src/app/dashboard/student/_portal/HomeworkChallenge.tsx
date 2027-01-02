"use client";

// The daily challenge question (founder, 2026-11-16).
//   ChallengeFlight  the fox flying over the city (HomeworkHero.tsx). The first time each day that the
//                    student's home is opened it comes up by itself and asks, with Take it on and Later
//                    (`asks`; founder, 2026-12-23: "bring back the old"); from the card's Start it goes
//                    straight in. Taken on, he speeds off and the two questions
//                    come in over the city.
//   ChallengeCard    the first thing on Today, drawn big, until it is done (founder, 2026-12-23: a short way into
//                    the day; in the page, never floating over it).
// Coins are not spoken of here: they appear only on Rewards.
import kit from "@/components/portal-kit/kit.module.css";
import gsap from "gsap";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePinched } from "@/components/learn/quiz-shell/use-pinched";
import { usePlay } from "./play/usePlay";
import { BackCloses } from "./play/backCloses";
import { dropSecondTap } from "./secondTap";
import type { LocalQuestion } from "./play/LocalPlay";
import { HeroFlight } from "./HomeworkHero";
import { calm } from "./homeworkMotion";
import { challengeDayKey } from "@/lib/daily-challenge/selection";
import { about } from "@/lib/study-plan/summary";
import { strained } from "@/lib/flight/strain";
import { sure } from "./sure";
import { BIG, LeadStart, TIME } from "./LeadStart";
import { CHALLENGE_MINUTES } from "@/lib/study-plan/minutes";
import { CHALLENGE, tookTask, useAskedTask } from "./nextTask";
import type { NextStep } from "./play/end-view";
import styles from "./homeworkChallenge.module.css";
import parts from "./todayParts.module.css";
import { usePortalData, useStreak } from "./portalData";
import { useScreenClear } from "./tour/tourStore";

/** A hexagon with a question mark that tips from side to side: the challenge question's own mark
 *  on the Homework page (he asked for this one to stay there, 2026-11-16). */
function Mark({ size }: { size: number }) {
  return (
    <svg className={styles.mark} viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <path d="M24 3l18 10.500v21L24 45 6 34.500v-21Z" />
      <path
        d="M18.500 19a5.500 5.500 0 1 1 8.300 4.700c-1.800 1.100-2.800 2-2.800 4.300M24 33.500v.500"
        data-ink
      />
    </svg>
  );
}

/** The design page's two (stand-ins): one Reading and Writing question and one Math question. A
 *  signed-in student's are today's real two, answered over the city (play/ChallengePlay.tsx). */
export const TODAY: LocalQuestion[] = [
  {
    subject: "reading_writing",
    text: "The scientist's early results were promising; ______, she repeated the experiment twice before publishing. Which choice completes the text with the most logical transition?",
    choices: ["nevertheless", "for example", "similarly", "in addition"],
    right: 0,
    why: "Promising results might make someone publish at once. She repeated it anyway, so the link is contrast: nevertheless.",
  },
  {
    subject: "math",
    text: "If 3(x − 4) = 2x + 5, what is the value of x?",
    choices: ["9", "13", "17", "21"],
    right: 2,
    why: "3x − 12 = 2x + 5, so x = 17.",
  },
];

/** Taken on, the card fills the screen, Karman speeds off to the right, and the quiz comes in from the left
 *  until it covers everything (founder, 2026-11-21). */
export function ChallengeFlight({
  onClosed,
  next,
  asks = false,
}: {
  /** It has left the screen; `finished` when both questions are answered. */
  onClosed: (finished: boolean) => void;
  /** What its ending leads on to (nextTask.ts). */
  next?: NextStep | null;
  /** The day's opening: it waits for Take it on, or Later. */
  asks?: boolean;
}) {
  const streak = useStreak();
  const [going, setGoing] = useState(!asks);
  /* a signed-in student answers the real two questions, over the same city */
  const real = usePortalData() !== null;
  const ref = useRef<HTMLDivElement>(null);
  /* closed and fading: "a quiz is up" is no longer this one's to clear, the next may have begun */
  const closed = useRef(false);
  const { layer, play, playing } = usePlay({ next }, (finished) => leave(finished));
  /* pinched bigger: no blur, and no city under a quiz (homeworkChallenge.module.css) */
  const pinched = usePinched();
  // it arrives: the dark comes up, the card springs in, and its pieces follow one after another. Before the
  // first paint (a layout effect), so the card is never drawn whole and then snapped away to start its
  // entrance: that blink read as a gap on a phone (2026-12-04)
  const entrance = useRef<gsap.core.Timeline | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !asks || calm()) return;
    const tl = (entrance.current = gsap
      .timeline()
      .fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3 })
      .fromTo(
        el.querySelector("[data-card]"),
        { y: 12, scale: 0.96, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.22, ease: "expo.out" },
        "<0.05"
      )
      .fromTo(
        el.querySelectorAll("[data-rise]"),
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, stagger: 0.07, ease: "power3.out" },
        "<0.2"
      ));
    return () => void tl.kill();
  }, [asks]);
  useEffect(() => {
    const el = ref.current;
    if (!going || !el) return;
    // a quick Take it on stops the entrance, which would otherwise keep bringing the words back
    entrance.current?.progress(1).kill();
    const begin = () =>
      real
        ? play({ kind: "challenge", noWorld: true }, null)
        : play({ kind: "demo", title: "Challenge", questions: TODAY }, null);
    // the page may be drawn larger (Settings, Text size): the window in the page's own measure
    const k = parseFloat(getComputedStyle(el).getPropertyValue("--text-k")) || 1;
    const [w, h] = [window.innerWidth / k, window.innerHeight / k];
    const root = document.documentElement;
    root.setAttribute("data-quiz-up", "");
    const down = () => {
      if (!closed.current) root.removeAttribute("data-quiz-up");
    };
    // nor a flight on a computer that cannot draw it: straight to the questions
    if (calm() || strained()) {
      begin();
      return down;
    }
    const card = el.querySelector<HTMLElement>("[data-card]");
    const flyer = el.querySelector<HTMLElement>('[class*="flyer"]');
    // the city and the wind rush by faster and faster
    const rushing = card?.getAnimations({ subtree: true }) ?? [];
    const speed = { k: 1 };
    // the questions come by the clock too, when the pictures come too slowly for the flight to end
    let gone = false;
    const start = sure(() => !gone && begin(), 1600);
    const tl = gsap
      .timeline()
      .to(el.querySelectorAll("[data-rise]"), { opacity: 0, y: -10, duration: 0.2 }, 0)
      .to(
        card,
        {
          width: w,
          height: h,
          borderRadius: 0,
          "--h": `${h}px`,
          duration: 0.6,
          ease: "power3.inOut",
        },
        0
      )
      .to(el, { padding: 0, duration: 0.6, ease: "power3.inOut" }, 0)
      .to(
        speed,
        {
          k: 6,
          duration: 1.2,
          ease: "power2.in",
          onUpdate: () => rushing.forEach((a) => (a.playbackRate = speed.k)),
        },
        0.1
      )
      // once he is gone the city keeps going behind the glass, at an easy pace
      .to(
        speed,
        {
          k: 1.5,
          duration: 1.2,
          ease: "power2.out",
          onUpdate: () => rushing.forEach((a) => (a.playbackRate = speed.k)),
        },
        1.4
      )
      .to(flyer, { left: "140%", duration: 0.75, ease: "power3.in" }, 0.2)
      // once he is gone, the questions come in over the city
      .call(start, [], 0.95);
    return () => {
      gone = true;
      tl.kill();
      down();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [going]);
  // Once the questions are up, the city fills the screen by the stylesheet's rule, not by the sizes the
  // grow left on the card: those were the window's when it began, so a window resized since, or a frame
  // the card was not drawn in, showed the Library through the see-through quiz (founder, 2026-12-21,
  // scrolling fast). Before the paint, so the card never shows at either size.
  const up = playing !== null;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!up || !el) return;
    gsap.set(el, { clearProps: "padding" });
    gsap.set(el.querySelector("[data-card]"), { clearProps: "width,height,borderRadius,--h" });
  }, [up]);
  const leave = (finished: boolean) => {
    closed.current = true;
    const el = ref.current;
    if (!el || calm()) return onClosed(finished);
    if (!going)
      gsap.to(el.querySelector("[data-card]"), {
        y: 40,
        scale: 0.94,
        duration: 0.25,
        ease: "power2.in",
      });
    gsap.to(el, { opacity: 0, duration: 0.28, onComplete: sure(() => onClosed(finished), 600) });
  };
  // Escape sends the opening away, as Later does
  const later = useRef(() => {});
  later.current = () => leave(false);
  useEffect(() => {
    if (going) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && later.current();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [going]);
  return (
    <div
      ref={ref}
      className={styles.screen}
      data-going={going || undefined}
      data-up={up || undefined}
      data-pinched={pinched || undefined}
      role="dialog"
      aria-modal="true"
      aria-label="Today's challenge question"
    >
      {asks && !going && <BackCloses onBack={() => leave(false)} />}
      <div className={styles.card} data-card>
        <HeroFlight />
        {asks && (
          <>
            <span className={styles.shade} aria-hidden="true" />
            {/* the words stand in the sky at the top, and the choice at the foot, over the rooftops */}
            <h2 data-rise>Challenge question</h2>
            <p data-rise style={{ textWrap: "balance" }}>
              1 question per section to get the ball rolling
            </p>
            <span className={styles.room} />
            <p className={styles.streak} data-rise>
              {streak > 0 ? (
                <>
                  <b>{streak}</b> day streak
                </>
              ) : (
                "Start a streak today"
              )}
            </p>
            <div className={styles.pair} data-rise inert={going || undefined}>
              <button type="button" className={kit.go} autoFocus onClick={() => setGoing(true)}>
                Take it on
              </button>
              <button
                type="button"
                className={styles.later}
                onClick={() => (dropSecondTap(), leave(false))}
              >
                Later
              </button>
            </div>
          </>
        )}
      </div>
      {layer}
    </div>
  );
}

export function ChallengeCard({
  onStart,
  big = false,
  quiet = false,
}: {
  onStart: () => void;
  /** The first thing left today (LeadStart.tsx). */
  big?: boolean;
  /** Something else comes first: a level check left half way. */
  quiet?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || calm()) return;
    const tip = gsap.to(ref.current.querySelector("svg"), {
      rotate: 10,
      duration: 1.6,
      ease: "sine.inOut",
      yoyo: true,
      repeat: 1,
      transformOrigin: "50% 50%",
    });
    return () => {
      tip.kill();
    };
  }, []);
  return (
    <div
      ref={ref}
      className={`${styles.small} ${parts.challenge} ${big ? `${BIG} ${styles.first}` : ""}`}
      data-first={big || undefined}
      data-in
    >
      <Mark size={big ? 52 : 40} />
      <p>
        <b>Challenge {big && <small className={TIME}>{about(CHALLENGE_MINUTES)} min</small>}</b>
        <small>1 hard question per section</small>
      </p>
      {big ? (
        <LeadStart label="Start the challenge question" onStart={onStart} />
      ) : (
        <button
          type="button"
          className={quiet ? kit.quiet : kit.go}
          aria-label="Start the challenge question"
          onClick={onStart}
        >
          Start
        </button>
      )}
    </div>
  );
}

/** True the first time this is asked on a challenge day, in this browser: the challenge's opening comes up
 *  then, on whichever page the student lands. A challenge day is the Central day (challengeDayKey: the same
 *  two questions for every student, new at midnight Central), so the opening turns over with the challenge,
 *  not at this browser's own midnight. */
export function firstToday() {
  const today = challengeDayKey(new Date());
  let seen = "";
  try {
    seen = window.localStorage.getItem("kp-challenge-day") ?? "";
    window.localStorage.setItem("kp-challenge-day", today);
  } catch {
    // nothing can be remembered in a private window: it is shown each time
  }
  return seen !== today;
}

/** The challenge for students whose home is the Library (founder, 2026-11-20: every plan gets it). Its opening
 *  comes up once a day as on Today. Sent away with Later, it waits under Today on a subject's page (practice.tsx)
 *  and at the Daily 10's ending: nothing lies over the Library (founder, 2026-12-23). A new student's
 *  tour goes first. */
export function LibraryChallenge({ tours = false }: { tours?: boolean }) {
  const done = usePortalData()?.today.challengeDone ?? false;
  const [state, setState] = useState<"asks" | "go" | null>(null);
  const asked = useAskedTask();
  const clear = useScreenClear(tours);
  useEffect(() => {
    if (clear && !asked && firstToday() && !done) setState("asks");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clear]);
  useEffect(() => {
    if (asked !== CHALLENGE) return;
    tookTask();
    setState("go");
  }, [asked]);
  if (!state) return null;
  return <ChallengeFlight key={state} asks={state === "asks"} onClosed={() => setState(null)} />;
}
