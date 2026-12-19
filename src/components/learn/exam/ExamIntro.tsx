"use client";
// The rule for starting an exam, said once (founder, 2026-12-18: nobody introduced students to it;
// 2026-12-19: any day, three in any 7 days, src/lib/exams/start-rule.ts). The first time a student
// who can take a numbered exam opens the Exams page, this card tells them. "Got it" (or Esc) puts it
// away for good on this device.
import { useEffect, useRef } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { EXAMS_PER_WEEK } from "@/lib/exams/start-rule";
import { CalendarIcon, ClockIcon, ThreeIcon, TutorIcon } from "./exam-icons";
import s from "./exam-list.module.css";

export const EXAM_INTRO_SEEN = "kp:exam-rule-seen";

export function ExamIntro({
  tutored,
}: {
  /** Cohort and Private: the tutor says when each exam is taken, never on a class or session day. */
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
    if (!seen && sheet.current && !sheet.current.open) sheet.current.showModal();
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
      <p className={s.eyebrow} id="exam-intro-title">
        Full-length exams
      </p>
      <p className={s.introDay}>Any day</p>
      <p className={s.introHours}>{EXAMS_PER_WEEK} in any 7 days</p>
      <ul className={s.introList}>
        <li>
          <span className={s.round}>
            <CalendarIcon />
          </span>
          Start an exam on any day of the week.
        </li>
        <li>
          <span className={s.round}>
            <ThreeIcon />
          </span>
          You can start {EXAMS_PER_WEEK} in any 7 days.
        </li>
        {tutored ? (
          <li>
            <span className={s.round}>
              <TutorIcon />
            </span>
            Your tutor schedules yours, never on a class or session day.
          </li>
        ) : (
          <li>
            <span className={s.round}>
              <ClockIcon />
            </span>
            Once you start, the clock runs to the end.
          </li>
        )}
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
