"use client";

// Today's first screen: what needs him. On the left the ring, which fills as he settles things, and
// what is next on the calendar; on the right each thing as a row that opens in place
// and is settled there (NeedBody.tsx). It is the student's Today, with his work in it.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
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
import ui from "../_portal/admin.module.css";
import { Avatar, soft } from "../_portal/ui";
import { unsettleNeed } from "../today-actions";
import NeedBody from "./NeedBody";
import type { Gone } from "./settle";
import Rolling from "./Rolling";
import t from "./today.module.css";

/** How many of one kind show before the rest fold behind "4 more calls". */
const SHOWN = 3;
/** How many rows of every kind show before the rest wait behind "12 more": a day's list reads at a
 *  glance, and a pane much taller than the screen loses its frost at a Mac's sharpness. */
const FIRST = 8;
/** How many more of a kind one press adds: 200 reported questions at once make a page nobody can get around. */
const STEP = 20;
const PERSON: ReadonlySet<NeedKind> = new Set<NeedKind>([
  "renewal",
  "private",
  "call",
  "task",
  "message",
  "move",
  "pay",
  "claim",
  "pro",
  "score",
  "start",
  "seat",
  "date",
  "tutor",
  "apply",
  "chat",
  "paused",
]);

/** One line of "Done today": what, when, and which admin. */
export interface DoneLine {
  words: string;
  at: string;
  by: string | null;
  /** It waited on him, so the ring counts it. */
  waited: boolean;
}

export default function Waiting({
  needs,
  doneToday,
  next,
}: {
  needs: Needs;
  /** What was settled or changed today, newest first. */
  doneToday: DoneLine[];
  next: NextUp[];
}) {
  const router = useRouter();
  // what he settled here, by the row's id, with the words for it
  const [gone, setGone] = useState<ReadonlyMap<string, DoneLine>>(new Map());
  // read again without a row he settled: the same trouble tomorrow is a new row, not a settled one
  useEffect(() => {
    const here = new Set(needs.list.map((n) => n.id));
    setGone((s) => {
      const kept = [...s].filter(([id]) => here.has(id));
      return kept.length === s.size ? s : new Map(kept);
    });
  }, [needs]);
  const [said, setSaid] = useState<Gone | null>(null);
  // how many of a kind he opened
  const [wide, setWide] = useState<ReadonlyMap<NeedKind, number>>(new Map());
  const [whole, setWhole] = useState(false);
  // what a press on "6 more messages" did, for a screen reader
  const [told, setTold] = useState("");
  // the row the keyboard goes to once it is drawn: the button he pressed is gone or has moved
  const main = useRef<HTMLElement>(null);
  const goTo = useRef<string | null>(null);
  useEffect(() => {
    const id = goTo.current;
    if (!id) return;
    goTo.current = null;
    const rows = main.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [];
    for (const row of rows)
      if (row.dataset.row === id) (row.querySelector("button") ?? row).focus();
  }, [wide, whole]);
  const widen = (k: NeedKind, to: number | null, row: string, words: string) => {
    goTo.current = row;
    setTold(words);
    setWide((s) => {
      const next = new Map(s);
      if (to === null) next.delete(k);
      else next.set(k, to);
      return next;
    });
  };
  const open = (all: boolean, row: string, words: string) => {
    goTo.current = row;
    setTold(words);
    setWhole(all);
  };
  const [reading, reread] = useTransition();
  const list = useMemo(() => needs.list.filter((n) => !gone.has(n.id)), [needs, gone]);
  // settled here and not read again yet: they count, and are listed, before the ones the server knows of
  const did = [...needs.list.flatMap((n) => gone.get(n.id) ?? []).reverse(), ...doneToday];
  const done = did.filter((d) => d.waited).length;
  const beyond = needs.beyond ?? [];
  const left = list.length + beyond.reduce((n, b) => n + b.n, 0);

  // The menu's numbers and the day under this follow once he pauses: reading the page again after every
  // press would make the next press wait behind it.
  const pause = useRef(0);
  const leave = useCallback(
    (id: string, title: string, g: Gone) => {
      const line = { words: `${title}: ${g.said}`, by: "You", waited: true };
      setGone((s) => new Map(s).set(id, { ...line, at: new Date().toISOString() }));
      setSaid(g);
      window.clearTimeout(pause.current);
      pause.current = window.setTimeout(() => router.refresh(), 3000);
    },
    [router]
  );
  useEffect(() => () => window.clearTimeout(pause.current), []);
  useEffect(() => {
    if (!said) return;
    const timer = window.setTimeout(() => setSaid(null), 9000);
    return () => window.clearTimeout(timer);
  }, [said]);

  const kinds = [...new Set([...list.map((n) => n.kind), ...beyond.map((b) => b.kind)])];
  let i = 0;
  // what a row that is not one thing stands for ("4 more calls"), by its key
  const stands = new Map<string, number>();
  // a kind he opened makes the first screen longer, and pushes nothing off it
  let opened = 0;
  const rows = kinds.flatMap((k) => {
    const all = list.filter((n) => n.kind === k);
    const to = wide.get(k) ?? SHOWN;
    // one more is shown, never hidden behind a button as tall as itself
    const shown = all.length <= to + 1 ? all : all.slice(0, to);
    const rest = all.length - shown.length;
    const key = `more-${k}`;
    stands.set(key, rest);
    if (wide.has(k)) opened += Math.max(0, shown.length - SHOWN);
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
          <NeedBody need={n} onGone={(g) => leave(n.id, n.title, g)} />
        </OpenRow>
      )),
      ...(rest > 0 || wide.has(k)
        ? [
            <li key={key} className={`${op.item} ${t.folds}`} data-row={key}>
              {rest > 0 && (
                <button
                  type="button"
                  className={t.more}
                  onClick={() => {
                    const next = shown.length + STEP;
                    const now = all.length <= next + 1 ? all.length : next;
                    widen(
                      k,
                      next,
                      all[shown.length].id,
                      `${now - shown.length} more ${KIND_MANY[k]} listed`
                    );
                  }}
                >
                  {rest} more {KIND_MANY[k]}
                </button>
              )}
              {wide.has(k) && (
                <button
                  type="button"
                  className={t.more}
                  onClick={() => widen(k, null, key, "Fewer listed")}
                >
                  Show fewer {KIND_MANY[k]}
                </button>
              )}
            </li>,
          ]
        : []),
      ...beyond
        .filter((b) => b.kind === k)
        .map((b) => {
          stands.set(`beyond-${k}`, b.n);
          return (
            <li
              key={`beyond-${k}`}
              className={`${op.item} ${t.beyond}`}
              data-row={`beyond-${k}`}
              tabIndex={-1}
            >
              {b.what} not listed here: {b.n.toLocaleString("en-US")}
            </li>
          );
        }),
    ];
  });
  const fits = FIRST + opened;
  const first = rows.slice(0, fits);
  // the rows on screen and what their own "more" buttons stand for: the last button is for the rest, so the page
  // adds up to the number in the ring
  const seen = first.reduce((n, r) => n + (stands.get(String(r.key)) ?? 1), 0);
  return (
    <div className={t.today}>
      <section className={`${glass} ${t.side}`} aria-label="At a glance">
        <Ring left={left} done={done} />
        <ComingUp next={next} />
      </section>

      <section ref={main} className={`${glass} ${t.main}`} aria-label="Needs you">
        <p className={ui.srOnly} role="status">
          {told}
        </p>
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
            {rows.length <= fits + 1 ? (
              rows
            ) : whole ? (
              <>
                {rows}
                <li key="more" className={op.item} data-row="more">
                  <button
                    type="button"
                    className={t.more}
                    onClick={() => open(false, "more", "Fewer listed")}
                  >
                    Show fewer
                  </button>
                </li>
              </>
            ) : (
              <>
                {first}
                <li key="more" className={op.item} data-row="more">
                  <button
                    type="button"
                    className={t.more}
                    onClick={() => open(true, String(rows[fits].key), "The rest is listed")}
                  >
                    {left - seen} more
                  </button>
                </li>
              </>
            )}
          </OpenList>
        )}
        <Follows className={t.foot}>
          <Finished lines={did} />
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
                      void unsettleNeed({ id }).then(
                        (r) => {
                          if (!r.ok) return setSaid({ said: r.error, undo: id });
                          setGone((s) => {
                            const back = new Map(s);
                            back.delete(id);
                            return back;
                          });
                          router.refresh();
                        },
                        () => setSaid({ said: "That did not go through. Try again.", undo: id })
                      );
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
    <div className={t.left}>
      <div className={t.ring}>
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
          <Rolling value={left} />
        )}
      </div>
      <p>{left ? "Left today" : "All done"}</p>
    </div>
  );
}

