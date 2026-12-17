"use client";

// Home: a ten-second read (founder, 2026-11-30: "less is more ... less scattering"). Four even
// modules, each one figure from the portals' shared kit:
//   This week  on track or not, days practiced, and the week as bars of minutes
//   Score      the predicted score, the road from the start to the target, and the guarantee in a line
//   Skills     the 72 skills as the Library's ring
//   Tutor      the next session on its painted photo, the latest note, and Write
import type { ReactNode } from "react";
import { Pill, Stat, glass } from "@/components/portal-kit/kit";
import { startMissingLine } from "@/lib/guarantee/start-words";
import { signed } from "@/components/portal-kit/format";
import { scoreOf, verdictOf, weekOf, VERDICT, type Verdict } from "@/lib/parent/view";
import { Empty, NextSession, Piece } from "./bits";
import { useChild, useParent } from "./context";
import { STATE_TONE, STATE_WORD, alertsOf } from "./Guarantee";
import { RoadFact, ScoreRoad, SkillRing, StateMark, WeekBars, type Tone } from "./figures";
import { roadOf } from "@/lib/parent/guarantee";
import styles from "./styles";

const VERDICT_TONE: Record<Verdict, Tone> = {
  "on-track": "good",
  attention: "warn",
  quiet: "calm",
  new: "calm",
};

function Module({
  title,
  action,
  children,
  label,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  label?: string;
}) {
  return (
    <Piece title={title} action={action} label={label} className={styles.module}>
      {children}
    </Piece>
  );
}

const ARROW = (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
  </svg>
);

function More({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={styles.more} onClick={onClick}>
      {children}
      {ARROW}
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
  // the gain beside the predicted score is measured from the guarantee's official start, or not shown
  // (one start on the card, never the first exam beside the start)
  const road = roadOf(g ?? null);
  const gain = g?.baseline != null && score.now !== null ? score.now - g.baseline : null;
  const p = child.guaranteed ? child.promise : null;
  const alert = p ? alertsOf(p)[0] : undefined;

  return (
    <div className={styles.homeStack}>
      {child.start === "none" ? (
        // the guarantee has no official start yet: said first, until the placement exam or a score
        // report is in (founder, 2026-12-08)
        <button
          type="button"
          className={`${glass} ${styles.startLine}`}
          onClick={() => go("guarantee")}
        >
          <StateMark tone="calm" size={20} />
          <span>{startMissingLine(child.firstName)}</span>
          {ARROW}
        </button>
      ) : null}
      <div className={styles.modules}>
        <Module
          label="This week"
          title={
            <span className={styles.titled}>
              This week
              <Pill tone={VERDICT_TONE[verdict]}>{VERDICT[verdict]}</Pill>
            </span>
          }
          action={child.daily ? <More onClick={() => go("day")}>Today</More> : undefined}
        >
          <Stat hero value={week.days} unit="of 7 days" label="Practiced" />
          <WeekBars child={child} />
        </Module>

        <Module
          label="Score"
          title={
            <span className={styles.titled}>
              Score
              {p ? <Pill tone={STATE_TONE[p.state]}>{STATE_WORD[p.state]}</Pill> : null}
            </span>
          }
          action={<More onClick={() => go("progress")}>Progress</More>}
        >
          {score.now !== null && score.first !== null ? (
            <>
              <Stat
                hero
                value={
                  <>
                    {score.now}
                    {gain ? (
                      <small className={styles.change} data-tone={gain > 0 ? "good" : "bad"}>
                        {signed(gain)}
                      </small>
                    ) : null}
                  </>
                }
                label="Predicted"
              />
              {road ? (
                // the guarantee's official start to its target, the predicted score between
                <ScoreRoad start={road.start} now={score.now} target={road.target} />
              ) : g?.baseline != null ? (
                // an official start with no points target: the start as a plain fact, no bar
                <RoadFact name="Start" value={g.baseline} />
              ) : (
                // no official start yet: nothing that reads as progress toward a guarantee
                <RoadFact name="First exam" value={score.first} />
              )}
            </>
          ) : (
            <>
              <Stat
                hero
                value={score.first ?? "None yet"}
                label={score.first ? "First exam" : "Predicted"}
              />
              <p className={styles.foot}>
                {score.first !== null
                  ? "One more exam for a prediction"
                  : "Starts after the first full exam"}
              </p>
            </>
          )}
          {p ? (
            <button type="button" className={styles.promiseLine} onClick={() => go("guarantee")}>
              {alert ? <StateMark tone={alert.tone} size={18} /> : null}
              <span>{alert ? alert.say : "Guarantee"}</span>
              {ARROW}
            </button>
          ) : null}
        </Module>

        <Module title="Skills" action={<More onClick={() => go("progress")}>All</More>}>
          <SkillRing child={child} />
        </Module>

        <Module
          title={child.tutor ?? "Tutor"}
          action={
            child.guaranteed || child.tutor ? (
              <More onClick={() => go("chat")}>Chat</More>
            ) : undefined
          }
        >
          {next ? (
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
          ) : null}
          {note ? (
            <blockquote className={styles.note2}>
              <p>{note.body}</p>
            </blockquote>
          ) : next ? null : (
            <Empty>
              {child.guaranteed ? "A note after each session" : "Questions? We answer within a day"}
            </Empty>
          )}
          {!next && child.private ? (
            <button
              type="button"
              className={styles.go}
              onClick={() => ask({ kind: "book_session" })}
            >
              Book a session
            </button>
          ) : (
            <button type="button" className={styles.go} onClick={() => ask({ kind: "message" })}>
              {child.tutor ? `Write to ${child.tutor}` : "Write to us"}
            </button>
          )}
        </Module>
      </div>
    </div>
  );
}
