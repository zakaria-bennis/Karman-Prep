// The Private tutoring page, in the home page's world. Three screens:
//   1 The opening: the headline, one line and what booking is like, beside the portal's own booking calendar, which
//     books one session by itself and can then be used. A phone has the calendar right under the headline.
//   2 The two packages, the same size: Private 10 in black, Private 20 in blue with its badges; beside
//     them (above them on a narrower screen), the optional free call (each card buys its package at
//     checkout, with no call) and the guarantee, whose page lists what the student does for it
//   3 The free-call form: a name, a number, an email and a time
// Words: site-copy.ts sections 31, 32, 33 and 36; numbers: facts.ts.
import { Arrow } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { list, pairs, section } from "@/lib/marketing/site-copy";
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
        <div className="pg-in pv-open">
          <div className="pg-say">
            <h1 id="top-h">{top.headline}</h1>
            <p className="lede">{top.text}</p>
          </div>
          <h2 id="session">{book.headline}</h2>
          <BookingPane label={book.label} sat={sat} request={book.request} />
          <ul className="pv-points">
            {pairs(book.points).map(([k, v]) => (
              <li key={k}>
                <b>{k}</b>
                <span>{v}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sect pg-sect pv-packs" id="packages" aria-labelledby="packages-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in rv">
          <h2 id="packages-h">{packs.headline}</h2>
          <div className="pv-choose">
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
            <aside className="pv-side">
              <div>
                <h3>{packs["call title"]}</h3>
                <p>{packs["call text"]}</p>
                <a className="more" href="#call">
                  {packs["call link"]}
                  <Arrow />
                </a>
              </div>
              <div>
                <h3>{packs["guarantee title"]}</h3>
                <a className="more" href={ROUTES.guarantee}>
                  {packs.link}
                  <Arrow />
                </a>
              </div>
            </aside>
          </div>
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
