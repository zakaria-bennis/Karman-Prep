"use client";

// Schedule's smaller parts: the hours as squares beside the student's character, the next session
// on a painting of its own sky, the buttons that move or cancel a session, a past session with its
// recording, and the offer to keep sessions in the family's own calendar.
import gsap from "gsap";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CalendarFeedLinks } from "@/lib/calendar-feed/links";
import { getCalendarFeedLinks } from "@/app/dashboard/calendar-feed-actions";
import { MOVES_USED, weeklyCap } from "@/lib/bookings/rules";
import { Buddy } from "./HomeworkBuddy";
import { calm, cut, two } from "./homeworkMotion";
import { AppleCalendarLogo, GoogleCalendarLogo } from "./ScheduleLogos";
import PhotoScene from "./SchedulePhoto";
import { PLACE_NAMES, pictureFor, plain, type Place } from "./scenes/photos";
import { breathe, press, useCount } from "./scheduleMotion";
import { useStill } from "@/lib/painting/useStill";
import {
  MIN,
  RULES,
  changeOf,
  clock,
  dateLong,
  doorOf,
  endOf,
  hoursText,
  lengthText,
  meetingOf,
  movesLeft,
  skyOf,
  subjectOf,
  type Account,
  type Session,
  type Sky,
} from "./scheduleData";
import { isReal, noCalendar, schedule, tutorFirst, type Sync } from "./scheduleStore";
import styles from "./schedule.module.css";
import hrs from "./scheduleHours.module.css";
import { Recording } from "./Recording";
import past from "./schedulePast.module.css";

/** Move and Cancel for one session, with the rule that applies said beside them. */
export function Changes({
  account,
  session,
  now,
  onMove,
  onChat,
}: {
  account: Account;
  session: Session;
  now: number;
  onMove: (session: Session) => void;
  onChat: () => void;
}) {
  const change = changeOf(account, session, now);
  const [asking, setAsking] = useState(false);
  const left = movesLeft(account, now);
  if (change.why === "started") return null;
  const write = (
    <button type="button" className={styles.move} onClick={onChat}>
      Write a message
    </button>
  );
  if (change.why === "pass")
    return (
      <div className={styles.ask}>
        <p>Inside 24 hours. Message {tutorFirst()} to change it.</p>
        {write}
      </div>
    );
  if (asking && noCalendar()) {
    const tutor = tutorFirst();
    return (
      <div className={styles.ask}>
        <p role="status">
          {tutor[0].toUpperCase() + tutor.slice(1)}&rsquo;s calendar isn&rsquo;t open yet. Message{" "}
          {tutor} to cancel.
        </p>
        {write}
        <button type="button" className={styles.quiet} onClick={() => setAsking(false)}>
          Keep it
        </button>
      </div>
    );
  }
  if (asking)
    return (
      <div className={styles.ask}>
        <p>
          Cancel? {lengthText(session.minutes)} goes back.
          {change.late && " Uses your one late change."}
        </p>
        <button
          type="button"
          className={styles.danger}
          onClick={() => {
            void schedule.cancel(session.id, now);
          }}
        >
          Yes, cancel
        </button>
        <button type="button" className={styles.quiet} onClick={() => setAsking(false)}>
          Keep it
        </button>
      </div>
    );
  return (
    <div className={styles.changes}>
      <button
        type="button"
        className={styles.move}
        disabled={!change.move}
        onClick={(e) => {
          press(e.currentTarget);
          onMove(session);
        }}
      >
        <svg
          viewBox="0 0 20 20"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path d="M3 7h12M12 3.500L15.500 7 12 10.500M17 13H5M8 9.500L4.500 13 8 16.500" />
        </svg>
        Move
      </button>
      <button type="button" className={styles.cancel} onClick={() => setAsking(true)}>
        <svg
          viewBox="0 0 20 20"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path d="M5.500 5.500l9 9M14.500 5.500l-9 9" />
        </svg>
        Cancel
      </button>
      <small>
        {change.late
          ? "Uses your one late change"
          : change.why === "moved"
            ? "Moved once already"
            : change.why === "moves"
              ? MOVES_USED
              : `${left} ${left === 1 ? "move" : "moves"} left`}
      </small>
    </div>
  );
}

/** How long until a time, said shortly: "2d 16h", "16h 03m", "12m 30s". */
export function until(ms: number): string {
  const left = cut(ms);
  if (left.days > 0) return `${left.days}d ${left.hours}h`;
  if (left.hours > 0) return `${left.hours}h ${two(left.minutes)}m`;
  return `${left.minutes}m ${two(left.seconds)}s`;
}

