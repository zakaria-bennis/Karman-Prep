"use client";

// Today's first screen: what needs him. On the left the ring, which fills as he settles things, a line
// that changes, and what is next on the calendar; on the right each thing as a row that opens in place
// and is settled there (NeedBody.tsx). It is the student's Today, with his work in it.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cut, useClock } from "@/app/dashboard/student/_portal/homeworkMotion";
import { Pill, glass, kit } from "@/components/portal-kit/kit";
import {
  KIND_MANY,
  KIND_WORD,
  type Need,
  type NeedKind,
  type Needs,
} from "@/lib/admin/portal/needs-types";
import type { NextUp } from "@/lib/admin/portal/today";
import { useStill } from "@/lib/painting/useStill";
import { DayTile, Follows, OpenList, OpenRow, op } from "../_portal/opens";
import { Avatar } from "../_portal/ui";
import { unsettleNeed } from "../today-actions";
import NeedBody, { type Gone } from "./NeedBody";
import Rolling from "./Rolling";
import t from "./today.module.css";

/** How many of one kind show before the rest fold behind "4 more calls". */
const SHOWN = 3;
const PERSON: ReadonlySet<NeedKind> = new Set<NeedKind>([
  "call",
  "message",
  "claim",
  "pro",
  "score",
  "start",
  "seat",
  "tutor",
  "chat",
]);

export default function Waiting({
  needs,
  doneToday,
  lines,
  next,
}: {
  needs: Needs;
  /** What he settled today, in words, newest first. */
  doneToday: string[];
  /** The changing line under the ring (Lines.tsx): it comes when the days have been read. */
  lines: ReactNode;
  next: NextUp[];
}) {
  const router = useRouter();
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [said, setSaid] = useState<Gone | null>(null);
  const [wide, setWide] = useState<ReadonlySet<NeedKind>>(new Set());
  const [reading, reread] = useTransition();
  const list = useMemo(() => needs.list.filter((n) => !gone.has(n.id)), [needs, gone]);
  // a row the server still lists after it was settled here stays away; one that comes back later (it
  // happened again) is a new visit
  const done = doneToday.length + needs.list.filter((n) => gone.has(n.id)).length;
  const left = list.length;

  const leave = useCallback(
    (id: string, g: Gone) => {
      setGone((s) => new Set(s).add(id));
      setSaid(g);
      router.refresh();
    },
    [router]
  );
  useEffect(() => {
    if (!said) return;
    const timer = window.setTimeout(() => setSaid(null), 9000);
    return () => window.clearTimeout(timer);
  }, [said]);

  const kinds = [...new Set(list.map((n) => n.kind))];
  let i = 0;
  return (
    <div className={t.today}>
      <section className={`${glass} ${t.side}`} aria-label="At a glance">
        <Ring left={left} done={done} />
        {lines}
        <ComingUp next={next} />
      </section>

      <section className={`${glass} ${t.main}`} aria-label="Needs you">
        <header className={t.head}>
          <h2>Needs you</h2>
        </header>
        {needs.unread.length > 0 && (
          <div className={t.unread} role="alert">
            <p>{`${say(needs.unread)} didn’t load.`}</p>
            <button
              type="button"
              className={kit.quiet}
              aria-busy={reading || undefined}
              onClick={() => reread(() => router.refresh())}
            >
              Try again
            </button>
          </div>
        )}
        {left === 0 ? (
          !needs.unread.length && (
            <div className={t.clear}>
              <b>All clear</b>
            </div>
          )
        ) : (
          <OpenList label="What needs you">
            {kinds.flatMap((k) => {
              const all = list.filter((n) => n.kind === k);
              // one more is shown, never hidden behind a button as tall as itself
              const shown = wide.has(k) || all.length <= SHOWN + 1 ? all : all.slice(0, SHOWN);
              return [
                ...shown.map((n) => (
                  <OpenRow
                    key={n.id}
                    id={n.id}
                    i={i++}
                    lead={<Lead need={n} />}
                    title={n.title}
                    detail={n.detail}
                    end={<Pill tone={n.late ? "warn" : "calm"}>{KIND_WORD[n.kind]}</Pill>}
                  >
                    <NeedBody need={n} onGone={(g) => leave(n.id, g)} />
                  </OpenRow>
                )),
                ...(all.length > shown.length
                  ? [
                      <li key={`more-${k}`} className={op.item}>
                        <button
                          type="button"
                          className={t.more}
                          onClick={() => setWide((s) => new Set(s).add(k))}
                        >
                          {all.length - shown.length} more {KIND_MANY[k]}
                        </button>
                      </li>,
                    ]
                  : []),
              ];
            })}
          </OpenList>
        )}
        <Follows className={t.foot}>
          <Finished words={doneToday} />
          <AnimatePresence>
            {said && (
              <motion.p
                key={said.said}
                className={t.said}
                role="status"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.16 } }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                {said.said}
                {said.undo && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = said.undo!;
                      setSaid(null);
                      void unsettleNeed({ id }).then((r) => {
                        if (!r.ok) return setSaid({ said: r.error });
                        setGone((s) => {
                          const back = new Set(s);
                          back.delete(id);
                          return back;
                        });
                        router.refresh();
                      });
                    }}
                  >
                    Undo
                  </button>
                )}
              </motion.p>
            )}
          </AnimatePresence>
        </Follows>
      </section>
    </div>
  );
}

