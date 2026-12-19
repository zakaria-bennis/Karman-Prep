"use client";
// The Saturday rule, said once (founder, 2026-12-18: nobody introduced students to it): the first
// time a student who can take a numbered exam opens the Exams page, this card tells them when exams
// open and what an Exam pass does. "Got it" (or Esc) puts it away for good on this device.
import { useEffect, useRef } from "react";
import { PASSES } from "@/app/dashboard/student/_portal/rewardsData";
import kit from "@/components/portal-kit/kit.module.css";
import { CalendarIcon, MoonIcon, PassIcon } from "./exam-icons";
import s from "./exam-list.module.css";

const SEEN = "kp:exam-day-seen";
const PASS_PRICE = PASSES.find((p) => p.icon === "exam")?.price ?? 0;

export function ExamDayIntro() {
  const sheet = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let seen = false;
    try {
      seen = window.localStorage.getItem(SEEN) !== null;
    } catch {
      // storage is off (a private window): say it once per visit
    }
    if (!seen && sheet.current && !sheet.current.open) sheet.current.showModal();
  }, []);

  const remember = () => {
    try {
      window.localStorage.setItem(SEEN, "1");
    } catch {
      // nothing to keep it in
    }
  };

  return (
    <dialog ref={sheet} className={s.intro} aria-labelledby="exam-day-title" onClose={remember}>
      <p className={s.eyebrow} id="exam-day-title">
        Exam day
      </p>
      <p className={s.introDay}>Saturday</p>
      <p className={s.introHours}>6 am to midnight</p>
      <ul className={s.introList}>
        <li>
          <span className={s.round}>
            <CalendarIcon />
          </span>
          Full-length exams open once a week.
        </li>
        <li>
          <span className={s.round}>
            <MoonIcon />
          </span>
          Start by midnight. The clock then runs to the end.
        </li>
        <li>
          <span className={s.round}>
            <PassIcon />
          </span>
          An Exam pass opens any other day. {PASS_PRICE.toLocaleString("en-US")} coins in Rewards.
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
