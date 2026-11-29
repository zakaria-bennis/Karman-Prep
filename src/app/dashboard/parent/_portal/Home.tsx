"use client";

// Home: a ten-second read (founder, 2026-11-30: "less cluttered ... visually balanced, centered").
// Even modules in an even grid, each one figure with a two-word name:
//   Week       days practiced of the last 7, with the week as bars, colored by how the week went
//   Score      the predicted score, its change, and the road from the start to the target
//   Skills     the 72 skills as one ring in the level colors
//   Guarantee  on track or not, with the one thing that needs the parent (Cohort and Private)
//   Next       the next session on its living painted photo, with Move
//   Tutor      the tutor's latest note, and Write
// The heading says "Needs you" only when something does.
import type { ReactNode } from "react";
import { scoreOf, verdictOf, weekOf, duration, type Verdict } from "@/lib/parent/view";
import { Empty, NextSession, Piece, dayWord } from "./bits";
import { useChild, useParent } from "./context";
import { STATE_WORD, alertsOf } from "./Guarantee";
import { ScoreRoad, SkillRing, StateMark, WeekStrip, type Tone } from "./figures";
import styles from "./styles";

const VERDICT_TONE: Record<Verdict, Tone> = {
  "on-track": "good",
  attention: "warn",
  quiet: "calm",
  new: "calm",
};

const STATUS_WORD: Record<Verdict, string> = {
  "on-track": "On track",
  attention: "Needs you",
  quiet: "Quiet week",
  new: "Getting started",
};

function Module({
  title,
  action,
  children,
  className = "",
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Piece title={title} action={action} className={`${styles.module} ${className}`}>
      {children}
    </Piece>
  );
}

function More({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={styles.more} onClick={onClick}>
      {children}
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
      </svg>
    </button>
  );
}

export function Home() {
  const child = useChild();
  const { go, ask } = useParent();
  const verdict = verdictOf(child);
  const week = weekOf(child.student);
  const score = scoreOf(child.student);
  const next = child.upcoming[0];
  const note = child.notes[0];
  const g = child.guarantee;
  const p = child.promise;
  const pTone: Tone = !p
    ? "calm"
    : p.state === "lost"
      ? "bad"
      : p.state === "attention"
        ? "warn"
        : p.state === "on-track"
          ? "good"
          : "calm";

  const modules: ReactNode[] = [
    <Module
      key="week"
      title="This week"
      action={child.daily ? <More onClick={() => go("day")}>Today</More> : undefined}
    >
      <p className={styles.status} data-tone={VERDICT_TONE[verdict]}>
        <StateMark tone={VERDICT_TONE[verdict]} size={22} />
        {STATUS_WORD[verdict]}
      </p>
      <p className={styles.figure}>
        {week.days}
        <small>of 7 days</small>
      </p>
      <WeekStrip child={child} />
      <p className={styles.foot}>
        {week.minutes ? `${duration(week.minutes)} practiced` : "No practice yet"}
      </p>
    </Module>,

    <Module key="score" title="Score" action={<More onClick={() => go("progress")}>Progress</More>}>
      {score.now !== null && score.first !== null ? (
        <>
          <p className={styles.figure}>
            {score.now}
            {score.change ? (
              <small data-tone={score.change > 0 ? "good" : "bad"}>
                {score.change > 0 ? `+${score.change}` : `−${-score.change}`}
              </small>
            ) : null}
          </p>
          <ScoreRoad start={score.first} now={score.now} target={g?.target ?? null} />
        </>
      ) : (
        <>
          <p className={styles.figure}>{score.first ?? "None yet"}</p>
          <Empty>
            {score.first !== null
              ? "One more exam for a prediction"
              : "Starts after the first full exam"}
          </Empty>
        </>
      )}
    </Module>,

    <Module key="skills" title="Skills" action={<More onClick={() => go("progress")}>All</More>}>
      <SkillRing child={child} />
    </Module>,
  ];

  if (child.guaranteed && p)
    // what needs the parent comes right after the week; a calm guarantee waits its turn
    modules.splice(
      p.state === "lost" || p.state === "attention" ? 1 : modules.length,
      0,
      <Module
        key="guarantee"
        title="Guarantee"
        action={<More onClick={() => go("guarantee")}>Details</More>}
      >
        <p className={styles.status} data-tone={pTone}>
          <StateMark tone={pTone} size={22} />
          {STATE_WORD[p.state]}
        </p>
        {g?.needed ? (
          <p className={styles.figure}>
            +{g.gained}
            <small>of +{g.needed}</small>
          </p>
        ) : (
          <p className={styles.figure}>
            {p.requirements.filter((r) => r.state === "met" || r.state === "ok").length}
            <small>of {p.requirements.length} kept</small>
          </p>
        )}
        {p.missing.length > 0 ? (
          <ul className={styles.alerts}>
            {alertsOf(p)
              .slice(0, 2)
              .map((a) => (
                <li key={a.say} data-tone={a.tone}>
                  <StateMark tone={a.tone} size={18} />
                  {a.say}
                </li>
              ))}
          </ul>
        ) : (
          <p className={styles.foot}>Every requirement kept</p>
        )}
      </Module>
    );

  if (next)
    modules.push(
      <div key="next" className={styles.module}>
        <NextSession
          session={next}
          actions={
            child.private ? (
              <button
                type="button"
                className={styles.glassBtn}
                onClick={() => ask({ kind: "move_session", sessionId: next.id })}
              >
                Move
              </button>
            ) : null
          }
        />
      </div>
    );
  else if (child.private)
    modules.push(
      <Module key="next" title="Next session">
        <p className={styles.figure}>None</p>
        <button type="button" className={styles.go} onClick={() => ask({ kind: "book_session" })}>
          Book
        </button>
      </Module>
    );

  modules.push(
    <Module
      key="tutor"
      title={child.tutor ?? "Tutor"}
      action={
        child.guaranteed || child.tutor ? <More onClick={() => go("chat")}>Chat</More> : undefined
      }
    >
      {note ? (
        <blockquote className={styles.note2}>
          <p>{note.body}</p>
          <footer>{dayWord(note.at)}</footer>
        </blockquote>
      ) : (
        <Empty>
          {child.guaranteed ? "A note after each session" : "Questions? We answer within a day"}
        </Empty>
      )}
      <button type="button" className={styles.go} onClick={() => ask({ kind: "message" })}>
        {child.tutor ? `Write to ${child.tutor}` : "Write to us"}
      </button>
    </Module>
  );

  return (
    <div className={styles.modules} data-count={modules.length}>
      {modules}
    </div>
  );
}
