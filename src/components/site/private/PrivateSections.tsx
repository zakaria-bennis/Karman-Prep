// The Private tutoring page, in the home page's world. Four screens:
//   1 The student's own schedule with their tutor: the real Schedule page, on a MacBook and an iPhone
//   2 Booking: the student books their own sessions, on the portal's own booking calendar, which books one by
//     itself and can then be used
//   3 The two packages, the same size: Private 10 in black, Private 20 in blue with its badges; under
//     them, what the student does for the guarantee (offer.ts, GUARANTEE.private.requirements; the Terms
//     point here), the quieter link to the optional free call (each card buys its package at
//     checkout, with no call) and the guarantee
//   4 The free-call form: a name, a number, an email and a time
// Words: site-copy.ts sections 31, 32, 33 and 36; numbers: facts.ts.
import { Arrow } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { GUARANTEE } from "@/lib/marketing/offer";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import MacFrame from "@/components/site/MacFrame";
import PhoneFrame, { PhoneStatus } from "@/components/site/PhoneFrame";
import BookingPane from "./BookingPane";
import { callWords } from "./call-words";
import CallForm from "./CallForm";
import { PRIVATE_FACTS as F } from "./facts";
import PlanPicker from "./PlanPicker";

export default function PrivateSections({ today, sat }: { today: string; sat: string }) {
  const top = section(31);
  const book = section(32);
  const packs = section(33);
  const close = section(36);
  return (
    <>
      <section className="pg-hero pv-hero" id="top" aria-labelledby="top-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in">
          <div className="pg-say">
            <h1 id="top-h">{top.headline}</h1>
            <p className="lede">{top.text}</p>
          </div>
          <div className="pv-screens">
            <MacFrame>
              <img src="/site/private/schedule-desk.webp" alt={top.alt} width={1240} height={802} />
            </MacFrame>
            <PhoneFrame>
              <div className="scr-host">
                <PhoneStatus />
                <img
                  src="/site/private/schedule-phone.webp"
                  alt={top["phone alt"]}
                  width={375}
                  height={822}
                />
              </div>
            </PhoneFrame>
          </div>
        </div>
      </section>

      <section className="sect pg-sect pv-book" id="session" aria-labelledby="session-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pv-book-in rv">
          <div className="pg-say">
            <h2 id="session-h">{book.headline}</h2>
            <ul className="pv-points">
              {pairs(book.points).map(([k, v]) => (
                <li key={k}>
                  <b>{k}</b>
                  <span>{v}</span>
                </li>
              ))}
            </ul>
          </div>
          <BookingPane label={book.label} sat={sat} />
        </div>
      </section>

      <section className="sect pg-sect pv-packs" id="packages" aria-labelledby="packages-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in rv">
          <h2 id="packages-h">{packs.headline}</h2>
          <PlanPicker
            small={{
              id: "private-10",
              name: F.small.name,
              price: F.small.price,
              each: F.small.each,
              lead: packs["small lead"],
              bullets: list(packs["small bullets"]),
            }}
            large={{
              id: "private-20",
              name: F.large.name,
              price: F.large.price,
              each: F.large.each,
              lead: packs["large lead"],
              bullets: list(packs["large bullets"]),
              badge: `${packs.save} ${F.saved}`,
            }}
            per={packs.per}
            buy={packs.buy}
            buyHref={`${ROUTES.checkout}?plan={id}`}
          />
          <ul className="pv-points">
            <li>
              <b>{packs["rules title"]}</b>
              {GUARANTEE.private.requirements.map((r) => (
                <span key={r}>{r}</span>
              ))}
            </li>
          </ul>
          <p className="pv-links">
            <a className="more" href="#call">
              {packs["call link"]}
              <Arrow />
            </a>
            <a className="more" href={ROUTES.guarantee}>
              {packs.link}
              <Arrow />
            </a>
          </p>
        </div>
      </section>

      <section className="sect pg-sect pg-end pv-close" aria-labelledby="call-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in rv">
          <h2 id="call-h">{close.headline}</h2>
          <CallForm today={today} w={callWords()} />
        </div>
      </section>
    </>
  );
}
