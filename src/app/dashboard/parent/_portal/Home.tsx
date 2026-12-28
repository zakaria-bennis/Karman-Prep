"use client";

// Home: read in five seconds, on a phone, in the evening. In order:
//   What needs the parent   a line or two, only when there is something (attention.ts)
//   Today                   the child's own Today: how much is done, what is waiting (TodayCard.tsx)
//   Score and Skills        two numbers with their small lines, as the student's Progress draws them
//   Next                    the sessions, the exam and the SAT, by day (nextUp.ts)
//   The tutor               the latest note, and Write
//   Practice time           the line that touches the ground on a day with no practice (StudyTime.tsx)
import { motion } from "framer-motion";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { Spark, thin } from "@/app/dashboard/student/_portal/ProgressActivity";
import cells from "@/app/dashboard/student/_portal/progressActivity.module.css";
import { dateOf, predict, short } from "@/app/dashboard/student/_portal/progressData";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { glass, kit } from "@/components/portal-kit/kit";
import { signed } from "@/components/portal-kit/format";
import { joinOpen } from "@/lib/parent/join-window";
import { scoreOf } from "@/lib/parent/view";
import { raisedLately } from "@/lib/skills/moves";
import { attentionOf } from "./attention";
import { Empty, More, Piece, dayWord, timeOf } from "./bits";
import { useChild, useParent } from "./context";
import { StateMark, levelsOf } from "./figures";
import { TOP } from "@/components/portal-kit/levels";
import { guaranteeState } from "./Guarantee";
import { inDays, nextUp, type Upcoming } from "./nextUp";
import { StudyTime } from "./StudyTime";
import { TodayCard } from "./TodayCard";
import styles from "./styles";
import { SKILLS72 } from "@/lib/skills/ids72";

const CHEVRON = (
  <svg className={cells.chev} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
  </svg>
);

