"use client";

// The day's work on Homework and Today: what is left, and at the foot what has been done.
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useStill } from "@/lib/painting/useStill";
import { DailyTen, Item } from "./HomeworkBits";
import { ChallengeCard } from "./HomeworkChallenge";
import type { HomeworkDay, Work } from "./homeworkData";
import { begunBy, DAILY } from "./homeworkStart";
import { asksOut, held, laterExam } from "./nextTask";
import { usePortalData } from "./portalData";
import type { useBegun } from "./useBegun";
import styles from "./homework.module.css";

export function HomeworkList({
  day,
  daily,
  out,
  onDaily,
  challenge,
  onChallenge,
  extra,
  planned,
  behind,
  known,
  has,
  onStart,
}: {
  /** The day did load, and a tutor is found: an empty one is truly empty. */
  known: boolean;
  /** A level check left half way comes before all of it. */
  behind: boolean;
  /** How far the student got in what they left (useBegun.ts). */
  has: ReturnType<typeof useBegun>;
  /** The student's own study plan. */
  planned: boolean;
  day: HomeworkDay;
  /** Today's Daily 10 is still to do. */
  daily: boolean;
  /** Free's questions are used up: what asks some offers Upgrade, and the bright Start goes to what can be done. */
  out: boolean;
  onDaily: () => void;
  /** Today's challenge question is still to do (and its banner has been sent away). */
  challenge: boolean;
  onChallenge: () => void;
  /** The Daily 10 and the challenge question, once done, are listed with the day's done work. */
  extra: Work[];
  onStart: (id: string) => void;
}) {
  const still = useStill();
  const real = usePortalData() !== null;
  const [open, setOpen] = useState(false);
  const left = day.work.filter((w) => w.state !== "done");
  /** A school class's homework comes before the rest of the day (founder, 2026-12-30). */
  const given = left.filter((w) => w.className);
  const ofClass = [...given.filter((w) => !laterExam(w)), ...given.filter(laterExam)];
  const mine = left.filter((w) => !w.className);
  const classFirst = ofClass.find((w) => !held(w, out) && !laterExam(w));
  // a Daily 10 half done can be finished, whatever the plan has left
  const tenBegun = has.begun(DAILY, { kind: "daily" });
  const tenOut = out && !tenBegun;
  const first = classFirst ?? (daily && !tenOut ? undefined : mine.find((w) => !held(w, out)));
  const list = (work: Work[]) =>
    work.length > 0 && (
      <ul className={styles.list}>
        {work.map((w) => (
          <Item
            key={w.id}
            work={w}
            quiet={behind || (challenge && !classFirst) || w !== first}
            out={asksOut(w, out)}
            begun={has.begun(w.id, begunBy(w, real))}
            midway={has.midLesson(w)}
            // the plan's own days to come are a forecast; a teacher's work can be done early
            onStart={planned && day.from > 0 && w.task ? undefined : onStart}
          />
        ))}
      </ul>
    );
  const done = [...extra, ...day.work.filter((w) => w.state === "done")];
  const nothing = known && !left.length && !done.length && !daily && !challenge;
  return (
    <>
      {nothing && (
        <p className={styles.nothing}>
          {day.class ? `${day.session ? "Session" : "Class"} at ${day.class}` : "Nothing due"}
        </p>
      )}
      {list(ofClass)}
      {/* the challenge question leads the day, then the Daily 10. The first one left is the big card with the one
          bright Start; a level check left half way comes before both */}
      {(daily || challenge) && (
        <div className={styles.lead}>
          {challenge && (
            <ChallengeCard
              onStart={onChallenge}
              big={!behind && !classFirst}
              quiet={behind || !!classFirst}
            />
          )}
          {daily && (
            <DailyTen
              onStart={onDaily}
              begun={tenBegun}
              out={tenOut}
              big={!behind && !challenge && !tenOut && !classFirst}
            />
          )}
        </div>
      )}
      {list(mine)}
      {/* opened, the done work rises to sit right under what is left, the same width */}
      {done.length > 0 && (
        <AnimatePresence initial={false}>
          {open && (
            <motion.ul
              className={styles.list}
              initial={still ? false : { y: -6, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={still ? undefined : { y: -6, opacity: 0, transition: { duration: 0.16 } }}
              transition={still ? { duration: 0 } : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              {done.map((work) => (
                <Item key={work.id} work={work} />
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      )}
      {done.length > 0 && (
        <div className={styles.done}>
          <button
            type="button"
            className={styles.completed}
            aria-expanded={open}
            onClick={() => {
              setOpen(!open);
            }}
          >
            Completed <b>{done.length}</b>
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path d="M6.500 14.500L12 9l5.500 5.500" />
            </svg>
          </button>
        </div>
      )}
    </>
  );
}
