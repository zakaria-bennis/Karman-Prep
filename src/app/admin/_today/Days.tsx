"use client";

// A day of the business, stepped through as the student steps through a day of homework: what came in,
// who joined, how much was practiced and who was taught, then each of them by the time it happened. Week
// lays seven days side by side; pressing one goes to it. Everything is real (src/lib/admin/portal/days.ts).
import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { arrive } from "@/app/dashboard/student/_portal/homeworkMotion";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { count, money as cents } from "@/components/portal-kit/format";
import { glass } from "@/components/portal-kit/kit";
import type { AdminDay, DayItem } from "@/lib/admin/portal/days";
import { useStill } from "@/lib/painting/useStill";
import { Avatar } from "../_portal/ui";
import Rolling from "./Rolling";
import t from "./today.module.css";

const dollars = (n: number) => `${n < 0 ? "−" : ""}${cents(Math.round(Math.abs(n) * 100))}`;
const at = (key: string) => new Date(`${key}T12:00:00Z`);
const said = (key: string, o: Intl.DateTimeFormatOptions) =>
  at(key).toLocaleDateString("en-US", { timeZone: "UTC", ...o });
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

export default function Days({ days }: { days: AdminDay[] }) {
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
            `${said(seven[0].key, { month: "short", day: "numeric" })} to ${said(seven[6].key, { month: "short", day: "numeric" })}`
          ) : (
            <>
              {name} <small>{said(day.key, { month: "short", day: "numeric" })}</small>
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
    </section>
  );
}

function Day({ day }: { day: AdminDay }) {
  const [all, setAll] = useState(false);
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
          {day.items.length - LISTED} more
        </button>
      )}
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

/** Seven days side by side: each day's money over a bar as tall as its answers, and who joined. */
function Week({
  days,
  today,
  onDay,
}: {
  days: AdminDay[];
  today: string;
  onDay: (key: string) => void;
}) {
  const top = Math.max(1, ...days.map((d) => d.answers ?? 0));
  const sum = (of: (d: AdminDay) => number | null) => {
    const all = days.map(of);
    return all.includes(null) ? null : all.reduce<number>((n, x) => n + (x ?? 0), 0);
  };
  const totals: Array<[string, string | null]> = [
    ["Money in", sum((d) => d.money) === null ? null : dollars(sum((d) => d.money) ?? 0)],
    ["New people", count(sum((d) => d.people) ?? 0)],
    [
      "Questions answered",
      sum((d) => d.answers) === null ? null : count(sum((d) => d.answers) ?? 0),
    ],
    ["Sessions", count(sum((d) => d.sessions) ?? 0)],
  ];
  return (
    <div className={t.dayBody}>
      <div className={t.facts} data-in>
        {totals.map(([label, v]) => (
          <div key={label}>
            {v === null ? (
              <b className={t.unknown}>Not read</b>
            ) : (
              <span className={t.rolling}>
                <b>{v}</b>
              </span>
            )}
            <span>{label}</span>
          </div>
        ))}
      </div>
      <ul className={t.week}>
        {days.map((d) => (
          <li key={d.key} data-in data-today={d.key === today || undefined}>
            <button
              type="button"
              onClick={() => onDay(d.key)}
              aria-label={`${said(d.key, { weekday: "long", month: "long", day: "numeric" })}: ${d.money === null ? "money not read" : `${dollars(d.money)} in`}, ${d.people} new people, ${d.answers ?? "unknown"} answers, ${d.sessions} sessions`}
            >
              <span className={t.weekDay}>
                <b>{d.key === today ? "Today" : said(d.key, { weekday: "short" })}</b>
                <i>{said(d.key, { day: "numeric" })}</i>
              </span>
              <span className={t.column} aria-hidden="true">
                <i style={{ height: `${Math.max(3, ((d.answers ?? 0) / top) * 100)}%` }} />
              </span>
              <span className={t.weekWords}>
                <b>{d.money === null ? "?" : dollars(d.money)}</b>
                <small>{d.people} new</small>
                <small>
                  {d.answers === null ? "?" : count(d.answers)} <span>answers</span>
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
