"use client";

// Home answers one thing: how is this week going, and what is next (founder, 2026-12-30). In order:
//   What needs the parent   one line with its button, only when there is something (attention.ts)
//   Next                    the session or class, on the exam's banner; nothing on a plan without them
//   The score               where it is now, the goal and the last month (ScoreNow.tsx)
//   This week               time practiced each day, and homework
// How far the student has come, the skills, the exams and every longer span are Progress's: nothing is drawn
// the same way on both.
import { motion } from "framer-motion";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { clock } from "@/app/dashboard/student/_portal/progressStats";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { DayBars, Meter, glass, kit } from "@/components/portal-kit/kit";
import { attentionOf } from "./attention";
import { useChildNow } from "./bits";
import { useChild, useParent } from "./context";
import { StateMark } from "./figures";
import { NextBanner } from "./NextBanner";
import { ScoreNow } from "./ScoreNow";
import styles from "./styles";
import { weekOf } from "./week";

function Attention() {
  const child = useChild();
  const { data, go, still } = useParent();
  const line = attentionOf(child, data.seats);
  if (!line) return null;
  return (
    <motion.section
      className={`${glass} ${styles.attention}`}
      aria-label="Needs you"
      initial={still ? false : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={still ? STILL : SLIDE}
    >
      <StateMark tone={line.tone} size={26} />
      <p>{line.say}</p>
      <button type="button" className={kit.go} onClick={() => go(line.to)}>
        {line.act}
      </button>
    </motion.section>
  );
}

function Practice() {
  const child = useChild();
  const { days, minutes } = weekOf(child.student);
  const said = days
    .filter((d) => d.minutes !== null)
    .map((d) => `${d.name} ${d.minutes ? clock(d.minutes) : "none"}`)
    .join(", ");
  return (
    <>
      <p className={styles.big}>
        {minutes ? clock(minutes) : "No practice"}
        {minutes > 0 && <small>practiced</small>}
      </p>
      <DayBars
        label={`Practice each day: ${said}`}
        bars={days.map((d) => ({ name: d.name, value: d.minutes ?? 0, say: "" }))}
        ahead={days.filter((d) => d.minutes === null).length}
      />
    </>
  );
}

function Homework() {
  const { done, given, late } = useChild().day.week;
  if (!given) return <p className={styles.noneYet}>None yet</p>;
  return (
    <>
      <p className={styles.big}>
        {done}
        <small>of {given} done</small>
        {late > 0 && <small className={styles.late}>{late} late</small>}
      </p>
      <Meter value={done / given} label={`${done} of ${given} done`} tone="go" />
    </>
  );
}

function Week() {
  const child = useChild();
  const failed = child.failed.includes("progress");
  return (
    <section className={`${glass} ${styles.week}`} aria-labelledby="home-week">
      <div className={styles.practiced}>
        {/* with one child no names stand at the top (ChildSwitch.tsx), so the week says whose it is */}
        <h2 id="home-week">{child.firstName}&rsquo;s week</h2>
        {failed ? <DidntLoad inline /> : <Practice />}
      </div>
      <div className={styles.homework}>
        <h2>Homework</h2>
        {child.day.failed || child.failed.includes("day") ? <DidntLoad inline /> : <Homework />}
      </div>
    </section>
  );
}

export function Home() {
  const child = useChildNow();
  const next = child.upcoming[0];
  // only a plan with sessions can be missing one
  const unread = (child.private || child.guaranteed) && child.failed.includes("sessions");
  return (
    <div className={styles.home}>
      <Attention />
      {next ? <NextBanner key={next.id} session={next} /> : unread && <DidntLoad />}
      <div className={styles.halves}>
        {child.failed.includes("progress") ? <DidntLoad /> : <ScoreNow child={child} />}
        <Week />
      </div>
    </div>
  );
}
