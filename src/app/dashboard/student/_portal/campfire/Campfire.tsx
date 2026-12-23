"use client";
// The streak as a campfire (founder, 2026-12-23: the flame icon was "too simple"; he picked this over paw
// prints and a cherry tree). A piece of wood goes on for every day of the first week, and after that the
// fire itself keeps growing. It burns low until the day's first task is done; the first time Today opens
// after that, a log drops on and it flares up. The words beside it say the number (Homework.tsx), so this is
// only the picture. Without a graphics card it is the small flame it used to be.
import { useEffect, useRef, useState } from "react";
import { prefersStill } from "@/lib/painting/motion";
import { Icon } from "../practice";
import { startCampfire, type FireState } from "./engine";
import styles from "./campfire.module.css";

/** Today, once its log has been seen to land. */
const SEEN = "kp-fire-day";
const today = () => new Date().toLocaleDateString("en-CA");
const logSeen = () => {
  try {
    return window.localStorage.getItem(SEEN) === today();
  } catch {
    return true;
  }
};
const markSeen = () => {
  try {
    window.localStorage.setItem(SEEN, today());
  } catch {
    /* a private window: the log simply lands again next time */
  }
};
const isDay = () => document.documentElement.getAttribute("data-kp-mode") === "light";
/** How long the low fire is looked at before the log comes down on it. */
const WAIT = 900;

export function Campfire({ days, kept }: { days: number; kept: boolean }) {
  const host = useRef<HTMLSpanElement>(null);
  const fire = useRef<ReturnType<typeof startCampfire>>(null);
  const state = useRef<FireState>({ days, kept, day: false });
  const [plain, setPlain] = useState(false);

  useEffect(() => {
    if (!host.current) return;
    // a canvas of its own each time: one whose fire was put out cannot be lit again
    const canvas = document.createElement("canvas");
    host.current.append(canvas);
    const won = state.current.kept && !logSeen();
    const full = { ...state.current, day: isDay() };
    state.current = full;
    // the day was just won: open on yesterday's fire, burning low, and let the log land in front of them
    const made = startCampfire(
      canvas,
      won ? { ...full, days: full.days - 1, kept: false } : full,
      prefersStill()
    );
    if (!made) {
      canvas.remove();
      setPlain(true);
      return;
    }
    fire.current = made;
    const log = won
      ? window.setTimeout(() => {
          made.set(state.current);
          markSeen();
        }, WAIT)
      : 0;
    const root = document.documentElement;
    const watch = new MutationObserver(() => {
      if (state.current.day === isDay()) return;
      state.current = { ...state.current, day: isDay() };
      made.set(state.current);
    });
    watch.observe(root, { attributes: true, attributeFilter: ["data-kp-mode"] });
    return () => {
      window.clearTimeout(log);
      watch.disconnect();
      made.stop();
      canvas.remove();
      fire.current = null;
    };
  }, []);

  // a task finished while Today is open
  useEffect(() => {
    const was = state.current;
    if (was.days === days && was.kept === kept) return;
    state.current = { ...was, days, kept };
    fire.current?.set(state.current);
    if (kept) markSeen();
  }, [days, kept]);

  return (
    <span className={styles.fire} ref={host} aria-hidden="true" data-campfire>
      {plain && <Icon name="flame" size={44} />}
    </span>
  );
}
