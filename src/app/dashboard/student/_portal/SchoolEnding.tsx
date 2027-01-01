"use client";
// At the top of Today, for a student whose school's time is nearly over and who has no plan of their own:
// the day, and what they have after it (src/lib/school/ending.ts says when).
import { useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { SCHOOL_PLAN } from "@/lib/marketing/offer";
import { actionEndingSeen } from "@/lib/school/ending-actions";
import { formatLongDate } from "@/lib/school/terms";
import lib from "./library.module.css";
import { usePortalData } from "./portalData";
import styles from "./classMeetings.module.css";

export function SchoolEnding() {
  const ending = usePortalData()?.schoolEnding;
  const [away, setAway] = useState<string | null>(null);
  if (!ending || away === ending.key) return null;
  return (
    <section className={`${lib.glass} ${styles.ending}`} aria-label="Your school's license">
      <div>
        <h2>Your school&rsquo;s Karman license ends {formatLongDate(ending.day)}</h2>
        <p>
          You have full access through that day. Your account then moves to the Free plan, with{" "}
          {SCHOOL_PLAN.newQuestions} new practice questions. Your scores, mistakes and progress stay
          in your account. For questions about your access, contact your school&rsquo;s IT
          department.
        </p>
      </div>
      <button
        type="button"
        className={kit.quiet}
        onClick={() => {
          setAway(ending.key);
          // not kept: it is said again the next time the page opens
          void actionEndingSeen(ending.key).catch(() => null);
        }}
      >
        Close
      </button>
    </section>
  );
}
