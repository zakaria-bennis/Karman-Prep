"use client";

// The living pieces at Homework's left and in a class day's list.
//   Buddy        the student's own character, in whatever they have put on in Rewards. It leans
//                toward the pointer as it moves and perks up at a press anywhere. Pressing the
//                character itself plays a trick, a different one each time, and after a few
//                presses a small surprise.
//   ClassButton  the next class as a big button with a chalkboard that draws itself and a clock
//                counting down. It joins the class once the door is open; before that it shakes
//                its head.
//   Ticker       a line of words under the character that changes every few seconds.
// All of the motion is GSAP's.
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { animalIn } from "@/components/portal/animals/AnimalArt";
import { Dressed, type Acting } from "./accessories";
import { useEquipped, type Equipped } from "./equipped";
import {
  beginsAt,
  doorEarly,
  doorShuts,
  endsAt,
  lessonDay,
  lessonWord,
  type HomeworkDay,
} from "./homeworkData";
import { openMeeting } from "./openMeeting";
import { useFreshPage } from "./useFreshPage";
import { calm, cut, two, useClock } from "./homeworkMotion";
import styles from "./homework.module.css";

const MIN = 60_000;

export function Buddy({
  size,
  cheer,
  look,
  label = "Your character",
  ...acting
}: {
  size: number;
  cheer: number;
  /** Another student's character: a parent sees their child's, in what it has on. */
  look?: Equipped;
  label?: string;
} & Acting) {
  const mine = useEquipped();
  const { face, outfit } = look ?? mine;
  const acts = !!acting.feeling;
  const lean = useRef<HTMLSpanElement>(null);
  const body = useRef<HTMLButtonElement>(null);
  const burst = useRef<HTMLSpanElement>(null);
  const presses = useRef(0);

  // it watches the pointer: it leans and turns a little toward wherever the pointer is, and perks
  // up toward a press
  useEffect(() => {
    const el = lean.current;
    if (!el || calm()) return;
    const x = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
    const y = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
    const turn = gsap.quickTo(el, "rotation", { duration: 0.6, ease: "power3.out" });
    // its eyes look at the pointer: they slide inside the face toward it, and the face a little too
    const eyes = el.querySelector(".m-eyes");
    const head = el.querySelector(".m-face");
    const ex = eyes && gsap.quickTo(eyes, "x", { duration: 0.25, ease: "power3.out" });
    const ey = eyes && gsap.quickTo(eyes, "y", { duration: 0.25, ease: "power3.out" });
    const hx = head && gsap.quickTo(head, "x", { duration: 0.4, ease: "power3.out" });
    const hy = head && gsap.quickTo(head, "y", { duration: 0.4, ease: "power3.out" });
    const toward = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      const px = e.clientX - (box.left + box.width / 2);
      const py = e.clientY - (box.top + box.height / 2);
      const far = Math.hypot(px, py) || 1;
      // which way the pointer is, and how far (full from 160px away)
      const reach = Math.min(1, far / 160);
      return {
        dx: Math.max(-1, Math.min(1, (px / window.innerWidth) * 2)),
        dy: Math.max(-1, Math.min(1, (py / window.innerHeight) * 2)),
        lx: (px / far) * reach,
        ly: (py / far) * reach,
      };
    };
    const move = (e: PointerEvent) => {
      const { dx, dy, lx, ly } = toward(e);
      // the whole body leans the way the eyes look, so the eyes do not seem to move by themselves
      x(lx * 9 + dx * 4);
      y(ly * 6 + dy * 3);
      turn(lx * 11);
      ex?.(lx * 4.2);
      ey?.(ly * 3.4);
      hx?.(lx * 1.6);
      hy?.(ly * 1.2);
      // an animal of its own turns its head
      animalIn(el)?.look(lx, -ly);
    };
    const press = (e: PointerEvent) => {
      if (body.current?.contains(e.target as Node)) return;
      const { dx, dy } = toward(e);
      gsap.fromTo(
        el,
        { scale: 1 },
        {
          scale: 1.1,
          x: dx * 16,
          y: dy * 12,
          duration: 0.14,
          yoyo: true,
          repeat: 1,
          ease: "power2.out",
        }
      );
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", press);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", press);
    };
  }, [face, acts]);

  const stars = () => {
    if (!burst.current) return;
    gsap.fromTo(
      burst.current.children,
      { x: 0, y: 0, scale: 0, opacity: 1 },
      {
        x: (i) => Math.cos((i / 8) * Math.PI * 2) * 86,
        y: (i) => Math.sin((i / 8) * Math.PI * 2) * 86,
        scale: 1.3,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out",
      }
    );
  };
  const trick = (n: number) => {
    const el = body.current;
    if (!el || calm() || gsap.isTweening(el)) return;
    const tl = gsap.timeline();
    if (n % 5 === 4) {
      // the surprise: a somersault high in the air, with stars
      stars();
      tl.to(el, { y: -46, rotate: 360, scale: 1.15, duration: 0.5, ease: "power2.out" })
        .to(el, { y: 0, scale: 1, duration: 0.45, ease: "bounce.out" })
        .set(el, { rotate: 0 });
    } else if (n % 5 === 0) {
      tl.to(el, { y: -22, scaleY: 1.08, duration: 0.2, ease: "power2.out" }).to(el, {
        y: 0,
        scaleY: 1,
        duration: 0.5,
        ease: "bounce.out",
      });
    } else if (n % 5 === 1) {
      tl.to(el, { rotate: -16, duration: 0.12 })
        .to(el, { rotate: 14, duration: 0.14 })
        .to(el, { rotate: 0, duration: 0.5, ease: "elastic.out(1, 0.35)" });
    } else if (n % 5 === 2) {
      tl.to(el, { scaleX: 1.2, scaleY: 0.78, duration: 0.14 }).to(el, {
        scaleX: 1,
        scaleY: 1,
        duration: 0.6,
        ease: "elastic.out(1, 0.3)",
      });
    } else {
      tl.to(el, { rotate: 360, duration: 0.6, ease: "back.inOut(1.4)" }).set(el, { rotate: 0 });
    }
  };
  // when a piece of work is finished, it cheers. A feeling takes the cheer's place, but a day's last
  // cheer still comes before it gets sleepy.
  useEffect(() => {
    if (cheer === 0 || (acts && acting.feeling !== "sleepy")) return;
    stars();
    trick(4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cheer]);

  return (
    <span ref={lean} className={styles.buddy}>
      <span ref={burst} className={styles.burst} aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} style={{ background: ["#ffd76a", "#ff5fa8", "#5aa8ff", "#4fd68a"][i % 4] }} />
        ))}
      </span>
      <button
        ref={body}
        type="button"
        aria-label={label}
        onClick={() => {
          trick(presses.current++);
        }}
      >
        <Dressed face={face} outfit={outfit} size={size} {...acting} />
      </button>
    </span>
  );
}