const say = (names: string[]) =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1].toLowerCase()}`;

function Lead({ need }: { need: Need }) {
  if (need.kind === "workshop") return <DayTile iso={need.startsAt} />;
  if (PERSON.has(need.kind)) return <Avatar name={need.title} />;
  if (need.kind === "people" && need.people[0])
    return <Avatar name={need.people[0].name} role={need.people[0].role} />;
  return null;
}

const R = 74;
const ROUND = 2 * Math.PI * R;

/** What is left, inside a ring that fills with each thing settled today. */
function Ring({ left, done }: { left: number; done: number }) {
  const all = left + done;
  return (
    <div
      className={t.ring}
      role="img"
      aria-label={left ? `${left} left, ${done} done today` : `All clear, ${done} done today`}
    >
      <svg viewBox="0 0 168 168" width="168" height="168" aria-hidden="true">
        <circle cx="84" cy="84" r={R} className={t.track} />
        <circle
          cx="84"
          cy="84"
          r={R}
          className={t.fill}
          data-none={all > 0 && !done ? "" : undefined}
          strokeDasharray={ROUND}
          strokeDashoffset={ROUND * (1 - (all ? done / all : 1))}
          transform="rotate(-90 84 84)"
        />
      </svg>
      {left === 0 ? (
        <svg className={t.tick} viewBox="0 0 24 24" width="64" height="64" aria-hidden="true">
          <path d="M5.500 12.500l4.200 4.200L18.500 8" pathLength={1} />
        </svg>
      ) : (
        <p>
          <Rolling value={left} />
          <span>left</span>
        </p>
      )}
    </div>
  );
}

/** The next things on the calendar, the first with a clock counting down to it. */
function ComingUp({ next }: { next: NextUp[] }) {
  const now = useClock();
  const ahead = next.filter((n) => Date.parse(n.at) > now - 3_600_000).slice(0, 3);
  if (!ahead.length) return null;
  const time = (iso: string) =>
    new Date(iso).toLocaleString("en-US", {
      timeZone: "America/Chicago",
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
    });
  return (
    <ul className={t.next} aria-label="Coming up">
      {ahead.map((n, i) => {
        const c = cut(Date.parse(n.at) - now);
        return (
          <li key={`${n.at}-${n.title}`}>
            <Link href={n.href}>
              <small>
                {n.what}, {time(n.at)}
              </small>
              <b>{n.title}</b>
              {i === 0 && (
                <em suppressHydrationWarning>
                  {c.days
                    ? `${c.days}d ${c.hours}h`
                    : Date.parse(n.at) > now
                      ? `${c.hours}h ${c.minutes}m`
                      : "Now"}
                </em>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** What was settled today, behind one button at the foot, as the student's finished work is. */
function Finished({ words }: { words: string[] }) {
  const still = useStill();
  const [open, setOpen] = useState(false);
  if (!words.length) return null;
  return (
    <div className={t.finished}>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={still ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={still ? undefined : { opacity: 0, y: -6, transition: { duration: 0.16 } }}
            transition={still ? { duration: 0 } : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {words.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
      <button
        type="button"
        className={t.completed}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Done today <b>{words.length}</b>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M6.500 14.500L12 9l5.500 5.500" />
        </svg>
      </button>
    </div>
  );
}
