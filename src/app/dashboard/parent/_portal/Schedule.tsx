"use client";

// Schedule, for every taught plan: a Private child's sessions, a Cohort child's classes.
//   1. What is next, large, on its living painted photograph, with what a parent can do about it. With
//      nothing to come, the list takes its place and says so, once.
//   2. Hours (Private): how many are left of the package, in words and as one bar.
//   3. The rest, upcoming and past, with recordings where there are some.
// Booking, moving and canceling are Private only (founder, 2026-11-16) and go straight into the tutor's
// calendar (BookSheet.tsx). A class that will be missed is told to the tutor and the team.
import { cameWords } from "@/lib/attendance/rules";
import { SUPPORT, type TutorParentLine } from "@/lib/tutor-parent/model";
import { motion } from "framer-motion";
import { useState } from "react";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { recordingWords } from "@/app/dashboard/student/_portal/Recording";
import { Meter, Pill, Stat, kit } from "@/components/portal-kit/kit";
import { joinOpen } from "@/lib/parent/join-window";
import type { FamilyMessage } from "@/lib/parent/messages-model";
import type { SessionView } from "@/lib/parent/view";
import { Empty, NextSession, Piece, dayWord, timeOf } from "./bits";
import { useChild, useParent } from "./context";
import styles from "./styles";

const half = (n: number) => Math.round(n * 2) / 2;

function Hours() {
  const { hours: h, failed } = useChild();
  if (failed.includes("hours"))
    return (
      <Piece title="Hours">
        <DidntLoad inline />
      </Piece>
    );
  if (!h) return null;
  return (
    <Piece title="Hours">
      <Stat hero value={half(h.left)} unit={`of ${half(h.total)} left`} />
      {/* the filled part is what is left, as the words say: nothing left, nothing filled. A booked hour is not left */}
      <Meter
        value={h.total ? h.left / h.total : 0}
        label={`${half(h.left)} of ${half(h.total)} hours left`}
      />
    </Piece>
  );
}

/** What a parent can do about one still to come: move or cancel a session, or say a class is missed. */
function Change({ session, next = false }: { session: SessionView; next?: boolean }) {
  const { ask } = useParent();
  const { thread, letters, writesTo, firstName } = useChild();
  const look = next ? styles.glassBtn : kit.quiet;
  if (session.kind !== "1:1" && toldMissing([...thread, ...letters], session))
    return <span className={styles.told}>You told {writesTo ?? SUPPORT}</span>;
  if (session.kind !== "1:1")
    return (
      <button
        type="button"
        className={look}
        onClick={() => ask({ kind: "miss_class", sessionId: session.id })}
      >
        {firstName} can&rsquo;t make it
      </button>
    );
  return (
    <span className={styles.changes}>
      <button
        type="button"
        className={look}
        onClick={() => ask({ kind: "move", sessionId: session.id })}
      >
        Move
      </button>
      <button
        type="button"
        className={look}
        onClick={() => ask({ kind: "cancel", sessionId: session.id })}
      >
        Cancel
      </button>
    </span>
  );
}

/** This parent has already said the class will be missed: a class moved since then is asked again. */
export const toldMissing = (
  thread: readonly Pick<FamilyMessage | TutorParentLine, "from" | "kind" | "sessionStartsAt">[],
  session: Pick<SessionView, "startsAt">
) =>
  thread.some(
    (m) =>
      m.from === "parent" &&
      m.kind === "miss_class" &&
      !!m.sessionStartsAt &&
      Date.parse(m.sessionStartsAt) === Date.parse(session.startsAt)
  );