const countdown = (ms: number) => {
  const t = cut(ms);
  return t.days > 0
    ? // a day or more away: with the seconds too it ran out of its card
      `${t.days}d ${two(t.hours)}h ${two(t.minutes)}m`
    : `${two(t.hours)}h ${two(t.minutes)}m ${two(t.seconds)}s`;
};
/** A class's meeting link if it is a safe web address (https), or a workshop's own way in (workshopJoin,
 *  student/calendar.ts), else null. */
const safeLink = (url: string | null | undefined): string | null => {
  if (!url) return null;
  if (url.startsWith("/api/workshops/")) return url;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
};

/** Whether the class's door is open: from a little before it begins until it is over. */
const doorOpen = (day: HomeworkDay, now: number) =>
  now >= beginsAt(day) - doorEarly(day) * MIN && now < doorShuts(day);

function Board() {
  return (
    <svg className={styles.board} viewBox="0 0 56 48" width="56" height="48" aria-hidden="true">
      <path d="M18 46l4-9M38 46l-4-9" />
      <rect x="4" y="4" width="48" height="33" rx="5" data-slate />
      <path
        d="M11 24c4-9 8 7 12-2s8 7 12-2s6 5 9 1"
        pathLength={1}
        strokeDasharray="1"
        data-chalk
      />
      <path d="M11 14h14" pathLength={1} strokeDasharray="1" data-chalk />
    </svg>
  );
}

/** Draws the chalk on a board once, and leaves it written (no endless loop on a working screen,
 *  DESIGN.md 11); returns how to stop. */
const chalk = (root: Element | null) => {
  if (!root || calm()) return () => {};
  // the chalk writes the squiggle, then the line over it, and the board keeps them.
  // Until its turn each stroke is unseen (a round-ended stroke of no length would show as a dot).
  const marks = gsap.utils.toArray<SVGElement>(root.querySelectorAll("[data-chalk]"));
  gsap.set(marks, { strokeDashoffset: 1, opacity: 0 });
  const tl = gsap.timeline();
  marks.forEach((mark) =>
    tl
      .set(mark, { opacity: 1 })
      .to(mark, { strokeDashoffset: 0, duration: 1.1, ease: "sine.inOut" })
  );
  return () => tl.kill();
};

const NO_LINK = "No Zoom link yet";
/** Who adds it: a workshop's is ours. */
const askFor = (day: HomeworkDay) => (day.workshop ? "Look again soon." : "Ask your tutor.");

