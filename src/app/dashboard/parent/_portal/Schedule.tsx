"use client";

// Schedule (Private 10 and Private 20; founder, 2026-11-16: parents book and move sessions too).
//   1. The next session, large, on its living painted photograph, with Move and Can't make it.
//   2. Hours: a square for every hour of the package, ten to a row, as the student's Schedule draws
//      them (free green, booked blue, used gray), with the count.
//   3. Sessions, upcoming and past, with recordings where there are some.
// Book and move go to the tutor and the team as a request tonight, answered in Messages; booking
// straight into the tutor's calendar from the parent's side is next.
import { motion } from "framer-motion";
import { useState } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { tick } from "@/app/dashboard/student/_portal/sound";
import { Empty, NextSession, Piece, dayWord, timeOf } from "./bits";
import { useChild, useParent } from "./context";
import styles from "./styles";

const half = (n: number) => Math.round(n * 2) / 2;

function Hours() {
  const child = useChild();
  const { still } = useParent();
  const h = child.hours;
  if (!h) return null;
  const total = Math.ceil(h.total);
  const squares = Array.from({ length: total }, (_, i) =>
    i < Math.floor(h.used) ? "used" : i < Math.floor(h.used + h.booked) ? "booked" : "free"
  );
  return (
    <Piece title="Hours">
      <p className={styles.big}>
        {half(h.left)}
        <small> left of {half(h.total)}</small>
      </p>
      <div
        className={styles.squares}
        role="img"
        aria-label={`${half(h.used)} used, ${half(h.booked)} booked, ${half(h.left)} free`}
      >
        {squares.map((s, i) => (
          <motion.i
            key={i}
            data-s={s}
            initial={still ? false : { scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={
              still
                ? { duration: 0 }
                : { delay: 0.02 * i, type: "spring", stiffness: 500, damping: 22 }
            }
          />
        ))}
      </div>
      <ul className={styles.legend}>
        <li data-s="free">Free {half(h.left)}</li>
        <li data-s="booked">Booked {half(h.booked)}</li>
        <li data-s="used">Used {half(h.used)}</li>
      </ul>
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
          <Empty>Nothing booked yet.</Empty>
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
                    <b className={styles.rowState} data-state={s.status}>
                      {s.status === "no_show" ? "Missed" : "Done"}
                    </b>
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
          <Empty>
            {tab === "upcoming" ? "Booked sessions appear here." : "Past sessions appear here."}
          </Empty>
        )}
      </Piece>
    </div>
  );
}
