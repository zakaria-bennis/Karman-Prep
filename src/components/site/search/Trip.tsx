"use client";
// Where the seats are, for a country whose students travel to take the SAT (China: College Board lists no center
// on the mainland). One test day at a time: when registration ends on the visitor's own clock, what else is on,
// and every center in Hong Kong and in Macau with two marks beside its name, whether it showed a seat on the day
// we read the list and whether it adds the $24 center fee. Every day's lists are in the page as it arrives, so a
// search engine reads them all. Lists: lib/marketing/search/countries/china-trip.ts; words: the page's `trip`.
import { useState } from "react";
import { Arrow } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import {
  countOf,
  TRIP_PLACES,
  type Trip as TripLists,
  type Venue,
} from "@/lib/marketing/search/countries/china-trip";
import type { CountryPage } from "@/lib/marketing/search/countries/types";
import { CENTER_SEARCH_URL } from "@/lib/marketing/search/sat-tests";

type Words = NonNullable<CountryPage["trip"]>;
export type TripDay = {
  day: string;
  /** "March 6", in the page's language. */
  name: string;
  /** When registration ends, or that it has. */
  closes: string;
  /** What else is on around that day. */
  clash: string;
  /** The day each place's list was read, in the page's language. */
  read: Record<string, string>;
};

const fill = (words: string, values: Record<string, string | number | boolean>) =>
  words.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]));

function seatOf(v: Venue, T: Words): { kind: "all" | "some" | "none"; says: string } {
  if (!v.full) return { kind: "all", says: T.seats };
  if (v.full === v.rooms) return { kind: "none", says: T.noSeat };
  return { kind: "some", says: fill(T.someSeats, v) };
}

export default function Trip({
  lists,
  words: T,
  days,
  labels,
  best,
}: {
  lists: TripLists;
  words: Words;
  days: readonly TripDay[];
  /** The shared words around it: the deadline's and the clash's headings, and the two ways on. */
  labels: { by: string; clash: string; find: string; test: string; comma: string };
  /** Which date to build a year around, while it is still to come. */
  best: string | null;
}) {
  const [open, setOpen] = useState(days[0]?.day);
  if (!days.length) return null;
  return (
    <div className="sp-glass spt">
      <h2 id="spt-where">{T.headline}</h2>
      <p className="spt-text">{T.text}</p>
      <div className="spt-days" role="group" aria-label={T.pick}>
        {days.map((d) => (
          <button
            key={d.day}
            type="button"
            aria-pressed={d.day === open}
            onClick={() => setOpen(d.day)}
          >
            {d.name}
          </button>
        ))}
      </div>
      {days.map((d) => (
        <div key={d.day} className="spt-day" hidden={d.day !== open} data-day={d.day}>
          <dl className="spt-when">
            <div>
              <dt>{labels.by}</dt>
              <dd>{d.closes}</dd>
            </div>
            <div>
              <dt>{labels.clash}</dt>
              <dd>{d.clash}</dd>
            </div>
          </dl>
          <div className="spt-places">
            {TRIP_PLACES.map((place) => {
              const list = lists[d.day][place];
              const n = countOf(list);
              const fee = n.fee === n.venues ? T.feeAll : n.fee ? T.feeSome : T.feeNone;
              return (
                <section key={place} aria-label={`${T.places[place]}${labels.comma}${d.name}`}>
                  <h3>{T.places[place]}</h3>
                  <p className="spt-count">
                    <span>
                      <b>{n.venues}</b> {T.venues}
                    </span>
                    <span>
                      <b>{n.rooms}</b> {T.rooms}
                    </span>
                    <span>
                      <b>{n.full}</b> {T.full}
                    </span>
                  </p>
                  <ul>
                    {list.venues.map((v) => {
                      const seat = seatOf(v, T);
                      return (
                        <li key={v.name}>
                          <span className="spt-name">
                            {/* the name is College Board's own, whatever the page's language */}
                            <b lang="en">{v.name}</b>
                            {v.rooms > 1 ? <small>{fill(T.roomsAt, v)}</small> : null}
                          </span>
                          <span className="spt-seat" data-seat={seat.kind}>
                            {seat.says}
                          </span>
                          <span className="spt-fee" data-fee={v.fee || undefined}>
                            {v.fee ? T.fee : T.noFee}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="spt-says">{fee}</p>
                  <p className="spt-read">{fill(T.read, { day: d.read[place] })}</p>
                </section>
              );
            })}
          </div>
        </div>
      ))}
      {best ? <p className="spt-best">{best}</p> : null}
      <p className="spt-after">
        {T.after}{" "}
        <a href={CENTER_SEARCH_URL} rel="noopener">
          {labels.find}
        </a>
      </p>
      <div className="spt-act">
        <p>{T.act}</p>
        <a className="btn" href={ROUTES.freeTest} data-track="free-test-link">
          <span className="lb">{labels.test}</span>
          <span className="go">
            <Arrow />
          </span>
        </a>
      </div>
    </div>
  );
}
