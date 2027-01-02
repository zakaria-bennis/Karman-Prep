"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import type { QuizClock } from "@/lib/quiz/mode";
import {
  announcementFor,
  forceShow,
  limitSeconds,
  remaining,
  type TimingAccommodation,
} from "@/lib/quiz/timer";
import { quizChoices } from "@/lib/quiz/choices";
import styles from "./nav.module.css";
import shell from "./quiz-shell.module.css";
import { Steady } from "../Steady";
import { useShellMotion } from "./motion";

const HIDE_KEY = "karman-quiz-timer";
function readHidden(): boolean {
  try {
    return localStorage.getItem(HIDE_KEY) === "off";
  } catch {
    return false;
  }
}
function writeHidden(hidden: boolean) {
  try {
    localStorage.setItem(HIDE_KEY, hidden ? "off" : "on");
  } catch {
    /* A per-device convenience only. */
  }
}

/** A quiz's own choice, for as long as its tab lives: a reload does not bring a hidden clock back. */
const quizKey = (attemptKey: string) => `${HIDE_KEY}:${attemptKey}`;
function keptForQuiz(attemptKey: string): string | null {
  try {
    return sessionStorage.getItem(quizKey(attemptKey));
  } catch {
    return null;
  }
}
function keepForQuiz(attemptKey: string, hidden: boolean) {
  try {
    sessionStorage.setItem(quizKey(attemptKey), hidden ? "off" : "on");
  } catch {
    /* As above. */
  }
}

/** Whether the time starts out of view: a quiz follows Settings, Show the timer, until it is pressed in the
 *  quiz itself; an exam opens as this device last left it. */
function startsHidden(down: boolean, attemptKey: string) {
  if (down) return readHidden();
  const kept = keptForQuiz(attemptKey);
  return kept ? kept === "off" : !quizChoices().showClock;
}

/** Count-up in practice, countdown in timed sections (spec: Timer). */
export function Timer({
  clock,
  attemptKey = "",
  startedAtMs,
  accommodation = "standard",
  heldAt,
  onExpire,
}: {
  clock: QuizClock;
  /** The quiz whose clock it is. */
  attemptKey?: string;
  startedAtMs: number;
  accommodation?: TimingAccommodation;
  /** The clock stands still at this moment (an answer waits for the connection). */
  heldAt?: number;
  onExpire?(): void;
}) {
  const { reduced } = useShellMotion();
  const [ticked, setNow] = useState(() => Date.now());
  // the server's clock and what this browser keeps of the start differ from the device's: until the page is
  // taken over there is room for the time, and no time in it
  const live = useMounted();
  const now = live ? (heldAt ?? ticked) : startedAtMs;
  const [hidden, setHidden] = useState(false);
  const [said, setSaid] = useState("");
  const prev = useRef<number | null>(null);
  const expired = useRef(false);
  /* the time unfolds only when it is brought back: on the way in it stands whole ("0:0" was cut) */
  const pressed = useRef(false);
  useEffect(
    () => setHidden(startsHidden(clock.kind === "down", attemptKey)),
    [clock.kind, attemptKey]
  );
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const countdown = clock.kind === "down";
  const limit = countdown ? limitSeconds(clock.baseSeconds, accommodation) : 0;
  const seconds = countdown
    ? remaining(startedAtMs, now, limit)
    : Math.max(0, Math.floor((now - startedAtMs) / 1000));

  useEffect(() => {
    if (!countdown || !live) return;
    const last = prev.current;
    prev.current = seconds;
    if (last !== null) {
      const message = announcementFor(last, seconds);
      if (message) setSaid(message);
    }
    // time given back: the device's clock had been set, and the server says there is more
    if (seconds > 0) expired.current = false;
    else if (!expired.current) {
      expired.current = true;
      onExpire?.();
    }
  }, [countdown, live, seconds, onExpire]);

  const toggle = () => {
    pressed.current = true;
    setHidden(!hidden);
    if (countdown) writeHidden(!hidden);
    else keepForQuiz(attemptKey, !hidden);
  };
  if (clock.kind === "none") return null;
  const shift = countdown && limit > 0 ? (1 - Math.min(1, seconds / limit)) ** 2 : 0;
  const shown = !hidden || (countdown && forceShow(seconds));
  const minutes = Math.floor(seconds / 60);
  const secs = String(seconds % 60).padStart(2, "0");
  const warning = countdown && forceShow(seconds);

  return (
    <div className={styles.timer}>
      <span className={shell.srOnly} role="status" aria-live="polite">
        {said}
      </span>
      <button
        type="button"
        className={styles.clock}
        data-hidden={shown ? undefined : "true"}
        aria-label={hidden ? "Show the clock" : "Hide the clock"}
        // as a countdown runs out the clock's colour shifts toward red, slowly at first
        style={{ "--shift": shift } as React.CSSProperties}
        onClick={toggle}
      >
        {/* a small stopwatch: a crown, a button at its shoulder, twelve marks, and a hand that
            goes round once a minute */}
        <svg className={styles.face} viewBox="0 0 24 26" aria-hidden="true">
          <path d="M9.800 1.600h4.400M12 1.600v2.600" />
          <path d="M19.300 5.300l1.700 1.700" />
          <circle cx="12" cy="15" r="9.200" />
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d={i % 3 === 0 ? "M12 7.400v2.200" : "M12 7.400v1.100"}
              transform={`rotate(${i * 30} 12 15)`}
              opacity={i % 3 === 0 ? 1 : 0.55}
              strokeWidth={i % 3 === 0 ? 1.5 : 1.1}
            />
          ))}
          <g className={styles.hand}>
            <path d="M12 15V9.600" strokeWidth={1.7} />
          </g>
          <circle cx="12" cy="15" r="1.100" fill="currentColor" stroke="none" />
        </svg>
        {shown && (
          <motion.span
            key={live ? "time" : "room"}
            initial={
              pressed.current && (reduced ? { opacity: 0 } : { opacity: 0, width: 0, x: -6 })
            }
            animate={reduced ? { opacity: 1 } : { opacity: 1, width: "auto", x: 0 }}
            transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
            style={{
              overflow: "hidden",
              display: "inline-flex",
              visibility: live ? undefined : "hidden",
            }}
          >
            <motion.span
              className={`${styles.time} ${warning ? styles.warn : ""}`}
              aria-label={
                countdown
                  ? `Time remaining ${minutes} minutes ${secs} seconds`
                  : `Elapsed ${minutes} minutes ${secs} seconds`
              }
              role="timer"
              animate={warning && !reduced ? { scale: [1, 1.12, 1] } : { scale: 1 }}
              transition={{ duration: 1.2 }}
              key={warning ? "warn" : "calm"}
            >
              {/* a countdown keeps the room of the minutes it began with: under ten nothing steps aside */}
              <Steady widest={countdown ? Math.floor(limit / 60) : minutes}>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={minutes}
                    className={styles.digit}
                    initial={reduced ? { opacity: 0 } : { y: "-100%", opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={reduced ? { opacity: 0 } : { y: "100%", opacity: 0 }}
                    transition={{ duration: 0.25 }}
                  >
                    {minutes}
                  </motion.span>
                </AnimatePresence>
              </Steady>
              :{secs}
            </motion.span>
          </motion.span>
        )}
      </button>
    </div>
  );
}
