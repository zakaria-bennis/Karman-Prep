"use client";
// At the top of Today, once, for a student whose plan is over (src/lib/portal/plan-word.ts says when): one line
// after Pro, their own or one that came with a school or a tutor; after a Cohort, what they keep and what comes next.
import Link from "next/link";
import { useState } from "react";
import { ROUTES } from "@/components/site/routes";
import kit from "@/components/portal-kit/kit.module.css";
import { formatLongDate } from "@/lib/school/terms";
import { COHORT_SCHOLARSHIP } from "@/lib/marketing/offer";
import type { PlanEndWord } from "@/lib/portal/plan-word";
import { actionPlanEndSeen } from "@/lib/portal/plan-word-actions";
import { settingsHref } from "@/lib/portal/settings-rules";
import lib from "./library.module.css";
import { usePortalData } from "./portalData";
import styles from "./classMeetings.module.css";

const TITLE: Record<PlanEndWord["planId"], (day: string) => string> = {
  pro: (day) => `Your Pro plan ended ${day}`,
  cohort: () => "Your Cohort is over",
  school: (day) => `Pro from your school ended ${day}`,
  tutor: (day) => `Pro from your tutor ended ${day}`,
};

export function PlanEnded() {
  const data = usePortalData();
  const end = data?.planEnd;
  const [away, setAway] = useState<string | null>(null);
  if (!end || away === end.key) return null;
  const cohort = end.planId === "cohort";
  const seat = end.planId === "school" || end.planId === "tutor";
  return (
    <section className={`${lib.glass} ${styles.ending}`} aria-label="Your plan">
      <div>
        <h2>{TITLE[end.planId](formatLongDate(end.day))}</h2>
        {seat ? (
          <p>
            You&rsquo;ve lost access to your Pro membership. All your progress is still saved under
            the same account.
          </p>
        ) : (
          <p>You&rsquo;re on Free now. You keep everything you&rsquo;ve done.</p>
        )}
        {cohort && (
          <ul>
            {data?.scholarship && (
              <li>
                Official score out? <Link href={settingsHref("scholarship")}>Send your report</Link>{" "}
                for {COHORT_SCHOLARSHIP.name}.
              </li>
            )}
            <li>
              Didn&rsquo;t gain what we guarantee?{" "}
              <Link href={ROUTES.guarantee}>See what you get back</Link>.
            </li>
          </ul>
        )}
      </div>
      <button
        type="button"
        className={kit.quiet}
        onClick={() => {
          setAway(end.key);
          // not kept: it is said again the next time the page opens
          void actionPlanEndSeen(end.key).catch(() => null);
        }}
      >
        Got it
      </button>
    </section>
  );
}
