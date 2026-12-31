"use client";
// The Streak saver, used by hand (founder, round 2, 2026-11-22): the morning after a missed day, a
// student who holds one is asked once whether to spend it. Keep: the day is saved and the streak
// and coin multiplier go on. Not now: asked no more about that day. Nothing shows to a student
// with no saver or nothing to save, nor on the design page. A new student's tour goes first.
import kit from "@/components/portal-kit/kit.module.css";
import gsap from "gsap";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { prefersStill } from "@/lib/painting/motion";
import { actionSpendSaver } from "@/app/learn/play-actions";
import { readPlay } from "./play/readPlay";
import { Karman } from "@/components/portal/karman/Karman";
import { StreakFlame } from "./flame/StreakFlame";
import lib from "./library.module.css";
import { usePortalData, useStreak } from "./portalData";
import { useScreenClear } from "./tour/tourStore";
import s from "./streakSaver.module.css";
import { useFreshPage } from "./useFreshPage";

const askedKey = (day: string) => `kp-saver-asked:${day}`;
const wasAsked = (day: string) => {
  try {
    return window.localStorage.getItem(askedKey(day)) === "1";
  } catch {
    return false;
  }
};
const markAsked = (day: string) => {
  try {
    window.localStorage.setItem(askedKey(day), "1");
  } catch {
    /* a private window: asked again next time, which is fine */
  }
};

export function StreakSaverAsk({ tours = false }: { tours?: boolean }) {
  const clear = useScreenClear(tours);
  const real = usePortalData() !== null;
  const run = useStreak();
  const freshPage = useFreshPage();
  const [offer, setOffer] = useState<{ day: string; held: number } | null>(null);
  const [state, setState] = useState<"ask" | "busy" | "kept" | "error">("ask");
  const [error, setError] = useState("");
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!real) return;
    let live = true;
    readPlay("saver-offer")
      .then((r) => live && r.ok && r.value && !wasAsked(r.value.day) && setOffer(r.value))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [real]);

  useLayoutEffect(() => {
    if (!offer || !clear || !card.current || prefersStill()) return;
    const tween = gsap.fromTo(
      card.current,
      { y: 6, scale: 0.96, opacity: 0 },
      { y: 0, scale: 1, opacity: 1, duration: 0.22, ease: "expo.out" }
    );
    return () => void tween.kill();
  }, [offer, clear]);

  if (!offer || !clear) return null;
  const close = () => {
    markAsked(offer.day);
    setOffer(null);
  };
  const keep = () => {
    setState("busy");
    actionSpendSaver()
      .then((r) => {
        if (!r.ok) {
          setError(r.error);
          return setState("error");
        }
        markAsked(offer.day);
        setState("kept");
        freshPage();
        window.setTimeout(() => setOffer(null), prefersStill() ? 1200 : 1800);
      })
      .catch(() => {
        setError("Your streak saver was not used. Try again.");
        setState("error");
      });
  };
  const missed = new Date(`${offer.day}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
  return (
    <div className={s.screen} role="dialog" aria-modal="true" aria-labelledby="saver-title">
      <div
        ref={card}
        className={`${lib.glass} ${s.card}`}
        data-kept={state === "kept" || undefined}
      >
        <div className={s.who} aria-hidden="true">
          <span className={s.flame}>
            {/* the missed day has burned it down to its ember; the saver brings the flame back */}
            <StreakFlame days={state === "kept" ? Math.max(run, 3) : 0} kept />
          </span>
          {/* Karman looks down at it, then up at the student; when it flares up, he is glad */}
          <Karman feeling={state === "kept" ? "glad" : "hopeful"} size={130} narrow={124} />
        </div>
        <h2 id="saver-title">{state === "kept" ? "Streak kept" : "Keep your streak?"}</h2>
        {state !== "kept" && (
          <p>
            You missed {missed}.
            <small>
              You have {offer.held} {offer.held === 1 ? "saver" : "savers"}.
            </small>
          </p>
        )}
        {state === "error" && (
          <p className={s.error} role="alert">
            {error}
          </p>
        )}
        {state !== "kept" && (
          <div className={s.pair}>
            <button
              type="button"
              className={`${kit.go} ${s.keep}`}
              disabled={state === "busy"}
              onClick={keep}
              autoFocus
            >
              <span>{state === "busy" ? "Keeping it" : "Use a Streak saver"}</span>
            </button>
            <button
              type="button"
              className={s.later}
              disabled={state === "busy"}
              onClick={() => {
                close();
              }}
            >
              Not now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
