"use client";

// A day of the business, stepped through as the student steps through a day of homework: what came in,
// who joined, how much was practiced and who was taught, then each of them by the time it happened. Week
// lays seven days side by side, showing whichever figure is chosen; pressing a day goes to it. Everything is real (src/lib/admin/portal/days.ts).
import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { arrive } from "@/app/dashboard/student/_portal/homeworkMotion";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { count, money as cents } from "@/components/portal-kit/format";
import { glass } from "@/components/portal-kit/kit";
import { addParts, madeOf } from "@/lib/admin/money/made-of";
import type { AdminDay, DayItem } from "@/lib/admin/portal/days";
import { useStill } from "@/lib/painting/useStill";
import { First } from "../_portal/First";
import { Avatar } from "../_portal/ui";
import Rolling from "./Rolling";
import { yearOf } from "@/lib/admin/portal/year";
import t from "./today.module.css";

const dollars = (n: number) => `${n < 0 ? "−" : ""}${cents(Math.round(Math.abs(n) * 100))}`;
const at = (key: string) => new Date(`${key}T12:00:00Z`);
const said = (key: string, o: Intl.DateTimeFormatOptions) =>
  at(key).toLocaleDateString("en-US", { timeZone: "UTC", ...o });
/** "Dec 31", or with its year in another one. */
const dated = (key: string) => said(key, { month: "short", day: "numeric", ...yearOf(at(key)) });
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", {
    timeZone: "America/Chicago",
    hour: "numeric",
    minute: "2-digit",
  });
const LISTED = 6;

const Chevron = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d={back ? "M14.500 6.500L9 12l5.500 5.500" : "M9.500 6.500L15 12l-5.500 5.500"} />
  </svg>
);

export default function Days({
  days,
  testers = false,
}: {
  days: AdminDay[];
  /** There are test accounts: the page says which numbers leave them out. */
  testers?: boolean;
}) {
  const still = useStill();
  const last = days.length - 1;
  const [index, setIndex] = useState(last);
  const [week, setWeek] = useState(false);
  const from = useRef(0);
  const body = useRef<HTMLDivElement>(null);
  // the week shown: this one, or the one before it
  const thisWeek = index > last - 7;
  const seven = thisWeek ? days.slice(-7) : days.slice(-14, -7);
  const day = days[index];
  const go = (to: number) => {
    from.current = to > index ? 1 : -1;
    setIndex(Math.max(0, Math.min(last, to)));
  };
  useEffect(() => {
    if (from.current !== 0) arrive(body.current, from.current);
  }, [index, week]);
  const name =
    index === last
      ? "Today"
      : index === last - 1
        ? "Yesterday"
        : said(day.key, { weekday: "long" });

  return (
    <section className={`${glass} ${t.days}`} aria-label={week ? "Week" : "Day"}>
      <header className={t.daysHead}>
        <button
          type="button"
          className={t.arrow}
          aria-label={week ? "The week before" : "The day before"}
          disabled={week ? !thisWeek : index === 0}
          onClick={() => go(week ? last - 7 : index - 1)}
        >
          <Chevron back />
        </button>
        <h2 aria-live="polite">
          {week ? (
            `${dated(seven[0].key)} to ${dated(seven[6].key)}`
          ) : (
            <>
              {name} <small>{dated(day.key)}</small>
            </>
          )}
        </h2>
        <button
          type="button"
          className={t.arrow}
          aria-label={week ? "The week after" : "The day after"}
          disabled={week ? thisWeek : index === last}
          onClick={() => go(week ? last : index + 1)}
        >
          <Chevron />
        </button>
        <div className={`${lib.filter} ${t.views}`} role="group" aria-label="Show">
          {[false, true].map((w) => (
            <button
              key={String(w)}
              type="button"
              aria-pressed={week === w}
              onClick={() => {
                from.current = w ? 1 : -1;
                setWeek(w);
              }}
            >
              {week === w && (
                <motion.span
                  layoutId="admin-day-view"
                  className={lib.lens}
                  transition={still ? STILL : SLIDE}
                />
              )}
              <span>{w ? "Week" : "Day"}</span>
            </button>
          ))}
        </div>
      </header>
      <div ref={body}>
        {week ? (
          <Week
            days={seven}
            today={days[last].key}
            onDay={(key) => {
              from.current = -1;
              setIndex(days.findIndex((d) => d.key === key));
              setWeek(false);
            }}
          />
        ) : (
          <Day key={day.key} day={day} />
        )}
      </div>
      {testers && (
        <p className={t.testers}>
          Test accounts are left out here, except in Questions answered. People shows them too.
        </p>
      )}
    </section>
  );
}

