"use client";
/*
 * The class while it practices: one list in three parts that fold, one name to a row, and a search. The
 * three headings and their counts stay in sight while the names scroll, for a class of 3 or of 60. A
 * student who needs help raises a hand, so nothing here says who is stuck (founder, 2026-12-30).
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { clockWords, isNamed, type Place, type Placed } from "@/lib/school/practice-rules";
import { endPractice, practiceNow } from "../practice-actions";
import { Problem, useAct } from "./act";
import { Head } from "./bits";
import { GO, ON_SKY } from "./btn";
import p from "./practice.module.css";
import s from "./school.module.css";

const PARTS: readonly { at: Place; title: string }[] = [
  { at: "waiting", title: "Not started" },
  { at: "going", title: "In progress" },
  { at: "done", title: "Done" },
];

/** How often the class is read again while the page is in view. */
const EVERY_MS = 8_000;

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
  const asked = find.trim();
  const found = asked ? places.filter((x) => isNamed(x.name, asked)) : places;
  return (
    <div className={`${s.page} ${p.watch}`}>
      <Head
        title={title}
        back={{ href: `/school/classes/${classId}`, label: className }}
        actions={
          <>
            <span className={`${lib.glass} ${p.clock}`} role="timer" aria-label="Time left">
              {clockWords(ms)}
            </span>
            <button
              type="button"
              className={up ? GO : ON_SKY}
              aria-busy={pending || undefined}
              onClick={() => run(() => endPractice({ classId, practiceId }))}
            >
              {up ? "Results" : "End"}
            </button>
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
              const open = asked ? them.length > 0 : !shut[at];
              return [
                <h2 key={at} data-at={at} style={{ "--i": i } as CSSProperties}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setShut((x) => ({ ...x, [at]: !x[at] }))}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
                    </svg>
                    {name}
                    <b>{places.filter((x) => x.at === at).length}</b>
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
