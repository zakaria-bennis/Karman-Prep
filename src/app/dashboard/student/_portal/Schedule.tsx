"use client";

// Schedule: where a Private student, or their parent, books and moves sessions and sees the hours
// they have left (founder, 2026-11-16; the rules are in scheduleData.ts).
//   The hours   the student's own character, the number of hours left, a bead for every hour
//               (free or spent) and a button to add hours, paid for on the spot.
//   Next        the next session, a clock counting down to it, Join from five minutes before, and
//               Move and Cancel.
//   The pane    booking (or moving) a session, or a past session's recording.
//   Sessions    what is booked, and what is behind.
// On first opening a banner offers the family's own calendar. Sessions are a stand-in held in
// memory: no real session is booked, moved or synced from here yet. Buying hours is real (Stripe;
// see SchedulePay.tsx), and the hours bought are added to the stand-in.
// To look at its states: ?pack=10 (Private 10), ?soon=3 (next session in 3 minutes), ?soon=-4
// (already begun), ?empty=1 (no hours left), ?full=1 (the tutor has nothing open), and
// ?sky=night, sunrise, day or sunset (that light on the next session, whatever its time),
// ?place=lake and so on (that place, whatever the session) and ?photo=real (the plain photograph
// instead of its painting).
import { useSearchParams } from "next/navigation";
import { usePortalData, useToday } from "./portalData";
import { useEffect, useMemo, useRef, useState } from "react";
import { daysBetween } from "@/lib/dates/calendar-days";
import { useClock } from "./homeworkMotion";
import lib from "./library.module.css";
import Book from "./ScheduleBook";
import { Changes, Hours, Idle, Next, Past, SyncOffer } from "./ScheduleBits";
import Pay from "./SchedulePay";
import { arrive, flash, press, wave } from "./scheduleMotion";
import {
  MIN,
  clock,
  doorOf,
  endOf,
  hours,
  meetingOf,
  skyOf,
  standIn,
  type Pack,
  type Session,
} from "./scheduleData";
import { schedule, split, useReadAgain, useSchedule } from "./scheduleStore";
import { sessionEnded } from "./session-actions";
import { useFreshPage } from "./useFreshPage";
import { useRunningOver } from "./useRunningOver";
import styles from "./schedule.module.css";
import hrs from "./scheduleHours.module.css";
import rows from "./scheduleList.module.css";
import { glide } from "@/lib/painting/motion";

const NONE: Session[] = [];
/** An outside tutor's has no record of its room: it stands its fifteen minutes. */
const askEnded = async (s: Session) => (s.outside ? false : sessionEnded(s.id));

type Pane = { kind: "book" } | { kind: "move"; id: string } | { kind: "past"; id: string };

/** "Today", "Tomorrow", the weekday for the week ahead, and the date for anything further. */
function dayWord(start: number, now: number): string {
  const days = daysBetween(new Date(now), new Date(start));
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  const date = new Date(start);
  if (days > 1 && days < 7) return date.toLocaleDateString("en-US", { weekday: "long" });
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** A past session that did not take place, or may not have. */
const WORD: Partial<Record<Session["state"], string>> = {
  missed: "Missed",
  not_held: "Not held, you keep the time",
  unclear: "We're checking this one",
};

/** A past session opens only on its recording, once there is one to play; an outside tutor's has nothing to change. */
const opens = (s: Session) =>
  (s.state === "booked" && !s.outside) || (!WORD[s.state] && s.recording?.state === "ready");

/** Being made, or tried again after it failed. */
const onItsWay = (s: Session) => s.recording?.state === "making" || s.recording?.state === "failed";

/** The mark at a row's end: what a press opens, or that it was missed. */
const markOf = (session: Session) =>
  session.state === "missed"
    ? "missed"
    : !opens(session)
      ? null
      : session.state === "booked"
        ? "more"
        : "play";

/** What stands at a row's end. */
function End({ session }: { session: Session }) {
  const kind = markOf(session);
  return (
    <span className={rows.end} data-end={kind ?? undefined} aria-hidden="true">
      {kind === "play" ? (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
          {/* nudged right of the middle: a triangle's weight sits toward its flat side */}
          <path d="M6.200 4.200l6 3.800-6 3.800z" />
        </svg>
      ) : (
        kind && (
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor">
            <path
              d={kind === "missed" ? "M7 7l10 10M17 7L7 17" : "M9.500 6.500L15 12l-5.500 5.500"}
            />
          </svg>
        )
      )}
    </span>
  );
}

function Row({
  session,
  now,
  open,
  fresh,
  marked,
  onPress,
  children,
}: {
  session: Session;
  now: number;
  open: boolean;
  fresh: boolean;
  /** Some row of the list has a mark at its end: every row keeps the room, so the lengths line up. */
  marked: boolean;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  const el = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (fresh) flash(el.current);
  }, [fresh]);
  const date = new Date(session.start);
  const said = (
    <>
      <span className={rows.date}>
        <small>{date.toLocaleDateString("en-US", { weekday: "short" })}</small>
        <b>{date.getDate()}</b>
      </span>
      <span className={rows.what}>
        <b>
          {dayWord(session.start, now)}, {clock(session.start)}
        </b>
        <small>
          {WORD[session.state] ??
            (session.outside
              ? `With ${session.outside}`
              : onItsWay(session)
                ? "Recording on its way"
                : session.focus.length > 0
                  ? session.focus.join(", ")
                  : (session.note ??
                    (session.state === "booked"
                      ? "Open session"
                      : opens(session)
                        ? "Recording"
                        : "Done")))}
        </small>
      </span>
      <i>
        {session.minutes === 60
          ? "1h"
          : session.minutes === 90
            ? "1.5h"
            : session.minutes === 120
              ? "2h"
              : `${session.minutes} min`}
      </i>
      {marked && <End session={session} />}
    </>
  );
  return (
    <li ref={el} className={rows.item} data-open={open || undefined}>
      {opens(session) ? (
        <button type="button" aria-expanded={open} onClick={onPress}>
          {said}
        </button>
      ) : (
        <div className={rows.still}>{said}</div>
      )}
      {open && children}
    </li>
  );
}

