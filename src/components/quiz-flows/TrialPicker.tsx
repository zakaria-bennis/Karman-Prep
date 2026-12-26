// The time trial start screen: pick a section. Each row names the round, the time on the clock
// and the pace. Server-safe (no hooks), drawn inside the quiz-flow frame.
import Link from "next/link";
import { Card, Row, SectionHeader } from "@/components/portal";
import type { TrialStatus } from "@/lib/assembler/time-trial-run";
import { TIME_TRIAL } from "@/lib/student/quiz-routes";
import {
  TRIAL_MODULE,
  accuracyBar,
  formatClock,
  formatPercent,
  trialLevel,
  trialSeconds,
  trialSectionTitle,
} from "@/lib/student/time-trial";
import s from "./flows.module.css";

export function TrialPicker({ status, exitHref }: { status: TrialStatus[]; exitHref: string }) {
  return (
    <Card>
      <section className={s.message} aria-labelledby="trial-pick">
        <SectionHeader title="Time trials" />
        <p className="kp-meta" id="trial-pick">
          One section against the clock. Level 1 is at the real SAT time. Finish a round in time
          with your usual accuracy and the next level gives you less. Your bar comes from your own
          untimed accuracy in that section, so going faster never costs you points.
        </p>
        <div>
          {status.map(({ section, start, open, last }) => (
            <Row
              key={section}
              title={trialSectionTitle(section)}
              sub={`Level ${trialLevel(start.multiplier)}: ${formatClock(trialSeconds(section, start.multiplier))} for ${TRIAL_MODULE[section].questions} questions. Keep at least ${formatPercent(accuracyBar(start.baseline))} right${last ? `. Last round ${last.correct} of ${last.questions}` : ""}`}
              href={`${TIME_TRIAL.path}?section=${section}`}
              right={open ? "Resume" : "Start"}
            />
          ))}
        </div>
        <div className={s.actions}>
          <Link className="kp-link" href={exitHref}>
            Back to the Library
          </Link>
        </div>
      </section>
    </Card>
  );
}
