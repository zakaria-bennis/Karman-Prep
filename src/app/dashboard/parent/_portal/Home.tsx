"use client";

// Home: the plain answer, first (research, 2026-11-17: "is it working, and are we still covered?").
//   1. The answer in two words and the week in three lines, with the last seven days as smooth bars.
//   2. The next session or class, on a living painted photograph.
//   3. The guarantee's state, for the plans that carry it.
//   4. The predicted score and where it stands against the target.
//   5. The tutor's last note, and one tap to write back.
import { motion } from "framer-motion";
import { GUARANTEE } from "@/lib/marketing/offer";
import { VERDICT, duration, scoreOf, verdictOf, weekOf, weekStory } from "@/lib/parent/view";
import { Bar, Empty, Link, NextSession, Piece, dayWord } from "./bits";
import { useChild, useParent } from "./context";
import { STATE_WORD } from "./Guarantee";
import styles from "./styles";

const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

function LastSeven() {
  const child = useChild();
  const { still } = useParent();
  const log = child.student.log ?? [];
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = child.student.days - 6 + i;
    const entry = log.find((d) => d.day === day);
    const date = new Date(Date.now() - (6 - i) * 86_400_000);
    return { minutes: entry?.minutes ?? 0, letter: DAY_LETTERS[date.getDay()], date };
  });
  const top = Math.max(30, ...days.map((d) => d.minutes));
  return (
    <figure className={styles.seven} aria-label="Minutes practiced, last 7 days">
      {days.map((d, i) => (
        <div key={i} className={styles.sevenDay}>
          <span className={styles.sevenTrack}>
            <motion.i
              initial={still ? false : { scaleY: 0 }}
              animate={{ scaleY: d.minutes / top }}
              transition={
                still
                  ? { duration: 0 }
                  : { delay: 0.12 + i * 0.05, type: "spring", stiffness: 220, damping: 24 }
              }
              data-zero={d.minutes === 0 || undefined}
            />
          </span>
          <b aria-hidden="true">{d.letter}</b>
          <span className={styles.hidden}>
            {d.date.toLocaleDateString("en-US", { weekday: "long" })}: {d.minutes}{" "}
            {d.minutes === 1 ? "minute" : "minutes"}
          </span>
        </div>
      ))}
    </figure>
  );
}

export function Home() {
  const child = useChild();
  const { go, ask } = useParent();
  const verdict = verdictOf(child);
  const story = weekStory(child);
  const week = weekOf(child.student);
  const score = scoreOf(child.student);
  const next = child.upcoming[0];
  const note = child.notes[0];
  const g = child.guarantee;
  const target = g?.target ?? null;

  return (
    <div className={styles.home}>
      <Piece
        className={styles.answer}
        label="This week"
        tint={verdict === "attention" ? "warn" : verdict === "on-track" ? "good" : undefined}
      >
        <div className={styles.answerText}>
          <p className={styles.verdict}>{VERDICT[verdict]}</p>
          <ul className={styles.story}>
            {story.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {child.daily && (
            <button type="button" className={styles.dayLink} onClick={() => go("day")}>
              Today in detail
            </button>
          )}
          {verdict === "attention" && child.promise?.missing[0] && (
            <button type="button" className={styles.flag} onClick={() => go("guarantee")}>
              {child.promise.missing[0]}
            </button>
          )}
        </div>
        <div className={styles.answerSide}>
          <LastSeven />
          <p className={styles.small}>
            {duration(week.minutes)} this week
            {week.lastMinutes > 0 && (
              <>
                <br />
                {duration(week.lastMinutes)} the week before
              </>
            )}
          </p>
        </div>
      </Piece>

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
      ) : child.private ? (
        <Piece title="Next session">
          <Empty>Nothing booked yet.</Empty>
          <button type="button" className={styles.go} onClick={() => ask({ kind: "book_session" })}>
            Book a session
          </button>
        </Piece>
      ) : null}

      {child.guaranteed && child.promise && (
        <Piece
          title="Guarantee"
          action={<Link onClick={() => go("guarantee")}>Details</Link>}
          tint={
            child.promise.state === "lost"
              ? "bad"
              : child.promise.state === "attention"
                ? "warn"
                : child.promise.state === "on-track"
                  ? "good"
                  : undefined
          }
        >
          <p className={styles.big}>{STATE_WORD[child.promise.state]}</p>
          {g?.needed ? (
            <>
              <Bar share={g.gained / g.needed} label={`${g.gained} of ${g.needed} points gained`} />
              <p className={styles.small}>
                +{g.gained} of +{g.needed} points
              </p>
            </>
          ) : g?.none ? (
            <p className={styles.small}>
              From {GUARANTEE.noGuaranteeFrom}, the promise is a higher score.
            </p>
          ) : (
            <p className={styles.small}>The target is set by the first full-length exam.</p>
          )}
        </Piece>
      )}

      <Piece title="Score" action={<Link onClick={() => go("progress")}>Progress</Link>}>
        {score.now !== null ? (
          <>
            <p className={styles.score}>
              {score.now}
              {score.change ? (
                <small data-up={score.change > 0 || undefined}>
                  {score.change > 0 ? `+${score.change}` : `−${-score.change}`}
                </small>
              ) : null}
            </p>
            {target && (
              <p className={styles.small}>
                Target {target}
                {score.now >= target ? ", reached" : `, ${target - score.now} to go`}
              </p>
            )}
          </>
        ) : (
          <Empty>
            {score.first !== null
              ? `First exam: ${score.first}. The second makes a prediction.`
              : "The predicted score shows after two full-length exams."}
          </Empty>
        )}
      </Piece>

      <Piece
        title={child.tutor ?? "Tutor"}
        className={styles.tutor}
        action={
          child.guaranteed || child.tutor ? <Link onClick={() => go("chat")}>Chat</Link> : undefined
        }
      >
        {note ? (
          <blockquote className={styles.quote}>
            <p>{note.body}</p>
            <footer>
              {note.from ?? "Your tutor"}, {dayWord(note.at)}
            </footer>
          </blockquote>
        ) : (
          <Empty>
            {child.guaranteed
              ? "The tutor's note appears here after each session."
              : "Questions about the plan or billing? We answer within a day."}
          </Empty>
        )}
        <button type="button" className={styles.go} onClick={() => ask({ kind: "message" })}>
          {child.tutor ? `Write to ${child.tutor}` : "Write to us"}
        </button>
      </Piece>
    </div>
  );
}
