"use client";

// Schedule (Private 10 and Private 20; founder, 2026-11-16: parents book and move sessions too).
//   1. The next session, large, on its living painted photograph, with Move and Can't make it.
//   2. Hours: how many are left, and the package as one band cut into used, booked and left.
//   3. Sessions, upcoming and past, with recordings where there are some.
// Book and move go to the tutor and the team as a request tonight, answered in Messages; booking
// straight into the tutor's calendar from the parent's side is next.
import { motion } from "framer-motion";
import { useState } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { tick } from "@/app/dashboard/student/_portal/sound";
import { Pill, Split, Stat } from "@/components/portal-kit/kit";
import { Empty, NextSession, Piece, dayWord, timeOf } from "./bits";
import { useChild, useParent } from "./context";
import styles from "./styles";

const half = (n: number) => Math.round(n * 2) / 2;

function Hours() {
  const child = useChild();
  const h = child.hours;
  if (!h) return null;
  return (
    <Piece title="Hours">
      <Stat hero value={half(h.left)} unit={`of ${half(h.total)}`} label="Left" />
      <Split
        label={`${half(h.used)} used, ${half(h.booked)} booked, ${half(h.left)} left`}
        parts={[
          { name: "Used", value: half(h.used) },
          { name: "Booked", value: half(h.booked) },
          { name: "Left", value: half(h.left) },
        ]}
      />
    </Piece>
  );
}

export function Schedule() {
  const child = useChild();
  const { ask, still } = useParent();
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const next = child.upcoming[0];
  const list = tab === "upcoming" ? child.upcoming : child.past;

  return (
    <div className={styles.grid}>
      {next ? (
        <NextSession
          big
          session={next}
          actions={
            <>
              <button
                type="button"
                className={styles.glassBtn}
                onClick={() => ask({ kind: "move_session", sessionId: next.id })}
              >
                Move
              </button>
              <button
                type="button"
                className={styles.glassBtn}
                data-tone="ruby"
                onClick={() => ask({ kind: "miss_class", sessionId: next.id })}
              >
                Can&rsquo;t make it
              </button>
            </>
          }
        />
      ) : (
        <Piece title="Next session" className={styles.wide}>
          <Empty>Nothing booked</Empty>
        </Piece>
      )}

      <Hours />

      <Piece
        title="Sessions"
        action={
          <button type="button" className={styles.go} onClick={() => ask({ kind: "book_session" })}>
            Book
          </button>
        }
      >
        <div className={`${lib.filter} ${styles.views}`} role="group" aria-label="Sessions">
          {(["upcoming", "past"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                tick();
              }}
            >
              {tab === t && (
                <motion.span
                  layoutId="kp-parent-sessions"
                  className={lib.lens}
                  transition={
                    still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 34 }
                  }
                />
              )}
              <span>
                {t === "upcoming" ? `Upcoming ${child.upcoming.length || ""}`.trim() : "Past"}
              </span>
            </button>
          ))}
        </div>
        {list.length ? (
          <ul className={styles.rows}>
            {list.slice(0, 12).map((s) => (
              <li key={s.id}>
                <span>
                  {dayWord(s.startsAt)}
                  <small>
                    {timeOf(s.startsAt)}
                    {s.with ? `, with ${s.with}` : ""}
                  </small>
                </span>
                {tab === "past" ? (
                  s.recordingUrl ? (
                    <a
                      className={styles.glassBtn}
                      href={s.recordingUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Recording
                    </a>
                  ) : (
                    <Pill tone={s.status === "no_show" ? "bad" : "good"}>
                      {s.status === "no_show" ? "Missed" : "Done"}
                    </Pill>
                  )
                ) : (
                  <button
                    type="button"
                    className={styles.glassBtn}
                    onClick={() => ask({ kind: "move_session", sessionId: s.id })}
                  >
                    Move
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{tab === "upcoming" ? "Nothing booked" : "None yet"}</Empty>
        )}
      </Piece>
    </div>
  );
}