/** What is behind the next session: a painting made from a real photograph of a place in that
 *  hour's light, brought to life (SchedulePhoto.tsx). Each session has its own place (`seed` is
 *  its start). The page's ?place=beach and so on shows one place, and ?photo=real the plain
 *  photograph, the backup. */
function Backdrop({ sky, seed }: { sky: Sky; seed: number }) {
  const q = useSearchParams();
  const asked = q.get("place") as Place | null;
  const picture = pictureFor(seed, sky, asked && PLACE_NAMES.includes(asked) ? asked : undefined);
  return (
    <PhotoScene
      photo={q.get("photo") === "real" ? plain(picture) : picture}
      night={sky === "night"}
      className={styles.scene}
    />
  );
}

/** Two presses on Join this close are one. */
const TWICE_MS = 1500;

/** The next session, on a painting of a place in the light of its time: when it is, what it is
 *  for, and Join right on the card. Until five minutes before, Join says how long is left; then
 *  it is the page's green button. Move and Cancel sit beside it. */
export function Next({
  account,
  session,
  now,
  sky,
  onMove,
  onChat,
}: {
  account: Account;
  session: Session;
  now: number;
  /** To look at one light whatever the time or the session (the page's ?sky=). */
  sky?: Sky;
  onMove: (session: Session) => void;
  onChat: () => void;
}) {
  // A real session's joining is not kept on this device, so a reload or a second device would
  // read "not joined" and close it. For a real student Join stays open until the session ends;
  // whether it was missed is read from Zoom's record (lib/attendance), never this page's.
  const real = isReal();
  const raw = doorOf(session, now);
  // Joined, it stays too: a call that drops is joined again.
  // And past its end while it is still held (useRunningOver.ts), which is when its card is still here.
  const door = real && raw !== "early" ? "open" : raw;
  // a real session with no meeting to open: Join would open nothing and say they are in it
  const noLink = real && door === "open" && !meetingOf(session);
  const join = useRef<HTMLButtonElement>(null);
  const opened = useRef(0);
  const still = useStill();
  useEffect(() => (door === "open" && !still ? breathe(join.current) : undefined), [door, still]);
  // the design page: not joined ten minutes in, the session is closed and its hours are used
  useEffect(() => {
    if (!real && door === "closed") schedule.miss(session.id);
  }, [real, door, session.id]);
  return (
    <>
      <Backdrop sky={sky ?? skyOf(session.start)} seed={session.start} />
      <div className={styles.over}>
        <h2>{dateLong(session.start)}</h2>
        <p className={styles.time}>
          {clock(session.start)} to {clock(endOf(session))}
        </p>
        {(session.focus.length > 0 || session.note || session.outside) && (
          <p className={styles.tags}>
            {session.focus.map((f) => (
              <span key={f} data-kind={subjectOf(f)}>
                {f}
              </span>
            ))}
            {session.note && <em>{session.note}</em>}
            {session.outside && <em>With {session.outside}</em>}
          </p>
        )}
        <div className={styles.acts}>
          {session.joined && !noLink && raw !== "over" && now >= session.start && (
            <p className={styles.live}>
              <i aria-hidden="true" />
              In session until {clock(endOf(session))}
            </p>
          )}
          {door === "in" ? null : noLink ? (
            <>
              {/* an outside tutor has no Chat here */}
              {!session.outside && (
                <button type="button" className={styles.join} onClick={onChat}>
                  Message {tutorFirst()}
                </button>
              )}
              <small>
                This session has no link yet. Ask {session.outside ?? tutorFirst()} for it.
              </small>
            </>
          ) : (
            <button
              type="button"
              ref={join}
              className={styles.join}
              disabled={door !== "open"}
              onClick={() => {
                // a double tap opens it once; a call that drops is joined again
                if (Date.now() - opened.current < TWICE_MS) return;
                opened.current = Date.now();
                // the meeting itself, in its own tab (a Zoom link, once the tutor's and the
                // admin's portals set one on the session)
                const meeting = meetingOf(session);
                if (meeting) window.open(meeting, "_blank", "noopener,noreferrer");
                schedule.join(session.id);
              }}
            >
              Join
              {door === "early" && (
                <small role="timer" aria-label="Time until this session">
                  in {until(session.start - now)}
                </small>
              )}
            </button>
          )}
          {door === "early" && !session.outside && (
            <Changes
              account={account}
              session={session}
              now={now}
              onMove={onMove}
              onChat={onChat}
            />
          )}
          {/* a real session never closes on this page, so it never says when it closes */}
          {door !== "early" && !noLink && (now < session.start || (!real && door === "open")) && (
            <small>
              {now < session.start
                ? `Starts in ${Math.max(1, Math.ceil((session.start - now) / MIN))} min`
                : `Closes ${clock(session.start + RULES.graceMinutes * MIN)}`}
            </small>
          )}
        </div>
      </div>
    </>
  );
}

