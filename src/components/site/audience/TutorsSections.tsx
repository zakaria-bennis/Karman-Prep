// The For tutors page (founder, 2026-11-11: every page in the home page's world). It sells the Tutor
// affiliate plan to independent tutors. Three screens on a desktop, in the SAT Program page's language:
// 1, the offer beside the portal on a MacBook, with the update to the parents, already written, on a phone at its foot; 2, the five things a tutor asks for (founder,
// 2026-12-22), each with its own real screen of the portal (PortalTour); 3, what the students get beside
// the close. The screens are the portal itself over made-up students (scripts/dev/tutor-page-shots.mjs).
// Every price comes from offer.ts; words from site-copy.ts sections 111 to 114, 142 and 144.
import { Arrow, Btn } from "@/components/site/parts";
import MacFrame from "@/components/site/MacFrame";
import PhoneFrame, { PhoneStatus } from "@/components/site/PhoneFrame";
import { ROUTES } from "@/components/site/routes";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import { Check, Note } from "./Note";
import PortalTour from "./PortalTour";

export default function TutorsSections({ start }: { start: string }) {
  const open = section(111);
  const theirs = section(112);
  const yours = section(113);
  const close = section(114);
  const screens = section(142);
  const [onMac, onPhone] = list(screens.opening);
  const teach = section(144);
  return (
    <>
      {/* 1. The offer, beside the portal */}
      <section className="pg-hero au-hero" id="top">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pg-two">
          <div className="pg-say">
            <h1>{open.headline}</h1>
            <p className="lede">{open.text}</p>
            <div className="pg-close">
              <div className="go-row">
                <Btn label={open.button} href={start} />
                <a className="more" href="#portal">
                  {open["second button"]}
                  <Arrow />
                </a>
              </div>
              <p className="fine">{open["button note"]}</p>
            </div>
          </div>
          <div className="au-set">
            <MacFrame>
              <img
                src="/site/tutors/prepare-desk.webp"
                alt={onMac}
                width={1240}
                height={802}
                decoding="async"
              />
            </MacFrame>
            <div className="au-noted">
              <PhoneFrame>
                <div className="scr-host">
                  <PhoneStatus />
                  <img
                    src="/site/tutors/parents-phone.webp"
                    alt={onPhone}
                    width={320}
                    height={701}
                    decoding="async"
                  />
                </div>
              </PhoneFrame>
              <Note at="letter">{screens.written}</Note>
              <Note at="send">{screens.send}</Note>
            </div>
          </div>
        </div>
      </section>

      {/* 2. What the tutor gets, each on its own screen */}
      <section className="sect pg-sect" id="portal" aria-labelledby="portal-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in au-tour rv">
          <h2 id="portal-h">{yours.headline}</h2>
          <PortalTour
            rows={pairs(yours.rows)}
            alts={list(screens.screens)}
            notes={{
              written: screens.written,
              homework: screens.homework,
              send: screens.send,
              tools: screens.tools,
            }}
            label={yours.headline}
          />
          <p className="au-under">
            <span className="pg-small">{screens.sample}</span>
            <a className="more" href={ROUTES.research}>
              {yours["research link"]}
              <Arrow />
            </a>
          </p>
        </div>
      </section>

      {/* 3. What the students get, beside the place to start */}
      <section className="sect pg-sect pg-end" id="start" aria-labelledby="start-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pg-two rv">
          <div className="pg-say">
            <h2 id="start-h">{theirs.headline}</h2>
            <ul className="pg-terms au-points">
              {list(theirs.points).map((point) => (
                <li key={point}>
                  <Check />
                  {point}
                </li>
              ))}
            </ul>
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
              <a className="more" href={ROUTES.teach}>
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