/** Who was there and when, by Zoom; and what a session nobody could be charged for means. */
function Came({ of, child }: { of: SessionView; child: string }) {
  const tutor = of.with ?? "The tutor";
  const said = [
    of.came?.student
      ? `${child}: ${cameWords(of.came.student)}`
      : of.came && of.status === "no_show"
        ? `${child} didn't join`
        : null,
    of.came?.tutor
      ? `${tutor}: ${cameWords(of.came.tutor)}`
      : of.came?.student && of.status === "not_held"
        ? `${tutor} didn't join`
        : null,
    of.status === "not_held" ? "It wasn't held, so you keep the hour" : null,
    of.status === "unclear" ? "We're checking it. The hour isn't used" : null,
    of.recording ? recordingWords(of.recording) : null,
  ].filter(Boolean);
  return said.map((line) => <small key={line}>{line}</small>);
}

function After({ session }: { session: SessionView }) {
  const { ask } = useParent();
  if (session.recording?.state === "ready")
    return (
      <button
        type="button"
        className={kit.quiet}
        onClick={() => ask({ kind: "watch", sessionId: session.id })}
      >
        Watch
      </button>
    );
  if (session.status === "not_held") return <Pill tone="good">Time kept</Pill>;
  if (session.status === "unclear") return <Pill tone="good">Checking</Pill>;
  if (session.madeUp) return <Pill tone="good">Made up</Pill>;
  const missed = session.status === "no_show";
  return <Pill tone={missed ? "bad" : "good"}>{missed ? "Missed" : "Done"}</Pill>;
}

/** How many sessions the list opens with, and how many more each Show more brings. */
const MOST = 12;

export function Schedule() {
  const child = useChild();
  const { ask, still } = useParent();
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [shown, setShown] = useState(MOST);
  const [next, ...later] = child.upcoming;
  const list = tab === "upcoming" ? later : child.past;
  const what = child.private ? "Sessions" : "Classes";
  if (child.failed.includes("sessions")) return <DidntLoad />;

  // nothing to come is said once, in the list with the way to book (founder, 2026-12-30)
  // once there have been classes, the last may be over: no next one is promised
  const nothing = child.private
    ? "Nothing booked"
    : child.past.some((s) => s.kind === "Class")
      ? "No classes coming up"
      : `${child.firstName}'s next class shows here`;
  const sessions = (
    <Piece
      title={what}
      className={styles.sessions}
      action={
        child.private ? (
          <button type="button" className={kit.go} onClick={() => ask({ kind: "book" })}>
            Book
          </button>
        ) : undefined
      }
    >
      <div className={`${lib.filter} ${styles.views}`} role="group" aria-label={what}>
        {(["upcoming", "past"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => {
              setTab(t);
              setShown(MOST);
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
            <span>{t === "upcoming" ? "Upcoming" : "Past"}</span>
          </button>
        ))}
      </div>
      {list.length ? (
        <>
          <ul className={styles.rows}>
            {list.slice(0, shown).map((s) => (
              <li key={s.id}>
                <span>
                  {dayWord(s.startsAt)}
                  <small>
                    {timeOf(s.startsAt)}
                    {s.with ? `, with ${s.with}` : ""}
                  </small>
                  {tab === "past" && <Came of={s} child={child.firstName} />}
                </span>
                {tab === "past" ? <After session={s} /> : <Change session={s} />}
              </li>
            ))}
          </ul>
          {list.length > shown && (
            <button
              type="button"
              className={`${kit.quiet} ${styles.fill}`}
              onClick={() => setShown(shown + MOST)}
            >
              Show more
            </button>
          )}
        </>
      ) : (
        <Empty>{tab === "past" ? "None yet" : next ? "Only the one above" : nothing}</Empty>
      )}
    </Piece>
  );

  return (
    <div
      className={styles.schedule}
      data-hours={child.hours || child.failed.includes("hours") ? "" : undefined}
    >
      {next ? (
        <NextSession
          big
          session={next}
          // while it runs there is nothing to move: Join is the one thing to press
          actions={joinOpen(next.startsAt, next.endsAt) ? null : <Change session={next} next />}
        />
      ) : (
        sessions
      )}
      <Hours />
      {next && sessions}
    </div>
  );
}
