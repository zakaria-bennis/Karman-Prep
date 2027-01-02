"use client";

// A parent books, moves or cancels their child's Private session, straight in the tutor's calendar
// (founder, 2026-11-16: "a Private student, or their parent"). It is the student's own booking screen
// (ScheduleBook.tsx) on a placard, with the student's own hours and rules, so both see the same days open.
//   Book      the calendar and its times, with a line to the tutor
//   Move      the same, for one session; or why it can't be moved
//   Cancel    what goes back, and yes or no
import { SUPPORT } from "@/lib/tutor-parent/model";
import { useEffect, useState } from "react";
import Book from "@/app/dashboard/student/_portal/ScheduleBook";
import { useClock } from "@/app/dashboard/student/_portal/homeworkMotion";
import { unsay, useSaid } from "@/app/dashboard/student/_portal/say";
import {
  changeOf,
  clock,
  dateLong,
  lengthText,
  type Account,
  type Session,
} from "@/app/dashboard/student/_portal/scheduleData";
import {
  noCalendar,
  schedule,
  useReadAgain,
  useSchedule,
} from "@/app/dashboard/student/_portal/scheduleStore";
import sky from "@/app/dashboard/student/_portal/schedule.module.css";
import { MOVES_USED } from "@/lib/bookings/rules";
import { kit } from "@/components/portal-kit/kit";
import { useChild, useParent, type BookingAsk } from "./context";
import { Placard } from "./Placard";
import styles from "./styles";

/** Why this session can't be changed here, or null when it can. */
export function whyNot(
  account: Account,
  session: Session | undefined,
  now: number,
  to: "move" | "cancel",
  tutor: string
): string | null {
  if (!session) return `Message ${tutor} to change this session.`;
  const change = changeOf(account, session, now);
  if (to === "move" ? change.move : change.cancel) return null;
  if (change.why === "started") return "This session has started.";
  if (change.why === "pass")
    return `It starts in less than 24 hours. Message ${tutor} to change it.`;
  if (change.why === "moved")
    return `It was moved once already. Message ${tutor} to move it again.`;
  return MOVES_USED;
}

// a title over two lines breaks between the day, the date and the hour, never inside one
const at = (start: number) =>
  `${dateLong(start).replace(/ (?=\d)/, "\u00a0")}, ${clock(start).replace(" ", "\u00a0")}`;

function Stopped({
  title,
  why,
  missing,
}: {
  title: string;
  why: string;
  /** The session to cancel: the message then says which one (Sheet.tsx). */
  missing?: string;
}) {
  const { ask } = useParent();
  return (
    <>
      <h2 id="book-title" className={styles.sheetTitle} data-stopped="">
        {title}
      </h2>
      <p>{why}</p>
      {why.includes("Message") && (
        <div className={styles.sheetRow}>
          <button
            type="button"
            className={kit.go}
            onClick={() =>
              ask(missing ? { kind: "miss_class", sessionId: missing } : { kind: "message" })
            }
          >
            Write a message
          </button>
        </div>
      )}
    </>
  );
}

function Cancel({
  session,
  late,
  onSending,
  onClose,
}: {
  session: Session;
  late: boolean;
  onSending: (on: boolean) => void;
  onClose: () => void;
}) {
  const { say, refresh } = useParent();
  const [busy, setBusy] = useState(false);
  return (
    <>
      <h2 id="book-title" className={styles.sheetTitle}>
        Cancel {at(session.start)}?
      </h2>
      <p>
        {lengthText(session.minutes)} goes back.{late && " Uses the one late change."}
      </p>
      <div className={styles.sheetRow}>
        <button type="button" className={kit.quiet} onClick={onClose}>
          Keep it
        </button>
        <button
          type="button"
          className={kit.go}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            onSending(true);
            const done = await schedule.cancel(session.id, Date.now());
            setBusy(false);
            if (!done) return onSending(false);
            say("Canceled");
            onClose();
            refresh();
          }}
        >
          Yes, cancel
        </button>
      </div>
    </>
  );
}