/** Nothing is booked: the sky as it is now, and the words. */
export function Idle({ now, sky }: { now: number; sky?: Sky }) {
  return (
    <>
      <Backdrop sky={sky ?? skyOf(now)} seed={new Date(now).setHours(0, 0, 0, 0)} />
      <div className={styles.over}>
        <h2>Nothing booked</h2>
      </div>
    </>
  );
}

type Kind = "used" | "booked" | "half" | "left";
/** The most squares drawn: beyond this the rest is said as a number. */
const MOST = 50;

/** A square for every hour of the package, never one split in two: what is used, what is booked, then a last half
 *  hour as one dim square, then the free hours. */
export function squares(left: number, booked: number, used: number): Kind[] {
  const halves = (n: number) => Math.round(n * 2);
  const free = Math.floor(halves(left) / 2);
  const half = halves(left) % 2;
  const spent = Math.ceil((halves(left) + halves(booked) + halves(used)) / 2) - free - half;
  const held = Math.min(spent, Math.ceil(halves(booked) / 2));
  return [
    ...Array<Kind>(spent - held).fill("used"),
    ...Array<Kind>(held).fill("booked"),
    ...Array<Kind>(half).fill("half"),
    ...Array<Kind>(free).fill("left"),
  ];
}

/** The hours: the student's own character, the number left, and a square for every hour (green
 *  and glowing is free to book, a dim hazy green is the last half hour, blue is booked and clear is
 *  used: a booked hour is out of the number beside them too). The squares fit themselves to as many as fifty. A square that changes pops; hours just bought land
 *  one after another. */
