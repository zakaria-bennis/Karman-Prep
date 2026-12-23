"use client";

// The day's work on Homework and Today: what is left, and at the foot what has been done.
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useStill } from "@/lib/painting/useStill";
import { DailyTen, Item } from "./HomeworkBits";
import { ChallengeCard } from "./HomeworkChallenge";
import type { HomeworkDay, Work } from "./homeworkData";
import { DAILY, startOf } from "./homeworkStart";
import { usePortalData } from "./portalData";
import type { useBegun } from "./useBegun";
import styles from "./homework.module.css";

export function HomeworkList({
  day,
  daily,
  onDaily,
  challenge,
  onChallenge,
  extra,
  planned,
  behind,
  has,
  onStart,
}: {
  /** A level check left half way comes before all of it. */
  behind: boolean;
  /** How far the student got in what they left (useBegun.ts). */
  has: ReturnType<typeof useBegun>;
  /** The student's own study plan: only what comes first has the bright Start. */
  planned: boolean;
  day: HomeworkDay;
  /** Today's Daily 10 is still to do. */
  daily: boolean;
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
  const done = [...extra, ...day.work.filter((w) => w.state === "done")];
  return (
    <>
      {/* today's Daily 10 and the challenge question lead the day, side by side, until each is done;
          when one is, the other has the whole row */}
      {(daily || challenge) && (
        <div className={styles.lead}>
          {daily && (
            <DailyTen
              onStart={onDaily}
              begun={has.begun(DAILY, { kind: "daily" })}
              quiet={planned && behind}
            />
          )}
          {challenge && (
            <ChallengeCard onStart={onChallenge} quiet={planned && (daily || behind)} />
          )}
        </div>
      )}
      {left.length > 0 ? (
        <ul className={styles.list}>
          {left.map((work, i) => (
            <Item
              key={work.id}
              work={work}
              quiet={planned && (behind || daily || challenge || i > 0)}
              begun={has.begun(work.id, startOf(work, real))}
              midway={has.midLesson(work)}
              onStart={planned && day.from > 0 ? undefined : onStart}
            />
          ))}
        </ul>
      ) : null}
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