export default function Schedule({ onGo }: { onGo: (page: "homework" | "chat") => void }) {
  const q = useSearchParams();
  const pack: Pack = q.get("pack") === "10" ? "private-10" : "private-20";
  const soon = q.get("soon");
  const empty = q.get("empty") === "1";
  const full = q.get("full") === "1";
  const asked = q.get("sky");
  const sky =
    asked === "night" || asked === "sunrise" || asked === "day" || asked === "sunset"
      ? asked
      : undefined;
  const now = useClock();
  const firstNow = useRef(now);
  /* a real Private student's own sessions, hours and tutor */
  const real = usePortalData()?.schedule ?? null;
  useEffect(() => {
    if (real) return schedule.load(real);
    schedule.start(pack, firstNow.current, {
      soon: soon === null ? undefined : Number(soon),
      empty,
      full,
    });
  }, [pack, soon, empty, full, real]);

  const { account: kept, sync, fresh, real: loaded } = useSchedule();
  const readAgain = useFreshPage();
  useReadAgain(readAgain);
  // before the page starts (the effect above), the made-up account is drawn from this render's own
  // day: the server and the browser agree, and a page opened after midnight shows that day
  const today = useToday();
  const first = useMemo(() => standIn(pack, today.getTime(), {}, today), [pack, today]);
  const account = kept ?? first;
  /* a real student's own schedule is put in place after the first paint; until then the made-up
     one is never drawn */
  const waiting = real !== null && !loaded;
  const { upcoming: booked, past: gone } = split(account, now);
  const outside = real?.outside ?? NONE;
  const upcoming = [...booked, ...outside.filter((s) => now < endOf(s))].sort(
    (a, b) => a.start - b.start
  );
  // past its end and maybe still being held: its card and its Join stay, and it is behind once they go
  const late = useRunningOver(
    loaded ? [...gone.filter((s) => s.state === "done"), ...outside] : NONE,
    endOf,
    now,
    askEnded
  ).filter((s) => meetingOf(s));
  const past = gone.filter((s) => !late.some((l) => l.id === s.id));
  const h = hours(account);
  const [pane, setPane] = useState<Pane>({ kind: "book" });
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [cheer, setCheer] = useState(0);
  const [paying, setPaying] = useState(false);

  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (root.current) arrive(root.current);
  }, [waiting]);
  // the pane is brought into view when it changes to something asked for (on a phone it is below, under the
  // menu), with the keyboard on its name, which says what it is now; left, the keyboard is back where it was
  const paneEl = useRef<HTMLElement>(null);
  const from = useRef<Element | null>(null);
  const show = (next: Pane) => {
    from.current = document.activeElement;
    setPane(next);
    window.requestAnimationFrame(() => {
      const el = paneEl.current;
      const name = el?.querySelector("h2");
      if (!el || !name) return;
      name.tabIndex = -1;
      name.style.outline = "none";
      name.focus({ preventScroll: true });
      const { top } = name.getBoundingClientRect();
      const seen = top >= 0 && top < window.innerHeight / 2;
      el.scrollIntoView({ block: seen ? "nearest" : "start", behavior: glide() });
    });
  };
  const leavePane = () => {
    setPane({ kind: "book" });
    const back = from.current;
    window.requestAnimationFrame(() => {
      if (back instanceof HTMLElement) back.focus({ preventScroll: true });
    });
  };
  useEffect(() => {
    if (fresh.length === 0) return;
    const timer = window.setTimeout(schedule.seen, 1200);
    return () => window.clearTimeout(timer);
  }, [fresh]);

  const next = upcoming[0];
  // a page left open still holds what it read long ago: it is read again when Join opens, for a session the tutor
  // moved, canceled or gave a link since, and every minute until it is joined: the room may change till then
  const door = loaded && next ? doorOf(next, now) : "early";
  const begins = door === "early" || door === "over" ? null : next.id;
  const joined = !!next?.joined;
  useEffect(() => {
    if (begins) readAgain();
  }, [begins, readAgain]);
  useEffect(() => {
    if (!begins) return;
    const look = () => {
      if (document.visibilityState === "visible" && navigator.onLine) readAgain();
    };
    // back from the session itself: its tutor may have ended it
    document.addEventListener("visibilitychange", look);
    const timer = joined ? undefined : window.setInterval(look, MIN);
    return () => {
      document.removeEventListener("visibilitychange", look);
      window.clearInterval(timer);
    };
  }, [begins, joined, readAgain]);
  const moving =
    pane.kind === "move" ? (account.sessions.find((s) => s.id === pane.id) ?? null) : null;
  const viewed = pane.kind === "past" ? account.sessions.find((s) => s.id === pane.id) : undefined;
  const move = (session: Session) => show({ kind: "move", id: session.id });
  /** One still being held has the card; the next joins it there when its own Join opens. */
  const cards = [
    ...late,
    ...(next && doorOf(next, now) !== "over" && (!late.length || door !== "early") ? [next] : []),
  ];
  const rest = upcoming.filter((s) => !cards.includes(s));
  const list = tab === "upcoming" ? rest : past;
  // the rows come in as a wave when the list is switched
  const items = useRef<HTMLUListElement>(null);
  useEffect(() => wave(items.current), [tab]);

  if (waiting) return <div className={`${lib.library} ${styles.schedule}`} aria-busy="true" />;
  return (
    <div className={`${lib.library} ${styles.schedule}`} ref={root}>
      <SyncOffer sync={sync} />

      <section className={`${lib.glass} ${hrs.left}`} aria-label="Hours" data-arrive>
        <Hours
          left={h.left}
          booked={h.booked}
          used={h.used}
          account={account}
          cheer={cheer}
          onBuy={() => setPaying(true)}
        />
      </section>

      <div className={styles.cards}>
        {(cards.length ? cards : [null]).map((of) => (
          <section
            key={of?.id ?? "none"}
            className={`${lib.glass} ${styles.next}`}
            aria-label="Next session"
            data-sky={sky ?? skyOf(of ? of.start : now)}
            data-arrive
          >
            {of ? (
              <Next
                account={account}
                session={of}
                now={now}
                sky={sky}
                onMove={move}
                onChat={() => onGo("chat")}
              />
            ) : (
              <Idle now={now} sky={sky} />
            )}
          </section>
        ))}
      </div>

      <section
        className={`${lib.glass} ${styles.pane}`}
        ref={paneEl}
        aria-label="Booking"
        data-arrive
      >
        {viewed ? (
          <Past
            key={viewed.id}
            session={viewed}
            onDone={leavePane}
            onHomework={() => onGo("homework")}
          />
        ) : (
          <Book
            key={moving?.id ?? "new"}
            account={account}
            now={now}
            moving={moving}
            full={full}
            onBooked={() => setCheer((n) => n + 1)}
            onMoved={leavePane}
            onBuy={() => setPaying(true)}
            onChat={() => onGo("chat")}
          />
        )}
      </section>

      <section
        className={`${lib.glass} ${styles.list} ${rows.sessions}`}
        aria-label="Sessions"
        data-arrive
      >
        <div className={rows.tabs} role="tablist">
          {(["upcoming", "past"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={(e) => {
                press(e.currentTarget);
                setTab(t);
                setOpenRow(null);
              }}
            >
              {t === "upcoming" ? "Upcoming" : "Past"}
              {t === "upcoming" && <i>{upcoming.length}</i>}
            </button>
          ))}
        </div>
        {list.length === 0 ? (
          <p className={rows.blank}>
            {tab === "upcoming"
              ? next
                ? "That is the one above. Nothing else is booked."
                : "No sessions booked"
              : "No past sessions yet"}
          </p>
        ) : (
          <ul className={rows.items} ref={items}>
            {list.map((session) => (
              <Row
                key={session.id}
                session={session}
                now={now}
                fresh={fresh.includes(session.id)}
                marked={list.some(markOf)}
                open={
                  tab === "upcoming"
                    ? openRow === session.id
                    : pane.kind === "past" && pane.id === session.id
                }
                onPress={() => {
                  if (tab === "past") return show({ kind: "past", id: session.id });
                  setOpenRow(openRow === session.id ? null : session.id);
                }}
              >
                {tab === "upcoming" && (
                  <Changes
                    account={account}
                    session={session}
                    now={now}
                    onMove={move}
                    onChat={() => onGo("chat")}
                  />
                )}
              </Row>
            ))}
          </ul>
        )}
      </section>

      {paying && (
        <Pay
          onPaid={(bought) => {
            schedule.buy(bought);
            setCheer((n) => n + 1);
          }}
          onClose={() => setPaying(false)}
        />
      )}
    </div>
  );
}
