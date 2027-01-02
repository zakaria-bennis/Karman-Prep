"use client";
/*
 * The class while it practices: one list in three parts that fold, one name to a row, and a search. The
 * three headings and their counts stay in sight while the names scroll, for a class of 3 or of 60. Where the
 * names cannot all be in sight, only the first part with anyone in it starts open, so no part looks open with
 * its names out of sight; a press on a heading brings its names up. A
 * student who needs help raises a hand, so nothing here says who is stuck (founder, 2026-12-30).
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { clockWords, isNamed, type Place, type Placed } from "@/lib/school/practice-rules";
import { endPractice, practiceNow } from "../practice-actions";
import { Problem, useAct } from "./act";
import { Ask } from "./Ask";
import { Head } from "./bits";
import { GO, ON_SKY } from "./btn";
import { useTell } from "./Told";
import p from "./practice.module.css";
import s from "./school.module.css";

const PARTS: readonly { at: Place; title: string }[] = [
  { at: "waiting", title: "Not started" },
  { at: "going", title: "In progress" },
  { at: "done", title: "Done" },
];

/** How often the class is read again while the page is in view. */
const EVERY_MS = 8_000;

/** More names than this are not all in sight at once. */
const IN_SIGHT = 8;

/** Whether a part's first names can be seen: some room is left between its heading and the next one. */
function inSight(heading: HTMLElement): boolean {
  const list = heading.nextElementSibling!;
  const next = list.nextElementSibling;
  const here = heading.getBoundingClientRect();
  const end = next
    ? next.getBoundingClientRect().top
    : heading.parentElement!.getBoundingClientRect().bottom;
  return end - here.bottom >= here.height / 2;
}

/** Scrolls a part's names up to just under its heading, which stops under the headings before it. */
function bringUp(heading: HTMLElement, nth: number) {
  const list = heading.nextElementSibling!;
  const box = heading.parentElement!;
  box.scrollTop +=
    list.getBoundingClientRect().top -
    box.getBoundingClientRect().top -
    (nth + 1) * heading.getBoundingClientRect().height;
}

export function PracticeWatch({
  classId,
  className,
  practiceId,
  title,
  first,
  left,
}: {
  classId: string;
  className: string;
  practiceId: string;
  title: string;
  first: Placed[];
  /** Time left as the page was made, in ms. */
  left: number;
}) {
  const router = useRouter();
  const { run, pending, problem } = useAct();
  const tell = useTell();
  const [places, setPlaces] = useState(first);
  // the end, by this device's own clock: what is left is the server's
  const ends = useRef<number | null>(null);
  const [ms, setMs] = useState(left);
  const [find, setFind] = useState("");
  const [shut, setShut] = useState<Partial<Record<Place, boolean>>>({});

  useEffect(() => {
    ends.current ??= performance.now() + left;
    const t = window.setInterval(() => setMs(ends.current! - performance.now()), 250);
    return () => window.clearInterval(t);
  }, [left]);

  const look = useCallback(async () => {
    const now = await practiceNow({ classId, practiceId }).catch(() => null);
    // a read that failed leaves the last one up; the next is seconds away
    if (!now?.ok) return;
    ends.current = performance.now() + now.left;
    // ended on another screen: this page is its results now
    if (now.over) router.refresh();
    else setPlaces(now.places);
  }, [classId, practiceId, router]);
  useEffect(() => {
    const seen = () => {
      if (document.visibilityState === "visible") void look();
    };
    const t = window.setInterval(seen, EVERY_MS);
    document.addEventListener("visibilitychange", seen);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [look]);

  const up = ms <= 0;
  const end = () => endPractice({ classId, practiceId });
  const asked = find.trim();
  const found = asked ? places.filter((x) => isNamed(x.name, asked)) : places;
  const firstAt = PARTS.find(({ at }) => places.some((x) => x.at === at))?.at;
  const isOpen = (at: Place) => !(shut[at] ?? (places.length > IN_SIGHT && at !== firstAt));
  const press = (heading: HTMLElement, at: Place, nth: number, open: boolean) => {
    // open with its names out of sight: they come up, and it stays open
    const empty = !places.some((x) => x.at === at);
    if (open && (empty || inSight(heading))) return setShut((x) => ({ ...x, [at]: true }));
    flushSync(() => setShut((x) => ({ ...x, [at]: false })));
    bringUp(heading, nth);
  };
  return (
    <div className={`${s.page} ${p.watch}`}>
      <Head
        under
        title={title}
        back={{ href: `/school/classes/${classId}`, label: className }}
        actions={
          <>
            <span className={`${lib.glass} ${p.clock}`} role="timer" aria-label="Time left">
              {clockWords(ms)}
            </span>
            {up ? (
              <button
                type="button"
                className={GO}
                aria-busy={pending || undefined}
                onClick={() => run(end, (r) => r.ok && tell(r.message))}
              >
                Results
              </button>
            ) : (
              <Ask
                title="End the practice?"
                yes="End practice"
                no="Keep going"
                act={end}
                trigger={(ask) => (
                  <button type="button" className={ON_SKY} onClick={ask}>
                    End
                  </button>
                )}
              >
                It ends now for the whole class.
              </Ask>
            )}
          </>
        }
      />
      <Problem of={{ problem }} />
      <section className={`${lib.glass} ${p.class}`} aria-label="The class">
        <label className={p.find}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.500" />
            <path d="M16 16l4.500 4.500" />
          </svg>
          <input
            type="search"
            placeholder="Find a student"
            aria-label="Find a student"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
        </label>
        {asked && !found.length ? (
          <p className={p.none} role="status">
            No student by that name
          </p>
        ) : (
          <div className={p.lists} data-lenis-prevent>
            {PARTS.map(({ at, title: name }, i) => {
              const them = found.filter((x) => x.at === at);
              const open = asked ? them.length > 0 : isOpen(at);
              return [
                <h2 key={at} data-at={at} style={{ "--i": i } as CSSProperties}>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-label={`${name}, ${them.length}`}
                    onClick={(e) => press(e.currentTarget.parentElement!, at, i, open)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
                    </svg>
                    {name}
                    <b>{them.length}</b>
                  </button>
                </h2>,
                open && (
                  <ul key={`${at} names`} aria-label={name}>
                    {them.map((x) => (
                      <li key={x.seatId}>{x.name}</li>
                    ))}
                  </ul>
                ),
              ];
            })}
          </div>
        )}
      </section>
    </div>
  );
}