/** What needs the parent, each line the way to it. */
function Attention() {
  const child = useChild();
  const { go, still } = useParent();
  const lines = attentionOf(child);
  if (!lines.length) return null;
  return (
    <ul className={`${glass} ${styles.attention}`} aria-label="Needs you">
      {lines.map((l, i) => (
        <motion.li
          key={l.say}
          initial={still ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={still ? STILL : { ...SLIDE, delay: 0.05 * i }}
        >
          <button type="button" className={styles.attend} onClick={() => go(l.page)}>
            <StateMark tone={l.tone} size={22} />
            <span>{l.say}</span>
            {CHEVRON}
          </button>
        </motion.li>
      ))}
    </ul>
  );
}

/** The two numbers that say whether it is working, and where the guarantee stands. */
function Figures() {
  const child = useChild();
  const { go } = useParent();
  const { student } = child;
  const score = scoreOf(student);
  const line = predict(student).map((p) => p.total);
  const first = student.exams.length
    ? short(dateOf(student, Math.min(...student.exams.map((e) => e.day))))
    : "";
  const gained = score.now !== null && score.first !== null ? score.now - score.first : null;
  const proficient = levelsOf(child)[TOP];
  const lately = raisedLately(child.raised, student.today ?? "", 7).length;
  const guarantee = guaranteeState(child);
  if (child.failed.includes("progress")) return <DidntLoad />;
  return (
    <section className={`${glass} ${styles.figures}`} aria-label="Progress">
      <button type="button" className={cells.stat} onClick={() => go("progress")}>
        <span className={cells.name}>{score.now === null ? "First exam" : "Predicted score"}</span>
        <span className={cells.value}>{score.now ?? score.first ?? "None yet"}</span>
        <span className={cells.tick} data-way={!gained ? "flat" : gained > 0 ? "up" : "down"}>
          {gained === null ? "" : gained ? `${signed(gained)} since ${first}` : `Same as ${first}`}
        </span>
        {line.length > 1 && (
          <Spark values={thin(line)} way={gained !== null && gained < 0 ? "down" : "up"} />
        )}
        {CHEVRON}
      </button>
      <button type="button" className={cells.stat} onClick={() => go("progress")}>
        <span className={cells.name}>Skills at Platinum</span>
        <span className={cells.value}>
          {proficient}
          <small>of {SKILLS72.length}</small>
        </span>
        <span className={cells.tick} data-way={lately ? "up" : "flat"}>
          {lately ? `+${lately} this week` : ""}
        </span>
        {proficient > 0 && child.proficient.length > 1 && (
          <Spark values={thin(child.proficient)} way="up" />
        )}
        {CHEVRON}
      </button>
      {guarantee && (
        <button type="button" className={styles.promise} onClick={() => go("guarantee")}>
          <StateMark tone={guarantee.tone} size={22} />
          <span>Guarantee</span>
          <b>{guarantee.word}</b>
          {CHEVRON}
        </button>
      )}
    </section>
  );
}

/** A day as a leaf from a calendar. */
function Leaf({ on }: { on: Date }) {
  return (
    <time className={styles.leaf} aria-hidden="true">
      <small>{on.toLocaleDateString("en-US", { month: "short" })}</small>
      <b>{on.getDate()}</b>
    </time>
  );
}

function NextRow({ item }: { item: Upcoming }) {
  const s = item.kind === "session" ? item.session : null;
  const live = s?.joinUrl && joinOpen(s.startsAt, s.endsAt);
  return (
    <li>
      <Leaf on={item.on} />
      <span>
        {item.name}
        <small>{s ? `${dayWord(s.startsAt)}, ${timeOf(s.startsAt)}` : inDays(item.on)}</small>
      </span>
      {live && s?.joinUrl ? (
        <a className={kit.go} href={s.joinUrl} target="_blank" rel="noreferrer">
          Join
        </a>
      ) : null}
    </li>
  );
}

function Next() {
  const child = useChild();
  const { ask, go } = useParent();
  const items = nextUp(child);
  const failed = child.failed.includes("sessions");
  // a family with nothing taught and no date set has nothing to wait for
  if (!items.length && !failed && !child.private) return null;
  return (
    <Piece
      title="Next"
      action={
        child.private || child.guaranteed ? (
          <More onClick={() => go("schedule")}>Schedule</More>
        ) : undefined
      }
    >
      {items.length > 0 && (
        <ul className={styles.comingUp}>
          {items.map((i) => (
            <NextRow key={i.key} item={i} />
          ))}
        </ul>
      )}
      {failed && <DidntLoad inline />}
      {child.private && !child.upcoming.length && !failed && (
        <button
          type="button"
          className={`${kit.quiet} ${styles.fill}`}
          onClick={() => ask({ kind: "book" })}
        >
          Book a session
        </button>
      )}
    </Piece>
  );
}

/** The tutor's latest words to the family. */
function Tutor() {
  const child = useChild();
  const { go, ask } = useParent();
  const note = child.notes[0];
  const failed = child.failed.includes("notes");
  const name = child.tutor ?? note?.from ?? "Tutor";
  return (
    <Piece
      title={name}
      className={styles.tutor}
      action={<More onClick={() => go("chat")}>Chat</More>}
    >
      {failed ? (
        <DidntLoad inline />
      ) : note ? (
        <blockquote className={styles.word}>
          <p>{note.body}</p>
          <footer>{dayWord(note.at)}</footer>
        </blockquote>
      ) : (
        <Empty>A note after each session</Empty>
      )}
      <button
        type="button"
        className={`${kit.quiet} ${styles.fill}`}
        onClick={() => ask({ kind: "message" })}
      >
        Write to {name}
      </button>
    </Piece>
  );
}

export function Home() {
  const child = useChild();
  // a student who has not begun has no time to draw: Today says so already
  const begun = child.student.log?.some((l) => l.minutes > 0);
  const taught = !!child.tutor || child.notes.length > 0 || child.failed.includes("notes");
  return (
    <div className={styles.home}>
      <Attention />
      <div className={styles.board}>
        <TodayCard />
        <div className={styles.beside}>
          <Figures />
          {!taught && <Next />}
        </div>
        {taught && (
          <div className={styles.beside}>
            <Next />
            <Tutor />
          </div>
        )}
        {begun && !child.failed.includes("progress") && <StudyTime child={child} />}
      </div>
    </div>
  );
}