/** The next things on the calendar, the first with a clock counting down to it. */
function ComingUp({ next }: { next: NextUp[] }) {
  const now = useClock();
  const [all, setAll] = useState(false);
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
    <ul className={t.next} aria-label="Coming up" data-all={all || undefined}>
      {ahead.map((n, i) => {
        const c = cut(Date.parse(n.at) - now);
        return (
          <li key={n.id}>
            <Link href={n.href}>
              <small>
                {n.what}, {time(n.at)}
              </small>
              <b>{soft(n.title)}</b>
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
      {/* a phone shows the first one only */}
      {ahead.length > 1 && !all && (
        <li className={t.nextMore}>
          <button type="button" className={t.more} onClick={() => setAll(true)}>
            {ahead.length === 2 ? "Show the next one" : `Show the next ${ahead.length - 1}`}
          </button>
        </li>
      )}
    </ul>
  );
}

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", {
    timeZone: "America/Chicago",
    hour: "numeric",
    minute: "2-digit",
  });

/** What was done today, behind one button at the foot, as the student's finished work is. */
function Finished({ lines }: { lines: DoneLine[] }) {
  const still = useStill();
  const [open, setOpen] = useState(false);
  if (!lines.length) return null;
  return (
    <div className={t.finished}>
      <button
        type="button"
        className={t.completed}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Done today <b>{lines.length}</b>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M6.500 9.500L12 15l5.500-5.500" />
        </svg>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={still ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={still ? undefined : { opacity: 0, y: -6, transition: { duration: 0.16 } }}
            transition={still ? { duration: 0 } : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {lines.map((d, i) => (
              <li key={i}>
                {d.words}
                <small>{[clock(d.at), d.by].filter(Boolean).join(", ")}</small>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
