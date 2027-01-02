// A time trial's pacing on its ending: a bar a question, and the SAT's own pace drawn across them.
// The bars and the line are measured by one function (`share`) in one box (.plot), so the line always says
// which answers were slower than the SAT's pace, and never leaves the panel (2026-12-28: the bars used
// 190 px and the line 220 px plus 30, so the line stood above the panel after a fast round).
import { formatClock } from "@/lib/student/time-trial";
import type { EndView } from "./end-view";
import o from "./activityEnd.module.css";

type Trial = NonNullable<EndView["trial"]>;
type Props = {
  answers: EndView["answers"];
  trial: Pick<Trial, "testPace" | "usedSeconds" | "limitSeconds" | "accuracy">;
};

export function PaceBars({ answers, trial }: Props) {
  const longest = Math.max(1, trial.testPace, ...answers.map((a) => a.seconds ?? 0));
  const share = (seconds: number) => `${(seconds / longest) * 100}%`;
  const missed = answers.flatMap((a, i) => (a.ok ? [] : [i + 1]));
  return (
    <div className={o.pacing} aria-label="Seconds a question">
      {/* as wide as its bars at their widest, so the line ends where they do */}
      <div className={o.plot} style={{ maxWidth: answers.length * 40 - 6 }}>
        {answers.map((a, i) => (
          <span
            key={i}
            data-answer
            data-bar
            data-ok={a.ok || undefined}
            style={{ height: share(a.seconds ?? 0) }}
            title={`Question ${i + 1}: ${a.seconds ?? 0}s, ${a.ok ? "correct" : "missed"}`}
          />
        ))}
        <i data-pace style={{ bottom: share(trial.testPace) }} aria-hidden="true" />
      </div>
      <small className={o.barsKey}>
        {formatClock(trial.usedSeconds)} of {formatClock(trial.limitSeconds)},{" "}
        {Math.round(trial.accuracy * 100)}% right. Line: the SAT&rsquo;s pace
      </small>
      {missed.length > 0 && <p className="sr-only">Missed: {missed.join(", ")}</p>}
    </div>
  );
}
