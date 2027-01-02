"use client";
// What a full-length exam is and is for, said once (founder, 2026-12-19: clear and short, an overview,
// not sales copy): four tiles (adaptive and scored like the SAT, the weak skills it shows, the
// predicted score, three per week), each with a small copy of one of Karman's own marks, and Karman
// the fox looking in upside down from the top right corner. The first time a student who can take a numbered exam opens the Exams page, this
// card tells them. "Got it" (or Esc) puts it away for good on this device. The limit itself is
// src/lib/exams/start-rule.ts; the grading is the engine in src/lib/sat-engine.
import { useEffect, useRef } from "react";
import { Fox } from "@/components/portal/Fox";
import kit from "@/components/portal-kit/kit.module.css";
import { EXAMS_PER_WEEK } from "@/lib/exams/start-rule";
import { AdaptiveArt, ScoreArt, SkillsArt, WeekArt } from "./ExamIntroArt";
import s from "./exam-intro.module.css";

export const EXAM_INTRO_SEEN = "kp:exam-rule-seen";

export function ExamIntro({
  tutored,
}: {
  /** Cohort and Private: the tutor says when each exam is taken. */
  tutored: boolean;
}) {
  const sheet = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let seen = false;
    try {
      seen = window.localStorage.getItem(EXAM_INTRO_SEEN) !== null;
    } catch {
      // storage is off (a private window): say it once per visit
    }
    if (!seen && sheet.current && !sheet.current.open) {
      sheet.current.showModal();
      // opening puts the focus on "Got it", at the foot: on a small phone that scrolled the heading away
      sheet.current.scrollTop = 0;
    }
  }, []);

  const remember = () => {
    try {
      window.localStorage.setItem(EXAM_INTRO_SEEN, "1");
    } catch {
      // nothing to keep it in
    }
  };

  return (
    <dialog ref={sheet} className={s.intro} aria-labelledby="exam-intro-title" onClose={remember}>
      <div className={s.peek} aria-hidden="true">
        <div className={s.fox}>
          <Fox size={116} />
        </div>
      </div>
      <h2 className={s.title} id="exam-intro-title">
        Full-length exams
      </h2>
      <ul className={s.tiles}>
        <li className={s.tile}>
          <AdaptiveArt />
          <b>Adaptive</b>
          <p>
            Module 2 gets harder or easier based on Module 1. Scored using the same algorithm as the
            SAT.
          </p>
        </li>
        <li className={s.tile}>
          <SkillsArt />
          <b>Weak skills</b>
          <p>Your results list the skills that cost you the most points.</p>
        </li>
        <li className={s.tile}>
          <ScoreArt />
          <b>Predicted score</b>
          <p>It starts after two exams. Each exam after that updates it.</p>
        </li>
        <li className={s.tile}>
          <WeekArt />
          <b>{EXAMS_PER_WEEK} per week</b>
          <p>
            {tutored
              ? `Your tutor schedules them, up to ${EXAMS_PER_WEEK} exams per week.`
              : `Start on any day, up to ${EXAMS_PER_WEEK} exams per week.`}{" "}
            Once started, the clock runs to the end.
          </p>
        </li>
      </ul>
      <button
        type="button"
        className={kit.go}
        onClick={() => {
          // kept here as well: the dialog's close event comes a moment later
          remember();
          sheet.current?.close();
        }}
      >
        <span>Got it</span>
      </button>
    </dialog>
  );
}