export function ClassButton({ day }: { day: HomeworkDay }) {
  const now = useClock();
  const ref = useRef<HTMLButtonElement>(null);
  const [going, setGoing] = useState<false | "open" | "early" | "none">(false);
  const live = doorOpen(day, now);
  const word = lessonWord(day).toLowerCase();
  const link = safeLink(day.classJoin);
  useEffect(() => chalk(ref.current), []);
  // back from the session itself: its tutor may have ended it, and "Join now" stood until its planned end
  const fresh = useFreshPage();
  useEffect(() => {
    if (!live || !day.classAt) return;
    const look = () => {
      if (document.visibilityState === "visible" && navigator.onLine) fresh();
    };
    document.addEventListener("visibilitychange", look);
    // a page left open beside the session: its tutor can end it early, a class's hour is fixed. Never under a window
    const often = day.session
      ? window.setInterval(() => !document.querySelector('[aria-modal="true"]') && look(), 2 * MIN)
      : undefined;
    return () => {
      document.removeEventListener("visibilitychange", look);
      window.clearInterval(often);
    };
  }, [live, day.classAt, day.session, fresh]);
  useEffect(() => {
    if (!going) return;
    const timer = window.setTimeout(() => setGoing(false), 3600);
    return () => window.clearTimeout(timer);
  }, [going]);
  // over, and the page is a moment behind: for that moment it said "Next class, opens in 00h 00m 00s"
  if (now >= doorShuts(day)) return null;
  return (
    <button
      ref={ref}
      type="button"
      className={styles.classButton}
      data-live={live || undefined}
      // days before, it cannot be joined yet: a screen reader is told what it is and when it opens
      aria-label={
        live
          ? link
            ? `Join ${word}, ${day.class}`
            : `${NO_LINK}, ${word} at ${day.class}. Look again`
          : `Next ${word}, ${day.from === 0 ? "today" : lessonDay(day)}, ${day.class}. Opens ${doorEarly(day)} min before.`
      }
      onPointerEnter={() =>
        !calm() &&
        gsap.fromTo(
          ref.current?.querySelector("svg") ?? null,
          { rotate: -6 },
          { rotate: 0, duration: 0.8, ease: "elastic.out(1, 0.3)" }
        )
      }
      // pressing it opens the class's Zoom room once the door is open; before then it says so plainly and opens
      // nothing. With no link yet it never says "Join now": a press looks for the link again
      onClick={() => {
        if (live && link) openMeeting(link);
        setGoing(!live ? "early" : link ? "open" : "none");
        if (live && !link) fresh();
        if (!calm())
          gsap.fromTo(
            ref.current,
            { scale: 0.96 },
            { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.4)" }
          );
      }}
    >
      <Board />
      <span>
        <small>
          {!live
            ? `Next ${word}`
            : `${lessonWord(day)} ${now < beginsAt(day) ? "starts soon" : now < endsAt(day) ? "is live" : "may still be on"}`}
        </small>
        <b>
          {lessonDay(day)}, <span>{day.class}</span>
        </b>
        {/* read out when a press says something, never every second of the count */}
        <em
          aria-live={going ? "polite" : "off"}
          data-words={(live && !link) || undefined}
          suppressHydrationWarning
        >
          {going === "open"
            ? "Opening Zoom"
            : going === "none"
              ? `Still no Zoom link. ${askFor(day)}`
              : going === "early"
                ? `Opens ${doorEarly(day)} min before`
                : live
                  ? link
                    ? "Join now"
                    : `${NO_LINK}. ${askFor(day)}`
                  : `Opens in ${countdown(beginsAt(day) - doorEarly(day) * MIN - now)}`}
        </em>
      </span>
      {/* the arrow says that a press leads somewhere, which it does once the door is open */}
      {live && link && (
        <svg
          className={styles.joinArrow}
          viewBox="0 0 24 24"
          width="22"
          height="22"
          aria-hidden="true"
        >
          <path d="M5 12h13M12.500 6.500L18 12l-5.500 5.500" />
        </svg>
      )}
    </button>
  );
}

/** A line of words that changes slowly, each staying ten seconds: the old one fades up and away
 *  and the next breathes in. */
export function Ticker({ lines }: { lines: string[] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState(0);
  const key = lines.join("|");
  useEffect(() => {
    if (lines.length < 2) return;
    const timer = window.setInterval(() => {
      const el = ref.current;
      const next = () => setAt((n) => n + 1);
      if (!el || calm()) return next();
      gsap.to(el, {
        y: -10,
        opacity: 0,
        duration: 0.9,
        ease: "sine.inOut",
        onComplete: () => {
          next();
          gsap.fromTo(
            el,
            { y: 10, opacity: 0 },
            { y: 0, opacity: 1, duration: 1.1, ease: "sine.out" }
          );
        },
      });
    }, 10000);
    return () => window.clearInterval(timer);
  }, [key, lines.length]);
  return (
    <p className={styles.ticker} aria-live="off">
      <span ref={ref}>{lines[at % lines.length]}</span>
    </p>
  );
}
