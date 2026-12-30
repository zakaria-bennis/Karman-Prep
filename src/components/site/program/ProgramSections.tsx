// The SAT Program page (founder, 2026-11-11; rebuilt 2026-12-27): what the nine weeks are, before any price. 1: the
// class, and its homework, its chat and the parent's page in the portal itself (OpeningScreens.tsx).
// 2: the parent portal over the nine weeks, and what a parent follows and does there (PortalWeeks.tsx). 3: the guarantee, by starting score, and what each side does for it. 4: what the seat is
// worth, beside the one place to reserve it. Words: site-copy.ts, sections 21 to 24, 27 and 29. Only the small
// interactive pieces run in the browser, and they get their facts and words as props.
import type { CSSProperties } from "react";
import AskFirst, { type First } from "@/components/site/AskFirst";
import { Arrow, Btn } from "@/components/site/parts";
import TimeLeft from "./TimeLeft";
import OpeningScreens from "./OpeningScreens";
import PortalWeeks from "./PortalWeeks";
import StartSwitch from "./StartSwitch";
import Gift from "./Gift";
import { ClassArt, HomeworkArt, ReportArt, SatArt, TestArt } from "./deal-art";
import { ROUTES } from "@/components/site/routes";
import { CLIMB } from "@/lib/marketing/climb";
import {
  GUARANTEE as G,
  guaranteedGain,
  MARCH_PROGRAM as MP,
  PRO_PLAN as PRO,
} from "@/lib/marketing/offer";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import { endOfCentralDay } from "@/lib/dates/test-day";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { satLabel, type OpenProgram } from "@/lib/reserve/programs";

/** "the week of January 4" (no year); a later cohort is "March 1"; its month is "March". */
const noYear = (s: string) => s.replace(/, \d{4}$/, "");
const and = new Intl.ListFormat("en-US", { type: "conjunction" });

/** The cohort lines for the cohorts open now: the first is the one the page sells, the rest are "later".
 *  None open: nothing (the page shows Reserve's closed words instead). */
export function programWords(cohorts: readonly OpenProgram[]) {
  const [next, ...later] = cohorts;
  if (!next) return null;
  const open = section(21);
  const close = section(27);
  const month = satLabel(next.startDate).split(" ")[0];
  const days = later.map((p) => satLabel(p.startDate));
  return {
    until: endOfCentralDay(next.closeDay).toISOString(),
    starts: open.starts.replace("{start}", noYear(next.starts)),
    later:
      days.length === 0
        ? null
        : days.length === 1
          ? close["later one"].replace("{month}", month).replace("{start}", days[0])
          : close.later.replace("{month}", month).replace("{starts}", and.format(days)),
  };
}

/** The opening's first screen (OpeningScreens.tsx): bare on a phone, in the laptop on the rest. */
const FIRST: readonly First[] = [
  { src: "/site/program/open-homework-phone", on: "(max-width: 620px)" },
  { src: "/site/tutors/macbook", on: "(min-width: 621px)" },
  { src: "/site/program/open-homework-desk", on: "(min-width: 621px)" },
];

const CLOSED = { label: RESERVE.closed.button, href: RESERVE.closed.href };

/** The last day of a cohort: the Sunday of its final week. */
export const lastDay = (startDate: string) =>
  new Date(Date.parse(`${startDate}T12:00:00Z`) + (MP.weeks * 7 - 1) * 864e5)
    .toISOString()
    .slice(0, 10);

