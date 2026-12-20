"use client";
// What a full-length exam is and is for, said once (founder, 2026-12-19: what exams are for, what ours
// are, the skills they cover, the predicted score, and three per week). The first time a student who
// can take a numbered exam opens the Exams page, this card tells them. "Got it" (or Esc) puts it away
// for good on this device. The limit itself is src/lib/exams/start-rule.ts.
import { useEffect, useRef } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { MODULE_INFO, MODULE_ORDER } from "@/lib/exams/plan";
import { EXAMS_PER_WEEK } from "@/lib/exams/start-rule";
import { CalendarIcon, ChartIcon, ClockIcon, FlagIcon, SkillsIcon, TutorIcon } from "./exam-icons";
import s from "./exam-list.module.css";

export const EXAM_INTRO_SEEN = "kp:exam-rule-seen";

const MINUTES = MODULE_ORDER.reduce((sum, key) => sum + MODULE_INFO[key].minutes, 0);
const QUESTIONS = MODULE_ORDER.reduce((sum, key) => sum + MODULE_INFO[key].size, 0);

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
      <p className={s.eyebrow}>Exams</p>
      <p className={s.introDay} id="exam-intro-title">
        Full-length
      </p>
      <ul className={s.introList}>
        <li>
          <span className={s.round}>
            <FlagIcon />
          </span>
          A full practice run of test day, start to finish.
        </li>
        <li>
          <span className={s.round}>
            <ClockIcon size={20} />
          </span>
          Timed and adaptive: {QUESTIONS} questions in {Math.floor(MINUTES / 60)} h {MINUTES % 60}{" "}
          min.
        </li>
        <li>
          <span className={s.round}>
            <SkillsIcon />
          </span>
          It covers many skills at once and shows which to reinforce.
        </li>
        <li>
          <span className={s.round}>
            <ChartIcon />
          </span>
          Each exam updates your predicted score.
        </li>
        <li>
          <span className={s.round}>{tutored ? <TutorIcon /> : <CalendarIcon />}</span>
          {tutored
            ? `Your tutor schedules yours, up to ${EXAMS_PER_WEEK} exams per week.`
            : `You can start ${EXAMS_PER_WEEK} exams per week.`}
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
