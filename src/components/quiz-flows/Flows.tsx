"use client";
// One client entry per flow, so each page passes plain data and the right server action is bound
// here (server actions cannot be wrapped in closures across the server/client boundary).
import { useCallback, useLayoutEffect, useState } from "react";
import {
  actionDiagnosticBegun,
  actionOpenDailyTen,
  actionStartDiagnostic,
  actionStartDomainQuiz,
  actionStartPracticeSet,
  actionStartTimeTrial,
} from "@/app/learn/quiz-run-actions";
import {
  barLine,
  formatClock,
  trialLevel,
  trialSeconds,
  trialSectionTitle,
  type TrialSection,
  type TrialStart,
} from "@/lib/student/time-trial";
import { markBegun, wasBegun } from "@/components/level-check/ahead";
import type { RunView } from "@/lib/assembler/run-types";
import { FlowFrame, Message } from "./FlowFrame";
import { RunPlayer } from "./RunPlayer";
import { SetStart } from "./SetScreens";
import type { ShellUser } from "./types";

export function DailyTenFlow({ user, shuffleSeed }: { user: ShellUser; shuffleSeed: string }) {
  return (
    <RunPlayer
      user={user}
      title="Daily 10"
      open={actionOpenDailyTen}
      shuffleSeed={shuffleSeed}
      exitHref="/dashboard/student"
    />
  );
}

export function PracticeSetFlow({
  user,
  skillId,
  name,
  domain,
  subject,
  level,
  questions,
  exitHref,
  lessonHref,
}: {
  user: ShellUser;
  skillId: string;
  /** The skill's own name, for the start screen. */
  name: string;
  domain: string;
  subject: "math" | "reading";
  /** The student's level in the skill before the set (the engine's 0 to 4). */
  level: number;
  /** How many questions a set has. */
  questions: number;
  exitHref: string;
  lessonHref: string | null;
}) {
  const open = useCallback(() => actionStartPracticeSet({ skillId }), [skillId]);
  return (
    <RunPlayer
      user={user}
      title="Practice set"
      open={open}
      exitHref={exitHref}
      lessonHref={lessonHref}
      bare
      intro={(start, pending) => (
        <SetStart
          name={name}
          domain={domain}
          subject={subject}
          level={level}
          questions={questions}
          onStart={start}
          busy={pending}
          exitHref={exitHref}
          lessonHref={lessonHref}
        />
      )}
      againHref={`/learn/set/${encodeURIComponent(skillId)}?again=${Date.now()}`}
    />
  );
}

export function DomainQuizFlow({
  user,
  domainId,
  label,
  exitHref,
}: {
  user: ShellUser;
  domainId: string;
  label: string;
  exitHref: string;
}) {
  const open = useCallback(() => actionStartDomainQuiz({ domainId }), [domainId]);
  return (
    <RunPlayer
      user={user}
      title={`${label} quiz`}
      open={open}
      exitHref={exitHref}
      intro={(start, pending) => (
        <Message
          title={`${label} quiz`}
          text="About 12 questions across this Domain's skills. Each answer is checked as you go. A skill moves up a level when every question on it is right."
          action={{ onClick: start, label: pending ? "Loading" : "Start the quiz" }}
          back={{ href: exitHref, label: "Back" }}
        />
      )}
    />
  );
}

export function TimeTrialFlow({
  user,
  section,
  start,
  resumable,
  exitHref,
  shuffleSeed,
}: {
  user: ShellUser;
  section: TrialSection;
  start: TrialStart;
  resumable: boolean;
  exitHref: string;
  shuffleSeed: string;
}) {
  const open = useCallback(() => actionStartTimeTrial({ section }), [section]);
  const name = trialSectionTitle(section);
  return (
    <RunPlayer
      user={user}
      title="Time trial"
      open={open}
      shuffleSeed={shuffleSeed}
      exitHref={exitHref}
      againHref={`/learn/time-trial?section=${section}&again=${Date.now()}`}
      intro={
        resumable
          ? undefined
          : (begin, pending) => (
              <Message
                title={`${name}, Level ${trialLevel(start.multiplier)}`}
                text={`One module against the clock: ${formatClock(trialSeconds(section, start.multiplier))} for the module. The clock starts when you do. At zero the round ends and scores what you answered. ${barLine(start.baseline)} Hold it and the next level is yours.`}
                action={{ onClick: begin, label: pending ? "Loading" : "Start the round" }}
                back={{ href: exitHref, label: "Back" }}
              />
            )
      }
    />
  );
}

/** Counted once the student begins, not when it is made ready ahead. */
const begun = (run: RunView) => {
  markBegun(run.id);
  void actionDiagnosticBegun().catch(() => undefined);
};

export function DiagnosticFlow({
  user,
  saved,
  retake = false,
}: {
  user: ShellUser;
  /** The level check as it stands, when there is one: begun, finished, or only made ready ahead. */
  saved: RunView | null;
  /** An admin granted a retake of a finished level check: ask before it begins. */
  retake?: boolean;
}) {
  // one made ready ahead asks for its press here, unless it was pressed on the screen before, or this is a
  // reload; only this browser knows which, so nothing shows until it has said
  const underway = !!saved && (!!saved.completedAt || saved.answered > 0);
  const [on, setOn] = useState<RunView | null | undefined>(underway || !saved ? saved : undefined);
  useLayoutEffect(() => {
    if (saved && !underway) setOn(wasBegun(saved.id) ? saved : null);
  }, [saved, underway]);
  const open = useCallback(() => actionStartDiagnostic({ ahead: true }), []);
  const ahead = useCallback(
    async () => (saved ? ({ ok: true, value: saved } as const) : open()),
    [saved, open]
  );
  if (on === undefined) return <FlowFrame user={user}>{null}</FlowFrame>;
  return (
    <RunPlayer
      key={on ? "on" : "intro"}
      user={user}
      title="Level check"
      open={open}
      initial={on}
      // a retake is only used up once it is asked for
      ahead={retake ? undefined : ahead}
      onBegin={begun}
      exitHref="/dashboard/student"
      intro={(start, pending) =>
        retake ? (
          <Message
            title="Start your retake"
            text="A new level check, timed like your first: Reading and Writing, a break, then Math."
            action={{ onClick: start, label: pending ? "Loading" : "Start your retake" }}
            back={{ href: "/dashboard/student", label: "Back" }}
          />
        ) : (
          <Message
            title="Let's find your score"
            text="You'll answer 22 questions in about 30 minutes: Reading and Writing first, then a short break, then Math. At the end you see your estimated SAT score and the skills costing you points."
            action={{ onClick: start, label: pending ? "Loading" : "Start my level check" }}
            back={{ href: "/dashboard/student", label: "Not now" }}
          />
        )
      }
    />
  );
}