export default function ProgramSections({ cohorts }: { cohorts: readonly OpenProgram[] }) {
  const words = programWords(cohorts);
  const open = section(21);
  // the page's one main button, at the opening and at the end, on the sale for everyone (founder, 2026-12-28); with no
  // cohort open it is Reserve's own way on
  const seat = words ? { label: open.button, href: ROUTES.reserve } : CLOSED;
  const top = section(22);
  const portal = section(23);
  const deal = section(24);
  const close = section(27);
  const value = section(29);
  // the dates on the page's pictures are the next cohort's own
  const target = CLIMB.start + (guaranteedGain(CLIMB.start, "cohort") ?? 0);
  const cohort = cohorts[0] ?? { startDate: MP.startDate, satDate: MP.satDate };
  const [satMonth, satDay] = satLabel(cohort.satDate).split(" ");
  const art = [
    <ClassArt key="class" />,
    <TestArt key="test" />,
    <HomeworkArt key="homework" />,
    <SatArt key="sat" month={satMonth} day={satDay} />,
    <ReportArt key="report" />,
  ];
  return (
    <>
      <AskFirst pictures={FIRST} />
      {/* 1. The class, and the three pieces of it in the portal itself */}
      <section className="pg-hero pgm-open" id="top" aria-labelledby="top-h">
        <div className="mist" aria-hidden="true" />
        <OpeningScreens titles={pairs(top.pieces)} alts={list(top.screens)} label={top.label}>
          <h1 id="top-h">{top.headline}</h1>
          <p className="lede">{top.text}</p>
          <Btn {...seat} />
        </OpeningScreens>
      </section>

      {/* 2. What the parent sees, week after week */}
      <section className="sect pg-sect" id="portal" aria-labelledby="portal-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pgm-portal-in rv">
          <PortalWeeks
            title={portal.headline}
            sees={list(portal.sees)}
            words={{
              alt: portal.alt,
              today: portal["today alt"],
              week: portal.week,
              toGo: portal["to go"],
              past: portal.past,
            }}
            target={target}
            weeks={[
              { week: 2, score: CLIMB.scores[1], shot: "week-2" },
              { week: 6, score: CLIMB.scores[5], shot: "week-6" },
              { week: 9, score: CLIMB.end, shot: "week-9" },
            ]}
          />
        </div>
      </section>

      {/* 3. The guarantee: the points by starting score, and the two sides of it */}
      <section className="sect pg-sect" id="guarantee" aria-labelledby="guarantee-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pgm-deal-in rv">
          <div className="pg-say">
            <h2 id="guarantee-h">{deal.headline}</h2>
            <StartSwitch
              ask={deal.ask}
              bands={list(deal.bands)}
              gains={G.bands.map((b) => b.cohort)}
              points={deal.points}
              highTitle={deal["high title"]}
              high={deal.high}
            />
            <a className="more" href={ROUTES.guarantee}>
              {deal.link}
              <Arrow />
            </a>
            <a className="more" href={ROUTES.collegeScores}>
              {deal["colleges link"]}
              <Arrow />
            </a>
          </div>
          <div className="pgm-deal">
            <div className="pgm-deal-top" aria-hidden="true">
              <h3>{deal["ours title"]}</h3>
              <h3>{deal["terms title"]}</h3>
            </div>
            <ul>
              {deal.sides.split("|").map((row, i) => {
                const [ours, how, theirs] = row.split("=").map((x) => x.trim());
                return (
                  <li key={ours} style={{ "--i": i } as CSSProperties}>
                    <p>
                      <small>{deal["ours title"]}</small>
                      <b>{ours}</b>
                      <span>{how}</span>
                    </p>
                    {art[i]}
                    <p>
                      <small>{deal["terms title"]}</small>
                      {theirs}
                    </p>
                  </li>
                );
              })}
            </ul>
            <p className="pgm-grace">{deal.grace}</p>
          </div>
        </div>
      </section>

      {/* 4. What the seat is worth, beside the place to reserve it */}
      <section className="sect pg-sect pg-end" id="reserve" aria-labelledby="reserve-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pg-two rv">
          <div className="pg-say">
            <h2 id="reserve-h">{value.headline}</h2>
            <div className="pg-bill" data-plan="cohort">
              <ol>
                {value.rows.split("|").map((row, i) => {
                  const [title, detail, worth] = row.split("=").map((x) => x.trim());
                  return (
                    <li key={title} style={{ "--i": i } as React.CSSProperties}>
                      <p>
                        <b>{title}</b>
                        <span>{detail}</span>
                      </p>
                      <em className={/\d/.test(worth) ? "num" : undefined}>{worth}</em>
                    </li>
                  );
                })}
              </ol>
              <p className="pg-sum">
                <span className="pg-was">
                  <s className="num">{value.total}</s>
                  <svg viewBox="0 0 120 30" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M3 17L117 13" />
                  </svg>
                </span>
                <span>
                  {value["price label"]} <b className="num">{value.price}</b>
                </span>
              </p>
            </div>
          </div>
          <div className="pgm-seat">
            {words ? (
              <>
                <h2>{open.headline}</h2>
                <TimeLeft
                  until={words.until}
                  label={open["clock label"]}
                  units={list(open.clock)}
                />
                <p className="pgm-starts">{words.starts}</p>
                <Btn {...seat} />
                <Gift pro={PRO.name} plan={close.plan}>
                  {close.bonus}
                </Gift>
                {words.later && <p className="pgm-later">{words.later}</p>}
              </>
            ) : (
              // every cohort's registration has closed: Reserve's own words, and only the call
              <>
                <h2>{RESERVE.closed.headline}</h2>
                <p className="pgm-starts">{RESERVE.closed.line}</p>
                <Btn {...seat} />
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