function Body({ ask: asked, onClose }: { ask: BookingAsk; onClose: () => void }) {
  const child = useChild();
  const { ask, go, say, refresh } = useParent();
  const { account } = useSchedule();
  const now = useClock();
  const { booking, id } = child;
  // the session as it was when a move or cancel was sent. The store changes it at once, before the answer, so until
  // then this screen stays as it is and is not judged again (it would say the session can't be changed).
  const [sent, setSent] = useState<{ session: Session; late: boolean } | null>(null);
  useEffect(() => {
    if (booking) schedule.load(booking, id);
  }, [booking, id]);

  const tutor = child.tutor?.split(" ")[0] ?? SUPPORT;
  // their sessions could not be read just now
  if (!booking) return <Stopped title="Sessions" why={`Message ${tutor} to book or change one.`} />;
  if (!account) return null;
  // paid for, and no tutor yet: said in full, not as a calendar with nothing in it
  if (asked.kind === "book" && !child.tutor)
    return (
      <Stopped
        title="No tutor yet"
        why={`We're choosing ${child.firstName}'s tutor. The times to book open here after that.`}
      />
    );
  const session =
    asked.kind === "book"
      ? undefined
      : (sent?.session ?? account.sessions.find((s) => s.id === asked.sessionId));
  const late = sent?.late ?? (session ? changeOf(account, session, now).late : false);
  const onSending = (on: boolean) => setSent(on && session ? { session, late } : null);
  if (asked.kind !== "book") {
    const why = sent ? null : whyNot(account, session, now, asked.kind, tutor);
    if (why || !session)
      return (
        <Stopped
          title={session ? at(session.start) : "This session"}
          why={why ?? ""}
          missing={asked.kind === "cancel" ? session?.id : undefined}
        />
      );
    // nothing can be canceled from here yet, so the yes is never asked for (Move says the same: ScheduleBook.tsx)
    if (asked.kind === "cancel" && noCalendar())
      return (
        <Stopped
          title={at(session.start)}
          why={`${tutor}\u2019s calendar isn\u2019t open yet. Message ${tutor} to cancel.`}
          missing={session.id}
        />
      );
    if (asked.kind === "cancel")
      return <Cancel session={session} late={late} onSending={onSending} onClose={onClose} />;
  }
  return (
    <div className={`${sky.schedule} ${styles.bookRoom}`}>
      <Book
        account={account}
        now={now}
        moving={session ?? null}
        full={false}
        child={child.firstName}
        onBooked={({ start }) => {
          say(`${session ? "Moved to" : "Booked for"} ${at(start)}`);
          onClose();
          refresh();
        }}
        onMoved={onClose}
        onSending={onSending}
        onBuy={() => {
          onClose();
          go("account");
        }}
        onChat={() => ask({ kind: "message" })}
      />
    </div>
  );
}

export function BookSheet({ ask, onClose }: { ask: BookingAsk | null; onClose: () => void }) {
  const { say, refresh } = useParent();
  // a change whose answer was lost, the sheet closed meanwhile or not: the page's sessions are read again
  useReadAgain(refresh);
  // the store says its sentences in the student's portal; here they are the parent's own small note
  const said = useSaid();
  useEffect(() => {
    if (!said) return;
    say(said.text, false);
    unsay();
  }, [said, say]);
  return (
    <Placard
      open={ask !== null}
      onClose={onClose}
      labelledBy="book-title"
      wide={ask?.kind === "book" || ask?.kind === "move"}
    >
      {ask && <Body key={ask.kind} ask={ask} onClose={onClose} />}
      {/* the way out for a keyboard, which sees it once Tab reaches it, and for a screen reader on a phone, which
          has no Escape and cannot press outside */}
      <button type="button" className={`${kit.quiet} ${styles.closeKey}`} onClick={onClose}>
        Close
      </button>
    </Placard>
  );
}
