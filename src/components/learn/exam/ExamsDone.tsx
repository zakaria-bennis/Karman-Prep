"use client";
// Every exam taken: what stands where the next exam would (founder, 2026-12-30: "Congratulations, you've completed
// all 20 exams" with confetti in the banner, and a button to the mistakes left, whose words are shorter on a
// phone). With no mistake left to put right there is no button.
import { useEffect, useRef } from "react";
import { StartArrow } from "@/app/dashboard/student/_portal/StartArrow";
import kit from "@/components/portal-kit/kit.module.css";
import { confetti } from "@/components/shared/confetti";
import s from "./exam-list.module.css";

export function ExamsDone({
  count,
  onReview,
}: {
  count: number;
  /** Opens the mistakes still to put right; null when none are. */
  onReview: ((from: Element) => void) | null;
}) {
  const banner = useRef<HTMLElement>(null);
  // once, as they arrive: coming back from the mistakes throws no more
  useEffect(() => confetti(banner.current, { look: "ending", pieces: 70, after: 0.3 }), []);
  return (
    <section ref={banner} className={`${s.glass} ${s.hero} ${s.done}`} aria-label="All exams taken">
      <h2 className={s.congrats}>Congratulations, you&rsquo;ve completed all {count} exams</h2>
      {onReview && (
        <button
          type="button"
          className={`${kit.go} ${kit.start}`}
          onClick={(e) => onReview(e.currentTarget)}
        >
          <span>
            Review <span className={s.wide}>your</span> mistakes
          </span>
          <StartArrow />
        </button>
      )}
    </section>
  );
}
