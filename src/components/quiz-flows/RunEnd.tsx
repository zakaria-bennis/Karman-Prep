"use client";
// Result screens in the painting style, one per kind of run. Tokens show only here.
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { CardMark } from "@/app/dashboard/student/_portal/cards/CardMark";
import { Card, Cta, Num, Ring, SectionHeader, levelName } from "@/components/portal";
import { shownLevel } from "./shown-level";
import type { RunView, SkillMove } from "@/lib/assembler/run-types";
import { AnswerShapes, LevelChanges, type LevelChange } from "./LevelBanner";
import { FlowFrame } from "./FlowFrame";
import { LevelCheckReport } from "./LevelCheckReport";
import { SetEnd } from "./SetScreens";
import { TestReport } from "./TestReport";
import { TrialEnd } from "./TrialEnd";
import type { ShellUser } from "./types";
import s from "./flows.module.css";

// The Daily 10 ending carries the companion engine and the box; load it only when a Daily
// 10 ends, so the diagnostic and other runs that share this file stay light.
const DailyTenEnd = dynamic(() => import("./DailyTenEnd").then((m) => m.DailyTenEnd));

export function answersOf(run: RunView) {
  return run.sections.flatMap((section) =>
    section.questions.map((q) => ({ id: q.id, correct: !!run.reviews[q.id]?.isCorrect }))
  );
}

/** The skill to practice next: the lowest level touched, then the most missed. */
export function weakestSkill(skills: readonly SkillMove[]): SkillMove | null {
  return (
    [...skills].sort(
      (a, b) =>
        a.to - b.to || a.right / a.total - b.right / b.total || a.label.localeCompare(b.label)
    )[0] ?? null
  );
}

/** Top three skills with their level cards; "See all" opens the rest in place. */
export function SkillsMoved({
  skills,
  title = "Skills that moved",
}: {
  skills: SkillMove[];
  title?: string;
}) {
  const [all, setAll] = useState(false);
  if (!skills.length) return null;
  const shown = all ? skills : skills.slice(0, 3);
  return (
    <Card>
      <SectionHeader title={title} note={`${skills.length}`} />
      <ul className={s.skillList}>
        {shown.map((skill) => (
          <li key={skill.skillId}>
            <CardMark level={shownLevel(skill.to)} size={26} />
            <span className={s.skillName}>{skill.label}</span>
            <span className={s.skillLevel}>
              {skill.to > skill.from && skill.to >= 2
                ? `Up to ${levelName(skill.to)}`
                : levelName(skill.to)}
            </span>
          </li>
        ))}
      </ul>
      {skills.length > 3 && (
        <button
          type="button"
          className={`kp-link ${s.textButton}`}
          onClick={() => setAll(!all)}
          aria-expanded={all}
        >
          {all ? "Show the top three" : `See all ${skills.length}`}
        </button>
      )}
    </Card>
  );
}

export function ScoreRing({
  right,
  total,
  label,
}: {
  right: number;
  total: number;
  label: string;
}) {
  return (
    <Ring
      value={total ? right / total : 0}
      size={148}
      width={12}
      label={`${label}: ${right} of ${total}`}
    >
      <span className={s.ringText}>
        <Num big>{right}</Num>
        <span className="kp-meta">of {total}</span>
      </span>
    </Ring>
  );
}

export function RunEnd({
  user,
  run,
  exitHref,
  lessonHref,
  againHref,
  changes = [],
}: {
  user: ShellUser;
  run: RunView;
  exitHref: string;
  lessonHref?: string | null;
  againHref?: string;
  /** Level changes collected during the run (not shown mid-run outside practice sets). */
  changes?: readonly LevelChange[];
}) {
  const result = run.result;
  if (!result) return null;
  if (run.kind === "daily-ten") return <DailyTenEnd user={user} run={run} changes={changes} />;
  if (run.kind === "diagnostic")
    return <LevelCheckReport user={user} run={run} exitHref={exitHref} keep />;
  if (run.kind === "full-test") return <TestReport user={user} run={run} exitHref={exitHref} />;
  if (run.kind === "time-trial")
    return <TrialEnd user={user} run={run} exitHref={exitHref} nextHref={againHref ?? exitHref} />;
  if (run.kind === "practice-set")
    return <SetEnd run={run} exitHref={exitHref} lessonHref={lessonHref} againHref={againHref} />;
  const next = weakestSkill(result.skills);
  return (
    <FlowFrame user={user} title={run.title}>
      <Card>
        <section className={s.hero} aria-labelledby="run-done">
          <h2 className="kp-title" id="run-done">
            Quiz complete
          </h2>
          <ScoreRing right={result.right} total={result.total} label="Right answers" />
          <AnswerShapes answers={answersOf(run)} />
          {result.tokens > 0 && (
            <p className={s.tokens}>
              <Num count>+{result.tokens}</Num> tokens
            </p>
          )}
          <LevelChanges changes={changes} />
          <div className={s.actions}>
            {next ? (
              <Cta href={`/learn/set/${encodeURIComponent(next.skillId)}`}>
                Practice {next.label}
              </Cta>
            ) : null}
            <Link className="kp-link" href={exitHref}>
              Done
            </Link>
          </div>
        </section>
      </Card>
      <SkillsMoved skills={result.skills} title="Skills in this quiz" />
    </FlowFrame>
  );
}
