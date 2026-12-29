"use client";

// The day's work on Homework and Today: what is left, and at the foot what has been done.
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useStill } from "@/lib/painting/useStill";
import { DailyTen, Item } from "./HomeworkBits";
import { ChallengeCard } from "./HomeworkChallenge";
import type { HomeworkDay, Work } from "./homeworkData";
import { DAILY, startOf } from "./homeworkStart";
import { asksOut, held } from "./nextTask";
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
  has,
  onStart,
}: {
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
  // a Daily 10 half done can be finished, whatever the plan has left
  const tenBegun = has.begun(DAILY, { kind: "daily" });
  const tenOut = out && !tenBegun;
  const first = daily && !tenOut ? undefined : left.find((w) => !held(w, out));
  const done = [...extra, ...day.work.filter((w) => w.state === "done")];
  return (
    <>
      {/* the challenge question leads the day, then the Daily 10. The first one left is the big card with the one
          bright Start; a level check left half way comes before both */}
      {(daily || challenge) && (
        <div className={styles.lead}>
          {challenge && <ChallengeCard onStart={onChallenge} big={!behind} quiet={behind} />}
          {daily && (
            <DailyTen
              onStart={onDaily}
              begun={tenBegun}
              out={tenOut}
              big={!behind && !challenge && !tenOut}
            />
          )}
        </div>
      )}
      {left.length > 0 ? (
        <ul className={styles.list}>
          {left.map((work) => (
            <Item
              key={work.id}
              work={work}
              quiet={behind || challenge || work !== first}
              out={asksOut(work, out)}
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
