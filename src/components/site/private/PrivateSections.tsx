// The Private tutoring page, in the home page's world. Five screens (founder, 2026-12-29: trust, flexibility and a
// tutor who works from what the student needs, "I just don't want it all to be scheduling"):
//   1 The opening: a tutor who gets to know the student, our tutors' faces, and what a tutor's page says about one
//     student before a session, on the tutor portal's own page
//   2 Trust: what a parent hears after each session, beside the tutor's notes in the parent portal
//   3 Flexibility: the portal's own booking calendar, which books one session by itself and can then be used
//   4 The two packages, the same size: Private 10 in black, Private 20 in blue with its badges; beside
//     them (above them on a narrower screen), the optional free call (each card buys its package at
//     checkout, with no call) and the guarantee, whose page lists what the student does for it
//   5 The free-call form: a name, a number, an email and a time
// Words: site-copy.ts sections 31, 35, 32, 33 and 36; numbers: facts.ts.
import { Arrow, Btn } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import { TUTOR_PHOTOS } from "@/lib/marketing/tutors";
import BookingPane from "./BookingPane";
import { callWords } from "./call-words";
import CallForm from "./CallForm";
import { PRIVATE_FACTS as F } from "./facts";
import PlanPicker from "./PlanPicker";

export default function PrivateSections({ today, sat }: { today: string; sat: string }) {
  const top = section(31);
  const trust = section(35);
  const book = section(32);
  const packs = section(33);
  const close = section(36);
  return (
    <>
      <section className="pg-hero pv-hero" id="top" aria-labelledby="top-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pv-two">
          <div className="pg-say">
            <h1 id="top-h">{top.headline}</h1>
            <p className="lede">{top.text}</p>
            {/* into the packages, for everyone (founder, 2026-12-28) */}
            <Btn label={top.button} href={ROUTES.privateStart} />
            <ul className="pv-team">
              {TUTOR_PHOTOS.map((t) => (
                <li key={t.name}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.src} alt="" width={76} height={76} />
                  <span>{t.name}</span>
                </li>
              ))}
            </ul>
            <p className="pv-who">{top.team}</p>
          </div>
          <Screen name="knows" alt={top.alt} desk={[639, 666]} phone={[366, 790]} />
        </div>
      </section>

      <section className="sect pg-sect pv-trust" id="updates" aria-labelledby="updates-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pv-two rv">
          <Screen name="notes" alt={trust.alt} desk={[516, 317]} phone={[366, 389]} />
          <div className="pg-say">
            <h2 id="updates-h">{trust.headline}</h2>
            <Points rows={trust.points} />
          </div>
        </div>
      </section>

      <section className="sect pg-sect pv-book" id="session" aria-labelledby="session-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pv-open rv">
          <h2 id="session-h">{book.headline}</h2>
          <BookingPane label={book.label} sat={sat} request={book.request} />
          <Points rows={book.points} />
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

function Points({ rows }: { rows: string }) {
  return (
    <ul className="pv-points">
      {pairs(rows).map(([k, v]) => (
        <li key={k}>
          <b>{k}</b>
          <span>{v}</span>
        </li>
      ))}
    </ul>
  );
}

/** A piece of the real portals (scripts/dev/private-page-shots.mjs), in the page's own day or night. */
function Screen({
  name,
  alt,
  desk,
  phone,
}: {
  name: string;
  alt: string;
  /** Each picture's width and height, so nothing moves while it loads. */
  desk: [number, number];
  phone: [number, number];
}) {
  const src = (size: string, mode: string) => `/site/private/${name}-${size}-${mode}.webp`;
  return (
    <div className="pv-screen">
      {["day", "night"].map((mode) => (
        <picture key={mode} data-when={mode}>
          <source
            media="(max-width: 620px)"
            srcSet={src("phone", mode)}
            width={phone[0]}
            height={phone[1]}
          />
          <img
            src={src("desk", mode)}
            alt={alt}
            width={desk[0]}
            height={desk[1]}
            loading="lazy"
            decoding="async"
          />
        </picture>
      ))}
    </div>
  );
}
