// The Schools page (founder, 2026-11-11: every page in the home page's world), for school leaders. Three
// screens on a desktop, in the SAT Program page's language: 1, the offer and a sum of what it costs for your
// number of students (SeatSum); 2, what each student gets, then every student at a glance
// (portals/Roster.tsx, made-up students, labelled as such); 3, how it starts beside the book-a-call card
// (SchoolCallForm, founder 2026-11-12: it replaced the school-license email). Every main button leads to
// that card. Words: site-copy.ts sections 101 to 105, 140 and 141.
import { Arrow, Btn } from "@/components/site/parts";
import Roster from "@/components/site/portals/Roster";
import { WALL } from "@/components/site/portals/sample";
import { PARTNER_TOTAL } from "@/data/partners/partner-districts";
import { SCHOOL_PLAN as SCHOOL } from "@/lib/marketing/offer";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import { Moves, TickCard } from "./bits";
import PartnerMap from "./PartnerMap";
import SchoolCallForm from "./SchoolCallForm";
import SeatSum from "./SeatSum";

/** Where every main button goes: the book-a-call card at the foot of the page. */
const CALL = "#call";

/** Beside the form, the reasons to trust it: real partners, the free year, and a quick reply. */
const PROOF = [
  `${PARTNER_TOTAL} districts already use Karman`,
  ...(SCHOOL.firstYearFree ? ["The first year is free"] : []),
  "We reply within one school day",
];

export default function SchoolsSections() {
  const open = section(101);
  const gets = section(102);
  const how = section(103);
  const close = section(104);
  const sum = section(140);
  const view = section(141);
  return (
    <>
      {/* 1. The offer, and what it costs for your number of students */}
      <section className="pg-hero au-hero" id="top">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pg-two">
          <div className="pg-say">
            <h1>{open.headline}</h1>
            <p className="lede">{open.text}</p>
            <div className="pg-close">
              <div className="go-row">
                <Btn label={open.button} href={CALL} />
                <a className="more" href="#view">
                  {open["second button"]}
                  <Arrow />
                </a>
              </div>
              <p className="fine">{open["button note"]}</p>
            </div>
          </div>
          <SeatSum
            perStudent={SCHOOL.pricePerStudentPerYear}
            min={25}
            max={2000}
            step={25}
            start={250}
            w={{
              ask: sum.ask,
              unit: sum.unit,
              first: sum.first,
              after: sum.after,
              afterNote: sum["after note"],
              family: sum.family,
            }}
          />
        </div>
      </section>

      <PartnerMap w={section(105)} />

      {/* 2. What each student gets, beside the school view */}
      <section className="sect pg-sect" id="view" aria-labelledby="view-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in rv">
          <Roster
            kind="school"
            count={WALL}
            seed={3}
            groups={list(view.groups)}
            showAll={view["show all"]}
            heading={view.headline}
            sample={view.sample}
          >
            <div className="pg-say">
              <h2 id="view-h">{gets.headline}</h2>
              <TickCard rows={pairs(gets.rows)} />
              <p className="pg-small">{gets.note}</p>
            </div>
          </Roster>
        </div>
      </section>

      {/* 3. How it starts, beside the book-a-call card */}
      <section className="sect pg-sect pg-end" id="start" aria-labelledby="start-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pg-two rv">
          <div className="pg-say">
            <h2 id="start-h">{how.headline}</h2>
            <Moves rows={pairs(how.rows)} />
          </div>
          <SchoolCallForm heading={close.headline} text={close.text} proof={PROOF} />
        </div>
      </section>
    </>
  );
}