function Day({ day }: { day: AdminDay }) {
  const [all, setAll] = useState(false);
  const made = day.parts && madeOf(day.parts);
  const facts: Array<[string, number | null, string | undefined, string]> = [
    [
      "Money in",
      day.money,
      day.money === null ? undefined : dollars(day.money),
      "/admin/money?tab=ledger",
    ],
    ["New people", day.people, undefined, "/admin/people?sort=new"],
    [
      "Questions answered",
      day.answers,
      day.answers === null ? undefined : count(day.answers),
      "/admin/money?tab=growth",
    ],
    [day.sessions === 1 ? "Session" : "Sessions", day.sessions, undefined, "/admin/private"],
  ];
  const shown = all ? day.items : day.items.slice(0, LISTED);
  return (
    <div className={t.dayBody}>
      <div className={t.facts} data-in>
        {facts.map(([label, n, words, href]) => (
          <Link key={label} href={href}>
            {n === null ? <b className={t.unknown}>Not read</b> : <Rolling value={n} say={words} />}
            <span>{label}</span>
            {label === "Money in" && made && <small>{made}</small>}
          </Link>
        ))}
      </div>
      {day.items.length === 0 ? (
        <p className={t.quiet} data-in>
          Nothing else that day.
        </p>
      ) : (
        <ul className={t.feed} aria-label="What happened">
          {shown.map((x, i) => (
            <Happened key={`${x.at}-${i}`} item={x} />
          ))}
        </ul>
      )}
      {day.items.length > LISTED && !all && (
        <button type="button" className={t.more} onClick={() => setAll(true)}>
          {count(day.all - LISTED)} more
        </button>
      )}
      {all && <First n={day.items.length} of={day.all} />}
    </div>
  );
}

function Happened({ item }: { item: DayItem }) {
  const inner = (
    <>
      <time dateTime={item.at}>{clock(item.at)}</time>
      <Avatar name={item.title} />
      <span className={t.feedWords}>
        <b>{item.title}</b>
        {item.detail && <small>{item.detail}</small>}
      </span>
      {item.worth !== undefined && (
        <em data-down={item.worth < 0 || undefined}>{dollars(item.worth)}</em>
      )}
    </>
  );
  return <li data-in>{item.href ? <Link href={item.href}>{inner}</Link> : <div>{inner}</div>}</li>;
}

type Measure = "money" | "people" | "answers" | "sessions";
const MEASURES: Array<[Measure, string]> = [
  ["money", "Money in"],
  ["people", "New people"],
  ["answers", "Questions answered"],
  ["sessions", "Sessions"],
];
const inWords = (m: Measure, n: number | null) =>
  n === null ? "Not read" : m === "money" ? dollars(n) : count(n);

/** Seven days side by side. The tile chosen above is what the bars show, one number under each. */
function Week({
  days,
  today,
  onDay,
}: {
  days: AdminDay[];
  today: string;
  onDay: (key: string) => void;
}) {
  const still = useStill();
  const [shows, setShows] = useState<Measure>("money");
  const top = Math.max(1, ...days.map((d) => d[shows] ?? 0));
  const total = (m: Measure) =>
    days.some((d) => d[m] === null) ? null : days.reduce((n, d) => n + (d[m] ?? 0), 0);
  const name = MEASURES.find(([m]) => m === shows)![1];
  const made = madeOf(addParts(days.flatMap((d) => d.parts ?? [])));
  return (
    <div className={t.dayBody}>
      <div className={t.facts} role="group" aria-label="What the bars show" data-in>
        {MEASURES.map(([m, label]) => (
          <button
            key={m}
            type="button"
            className={t.pick}
            aria-pressed={shows === m}
            onClick={() => setShows(m)}
          >
            {shows === m && (
              <motion.span
                layoutId="admin-week-shows"
                className={t.lens}
                transition={still ? STILL : SLIDE}
              />
            )}
            {total(m) === null ? (
              <b className={t.unknown}>Not read</b>
            ) : (
              <span className={t.rolling}>
                <b>{inWords(m, total(m))}</b>
              </span>
            )}
            <span>{label}</span>
            {m === "money" && made && total(m) !== null && <small>{made}</small>}
          </button>
        ))}
      </div>
      <ul className={t.week} aria-label={`${name}, each day`}>
        {days.map((d) => {
          const n = d[shows];
          return (
            <li key={d.key} data-in data-today={d.key === today || undefined}>
              <button
                type="button"
                onClick={() => onDay(d.key)}
                aria-label={`${said(d.key, { weekday: "long", month: "long", day: "numeric" })}, ${name}: ${inWords(shows, n)}`}
              >
                <span className={t.weekDay}>
                  <b>{d.key === today ? "Today" : said(d.key, { weekday: "short" })}</b>
                  <i>{said(d.key, { day: "numeric" })}</i>
                </span>
                <span className={t.column} aria-hidden="true">
                  {/* a new measure is a new bar, so it grows again */}
                  <i
                    key={shows}
                    data-none={(n ?? 0) <= 0 || undefined}
                    style={{ "--v": Math.max(0, n ?? 0) / top } as CSSProperties}
                  />
                </span>
                <span className={t.weekValue}>{inWords(shows, n)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
