"use client";

// The guided start (founder, 2026-12-20): what a new free student sees first, in place of a tour.
// One card of the portal's glass with three steps, the next one lit with the only colored button.
// The first step is the two challenge questions, played from here. Sent away with Later, the card
// folds to a small chip that keeps the count and opens it again. The best learning apps teach the
// product by one first task, not by pointing at the menu (prototypes research, Mobbin 2026-12-20).
import { useEffect, useRef } from "react";
import { Fox } from "@/components/portal/Fox";
import { TODAY } from "../HomeworkChallenge";
import { usePlay } from "../play/usePlay";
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
  const { layer, play, playing } = usePlay(undefined, (finished) => {
    if (finished) markStartDone("first");
  });
  // today's challenge already answered (on another device, say) counts as the first step
  const challengeDone = real?.today.challengeDone ?? false;
  useEffect(() => {
    if (challengeDone) markStartDone("first");
  }, [challengeDone]);
  // the offer seen is the third step looked at; it stays open to press again
  const offer = useTrialOffer();
  useEffect(() => {
    if (offer) markStartDone("trial");
  }, [offer]);

  const done = (k: StartStep) => state.done.includes(k);
  const next = W.steps.find((s) => !done(s.key))?.key ?? null;
  const count = W.steps.filter((s) => done(s.key)).length;
  const open = enabled && !state.folded && playing === null;

  useEffect(() => {
    if (open) card.current?.focus({ preventScroll: true });
  }, [open]);

  const act = (k: StartStep, from: Element) => {
    if (k === "first")
      return real
        ? play({ kind: "challenge", noWorld: true }, from)
        : play({ kind: "demo", title: "First questions", questions: TODAY }, from);
    if (k === "exam") {
      markStartDone("exam");
      if (real) window.location.assign("/learn/tests");
      return;
    }
    openTrialOffer("first-visit");
  };

  if (!enabled) return layer;
  return (
    <>
      {layer}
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
            {W.steps.map((s) => (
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
                    onClick={(e) => act(s.key, e.currentTarget)}
                  >
                    {s.go}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
      {enabled && state.folded && playing === null && next && (
        <button type="button" className={styles.chip} onClick={() => foldStart(false)}>
          <span className={styles.ring} style={{ "--part": count / W.steps.length } as never} />
          {W.chip}
          <b>
            {count}/{W.steps.length}
          </b>
        </button>
      )}
    </>
  );
}
