// The For tutors page (founder, 2026-11-11: every page in the home page's world). It sells the Tutor
// affiliate plan to independent tutors. Three screens on a desktop, in the SAT Program page's language:
// 1, the offer beside one session to click through (TutorSession); 2, the five things a tutor asks for
// (founder, 2026-12-22), beside every student at a glance (portals/Roster.tsx, made-up students, labelled
// as such); 3, what the students get beside the close. Every price comes from offer.ts; words from site-copy.ts sections 111 to 114 and
// 142 to 144.
import { Arrow, Btn } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { CONTACT } from "@/lib/marketing/offer";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import { Moves, TickCard } from "./bits";
import Roster from "@/components/site/portals/Roster";
import { WALL } from "@/components/site/portals/sample";
import TutorSession from "./TutorSession";

export default function TutorsSections({ start }: { start: string }) {
  const open = section(111);
  const theirs = section(112);
  const yours = section(113);
  const close = section(114);
  const one = section(142);
  const dash = section(143);
  const teach = section(144);
  return (
    <>
      {/* 1. The offer, beside one session before, during and after */}
      <section className="pg-hero au-hero" id="top">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pg-two">
          <div className="pg-say">
            <h1>{open.headline}</h1>
            <p className="lede">{open.text}</p>
            <div className="pg-close">
              <div className="go-row">
                <Btn label={open.button} href={start} />
                <a className="more" href="#dash">
                  {open["second button"]}
                  <Arrow />
                </a>
              </div>
              <p className="fine">{open["button note"]}</p>
            </div>
          </div>
          <TutorSession
            w={{
              label: one.label,
              tabs: list(one.tabs),
              teach: one.teach,
              teachNote: one["teach note"],
              missed: one.missed,
              show: one.show,
              next: one.next,
              picked: one.picked,
              noteTitle: one["note title"],
              noteFoot: one["note foot"],
              sample: one.sample,
            }}
          />
        </div>
      </section>

      {/* 2. What the tutor gets, beside the dashboard */}
      <section className="sect pg-sect" id="dash" aria-labelledby="dash-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in rv">
          <Roster
            kind="tutor"
            count={WALL}
            seed={7}
            groups={list(dash.groups)}
            showAll={dash["show all"]}
            heading={dash.headline}
            sample={dash.sample}
          >
            <div className="pg-say">
              <h2 id="dash-h">{yours.headline}</h2>
              <Moves rows={pairs(yours.rows)} />
              <a className="more" href={ROUTES.research}>
                {yours["research link"]}
                <Arrow />
              </a>
            </div>
          </Roster>
        </div>
      </section>

      {/* 3. What the students get, beside the place to start */}
      <section className="sect pg-sect pg-end" id="start" aria-labelledby="start-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pg-two rv">
          <div className="pg-say">
            <h2 id="start-h">{theirs.headline}</h2>
            <TickCard rows={pairs(theirs.rows)} />
            <p className="pg-small">{theirs.note}</p>
          </div>
          <div className="pg-say">
            <div className="pg-start au-start">
              <h3 className="pg-h3">{close.headline}</h3>
              <p className="lede">{close.text}</p>
              <div className="go-row">
                <Btn label={close.button} href={start} />
              </div>
            </div>
            <p className="au-teach">
              {teach.text}{" "}
              <a
                className="more"
                href={`mailto:${CONTACT.general}?subject=${encodeURIComponent("Tutor application")}`}
              >
                {teach.link}
                <Arrow />
              </a>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
