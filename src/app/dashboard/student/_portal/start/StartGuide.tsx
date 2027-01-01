"use client";

// The guided start (founder, 2026-12-20): what a new free student sees first, in place of a tour.
// One card of the portal's glass with three steps, the next one lit with the only colored button.
// The first step is the level check (/learn/diagnostic), which ends in an estimated SAT score; its
// result screen ticks the step (LevelCheckReport.tsx). Sent away with Later, the card
// folds to a small chip that keeps the count and opens it again. The best learning apps teach the
// product by one first task, not by pointing at the menu (prototypes research, Mobbin 2026-12-20).
import { useEffect, useRef } from "react";
import { Fox } from "@/components/portal/Fox";
import { useLevelCheckAhead } from "@/components/level-check/ahead";
import { usePortalData } from "../portalData";
import { openTrialOffer, useTrialOffer } from "../trial/offerStore";
import { foldStart, markStartDone, useStart, type StartStep } from "./startStore";
import styles from "./start.module.css";
import { START_WORDS as W } from "./words";

function Tick({ done }: { done: boolean }) {
  return (
    <span className={styles.tick} data-done={done || undefined} aria-hidden="true">
      {done && (
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path d="M5.500 12.500l4.200 4.200 8.800-9.400" />
        </svg>
      )}
    </span>
  );
}

export default function StartGuide({ enabled }: { enabled: boolean }) {
  const real = usePortalData();
  const state = useStart();
  const card = useRef<HTMLElement>(null);
  // the offer seen is the third step looked at; it stays open to press again
  const offer = useTrialOffer();
  useEffect(() => {
    if (offer) markStartDone("trial");
  }, [offer]);

  // a student who has had a plan before has no free days to try, and one in a school's class is sold nothing
  const steps = W.steps.filter((s) => s.key !== "trial" || (!real?.hadPlan && !real?.inSchool));
  const done = (k: StartStep) => state.done.includes(k);
  const next = steps.find((s) => !done(s.key))?.key ?? null;
  const count = steps.filter((s) => done(s.key)).length;
  const open = enabled && !state.folded;

  useEffect(() => {
    if (open) card.current?.focus({ preventScroll: true });
  }, [open]);

  // a new student's first step is ready before it is pressed
  const level = useLevelCheckAhead(open && !!real && next === "first");
  const act = (k: StartStep) => {
    if (k === "first") {
      if (real) void level.go();
      else markStartDone("first");
      return;
    }
    if (k === "exam") {
      markStartDone("exam");
      if (real) window.location.assign("/learn/tests");
      return;
    }
    openTrialOffer("first-visit");
  };

  if (!enabled) return null;
  return (
    <>
      {open && (
        <section
          ref={card}
          className={styles.card}
          aria-label={W.chip}
          tabIndex={-1}
          data-first={count === 0 || undefined}
        >
          <header>
            <span className={styles.fox}>
              <Fox />
            </span>
            <div>
              <h2>{next ? W.title : W.allDone}</h2>
              {count === 0 && <p>{W.say}</p>}
            </div>
            <button
              type="button"
              className={styles.fold}
              aria-label={W.close}
              onClick={() => foldStart(true)}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>
          <ol>
            {steps.map((s) => (
              <li
                key={s.key}
                data-now={s.key === next || undefined}
                data-done={done(s.key) || undefined}
              >
                <Tick done={done(s.key)} />
                <span className={styles.name}>
                  <b>{s.name}</b>
                  <small>{s.much}</small>
                </span>
                {!done(s.key) && (
                  <button
                    type="button"
                    className={s.key === next ? styles.go : styles.quiet}
                    onClick={() => act(s.key)}
                  >
                    {s.go}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
      {enabled && state.folded && next && (
        <button type="button" className={styles.chip} onClick={() => foldStart(false)}>
          <span className={styles.ring} style={{ "--part": count / steps.length } as never} />
          {W.chip}
          <b>
            {count}/{steps.length}
          </b>
        </button>
      )}
    </>
  );
}