export function Hours({
  left,
  booked,
  used,
  account,
  cheer,
  onBuy,
}: {
  left: number;
  booked: number;
  used: number;
  account: Account;
  cheer: number;
  onBuy: () => void;
}) {
  const shown = useCount(left);
  const units = squares(left, booked, used);
  const drawn = units.slice(0, MOST);
  const key = drawn.map((kind) => kind[0]).join("");
  const cells = useRef<HTMLDivElement>(null);
  const before = useRef<string | null>(null);
  useEffect(() => {
    const el = cells.current;
    const was = before.current;
    before.current = key;
    if (!el || calm()) return;
    const all = Array.from(el.querySelectorAll<HTMLElement>("i"));
    // the first time every square arrives; after that only the ones that changed
    const changed = all.filter((_, n) => key[n] !== was?.[n]);
    if (changed.length === 0) return;
    gsap.fromTo(
      changed,
      { scale: 0, rotate: -30, opacity: 0 },
      {
        scale: 1,
        rotate: 0,
        opacity: 1,
        duration: 0.5,
        stagger: was === null ? 0.012 : 0.06,
        ease: "back.out(2.4)",
        clearProps: "transform,opacity",
      }
    );
  }, [key]);
  const cap = weeklyCap(account.pack);
  return (
    <>
      <div className={hrs.buddy}>
        <Buddy size={92} cheer={cheer} />
      </div>
      <div className={hrs.hours}>
        <p className={hrs.count}>
          <b>{hoursText(shown)}</b>
          <span>{left === 1 ? "hour left" : "hours left"}</span>
        </p>
        <p className={hrs.fine}>
          {cap !== null && (
            <span>
              Up to {cap} {cap === 1 ? "session" : "sessions"} a week
            </span>
          )}
        </p>
      </div>
      <div
        className={hrs.cells}
        ref={cells}
        data-size={drawn.length > 30 ? "s" : "l"}
        role="img"
        aria-label={`${hoursText(left)} ${left === 1 ? "hour" : "hours"} free, ${hoursText(booked)} booked, ${hoursText(used)} used`}
      >
        {drawn.map((kind, n) => (
          <i key={n} data-kind={kind} />
        ))}
        {units.length > MOST && <span>+{units.length - MOST}</span>}
      </div>
      <button
        type="button"
        className={hrs.plus}
        onClick={(e) => {
          press(e.currentTarget);
          onBuy();
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path d="M5 12h14M12 5v14" />
        </svg>
        Add hours
      </button>
    </>
  );
}

/** A past session's recording, and the way to the homework set in it. */
export function Past({
  session,
  onDone,
  onHomework,
}: {
  session: Session;
  onDone: () => void;
  onHomework: () => void;
}) {
  return (
    <div className={past.past}>
      <header className={past.paneHead}>
        <h2>{dateLong(session.start)}</h2>
        <button type="button" className={styles.quiet} onClick={onDone}>
          Back
        </button>
      </header>
      {session.recording && <Recording of={session.recording} name={dateLong(session.start)} />}
      <button type="button" className={`${styles.quiet} ${past.homework}`} onClick={onHomework}>
        Open Homework
      </button>
    </div>
  );
}

/** Whether the offer is the banner of a wide screen (schedule.module.css). */
const floats = () => window.matchMedia("(min-width: 960px)").matches;

/** Offered once, on first opening: keep sessions in the family's own calendar. On a wide screen it
 *  is a small banner that slides in at the top right, and the Book card stands below it while it is there; on a
 *  phone it is the first thing on the page. Declined, the choice lives in Settings, which adds them the same
 *  way. */
export function SyncOffer({ sync }: { sync: Sync }) {
  const el = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState<"apple" | "google" | null>(null);
  // a real student's own calendar link. The offer stands in its place while the link is read, so nothing under it
  // moves when it comes; only one that could not be read takes the offer away
  const real = isReal();
  const [links, setLinks] = useState<CalendarFeedLinks | "failed" | null>(null);
  const asks = real && sync === "ask";
  useEffect(() => {
    if (!asks) return;
    let live = true;
    getCalendarFeedLinks().then(
      (l) => live && setLinks(l),
      () => live && setLinks("failed")
    );
    return () => {
      live = false;
    };
  }, [asks]);
  const showing = links !== "failed" && (sync === "ask" || said !== null);
  const opening = real && links === null;
  // before the first paint, so it is never seen in its place and then again on its way there
  useLayoutEffect(() => {
    const pane = el.current?.parentElement?.querySelector(`:scope > .${styles.pane}`);
    // once the banner is gone the style sheet says the same
    const gone = () => void (pane && gsap.set(pane, { clearProps: "marginTop" }));
    if (!showing || !el.current || calm()) return gone;
    gsap.fromTo(el.current, floats() ? { x: 60, opacity: 0 } : { y: -12, opacity: 0 }, {
      x: 0,
      y: 0,
      opacity: 1,
      duration: 0.6,
      ease: "expo.out",
      clearProps: "transform,opacity",
    });
    return gone;
  }, [showing]);
  if (!showing) return null;
  const away = (then: () => void) => {
    if (!el.current || calm()) return then();
    // the Book card comes up into the banner's place as it leaves
    const pane = floats() && el.current.parentElement?.querySelector(`:scope > .${styles.pane}`);
    if (pane) gsap.to(pane, { marginTop: 0, duration: 0.22, ease: "power2.out" });
    gsap.to(el.current, {
      ...(floats() ? { x: 80 } : { height: 0, paddingTop: 0, paddingBottom: 0, marginBottom: -12 }),
      opacity: 0,
      // an exit on the out curve, quickly (DESIGN.md 11)
      duration: 0.22,
      ease: "power2.out",
      onComplete: then,
    });
  };
  const answer = (choice: "apple" | "google" | "later") => {
    if (choice === "later") return away(() => schedule.sync("later"));
    if (links)
      if (choice === "google") window.open(links.googleUrl, "_blank", "noopener,noreferrer");
      else window.location.href = links.webcalUrl;
    setSaid(choice);
    window.setTimeout(() => away(() => schedule.sync(choice)), 1700);
  };
  return (
    <div className={styles.sync} ref={el}>
      {said ? (
        <p role="status">
          {said === "apple" ? <AppleCalendarLogo size={22} /> : <GoogleCalendarLogo size={22} />}
          {real ? "Opening" : "Added to"} {said === "apple" ? "Apple" : "Google"} Calendar
        </p>
      ) : (
        <>
          <b>Add sessions to your calendar</b>
          <button type="button" disabled={opening} onClick={() => answer("apple")}>
            <AppleCalendarLogo size={22} />
            Apple Calendar
          </button>
          <button type="button" disabled={opening} onClick={() => answer("google")}>
            <GoogleCalendarLogo size={22} />
            Google Calendar
          </button>
          <button type="button" data-quiet onClick={() => answer("later")}>
            Not now
          </button>
        </>
      )}
    </div>
  );
}
