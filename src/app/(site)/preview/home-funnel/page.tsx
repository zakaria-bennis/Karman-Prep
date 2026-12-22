// A proposal for the home page, at a hidden address for the founder to judge ("propose a remake... so it
// reads more as a proper sales funnel... but still maintaining the creativity and liveliness"). The live
// home page is not touched by it. Linked from nowhere, kept out of the sitemap and out of search. The plain
// account of what changed and why is prototypes/PROPOSAL-home-funnel-2026-12-22.md.
//   It is the live page's own world and pieces, put in the order a family asks its questions:
//   the promise, is it true, what happens when we start (a question answered on the page), how it sticks,
// who teaches, the receipts, what it costs beside what we promise, the hard questions, one last way in.
//   New here: TryOne, PricePromise (components/site/funnel) and the closing. New words: words.ts.
import type { Metadata } from "next";
import AskBar from "@/components/site/home/AskBar";
import ClaimPill from "@/components/site/home/ClaimPill";
import Flock from "@/components/site/home/Flock";
import { HeadWords, nums } from "@/components/site/home/Head";
import HomeIntro from "@/components/site/home/intro/HomeIntro";
import Lanterns from "@/components/site/home/Lanterns";
import Receipts from "@/components/site/home/Receipts";
import TutorArc from "@/components/site/home/TutorArc";
import { artWords } from "@/components/site/home/WayArt";
import Ways from "@/components/site/home/Ways";
import { litFonts } from "@/components/site/home/fonts";
import { deals } from "@/components/site/funnel/deals";
import PricePromise from "@/components/site/funnel/PricePromise";
import { fill } from "@/components/site/funnel/promised";
import TryOne from "@/components/site/funnel/TryOne";
import SitePage from "@/components/site/SitePage";
import { pageMeta } from "@/components/site/meta";
import { Btn, TextLink } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { liveWords } from "@/lib/live-words/load";
import { CONTACT, TRACK_RECORD } from "@/lib/marketing/offer";
import { RECEIPTS, RECEIPTS_ARE_SAMPLES } from "@/lib/marketing/receipts";
import { SCHOOLS } from "@/lib/marketing/schools";
import { pairs, section, SITE } from "@/lib/marketing/site-copy";
import { TUTOR_PHOTOS } from "@/lib/marketing/tutors";
import { openPrograms, satLabel } from "@/lib/reserve/programs";
import { ASK, DEAL, TRY } from "./words";
import "./funnel.css";
import "./try.css";
import "./price.css";

/* Drawn on every visit, like the home page: its live words match, and a cohort whose registration has
   closed drops out of the plans the next day. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...pageMeta(
    "/preview/home-funnel",
    "Karman Prep: SAT prep with a score guarantee",
    "SAT prep taught by PhD students, medical students and university professors, with a score guarantee and tutors who see every answer. Start free: the student portal opens the moment you sign up."
  ),
  robots: { index: false, follow: false },
};

/** The starting score the price section opens on: the one the site's own example family has. */
const OPENS_AT = 1150;

/** The headline in three pieces: the words before the number, the number's phrase, the words after. */
function splitClaim(headline: string): [string, string, string] {
  const m = headline.match(/^(.*?)(\d[\d,]*\s+points)(.*)$/);
  return m ? [m[1].trim(), m[2], m[3].trim()] : [headline, "", ""];
}

export default async function HomeFunnelPage({
  searchParams,
}: {
  searchParams: Promise<{ prices?: string }>;
}) {
  // the founder compares the two: this address without prices, and ?prices=yes with them in the list
  const showPrices = (await searchParams).prices === "yes";
  // words put live from the Page Studio (src/lib/live-words): read before anything is drawn
  await liveWords();
  const claim = section(1);
  const [before, number, after] = splitClaim(claim.headline);
  /* the full stop after the number stays with the pill, so it can never start a line */
  const mark = /^[.,!?]/.test(after) ? after[0] : "";
  const rest = after.slice(mark.length).trim();
  const proof = section(9);
  const how = section(6);
  const who = section(12);
  const tutorKinds = pairs(who.credentials);
  const tutorPhotos = TUTOR_PHOTOS.map((t) => ({
    src: t.src,
    kind: Math.max(
      0,
      tutorKinds.findIndex(([name]) => name === t.kind)
    ),
  }));
  const receipts = section(14);
  const offer = section(10);
  const askWords = section(13);
  const close = section(65);
  const faq = section(71);
  /* the bar opens on the live page's conversation, then the question a guarantee always raises */
  const askSample = pairs(askWords.opener)[0];
  const catchAsked = pairs(faq.promise).filter(([q]) => q === "What does my student have to do?");
  /* the cohort says when it starts only while its registration is open */
  const next = openPrograms(new Date())[0];
  const what = {
    ...DEAL.what,
    cohort: next
      ? `${DEAL.what.cohort}, ${fill(DEAL.starts, { start: satLabel(next.startDate) })}`
      : DEAL.what.cohort,
  };
  const start = <Btn label={claim.button} href={ROUTES.start} />;
  return (
    <SitePage
      kind="home"
      className={`${litFonts} fnl`}
      opening={<HomeIntro />}
      start={ROUTES.start}
    >
      {/* 1. The promise, and the one thing to do: the live opening, unchanged */}
      <section className="claim" id="claim">
        <Flock />
        <div className="mist" aria-hidden="true" />
        <div className="say">
          <h1>
            <HeadWords text={before} />{" "}
            {number ? (
              <span className="keep">
                <ClaimPill>
                  <span className="num">{String(TRACK_RECORD.averageGain)}</span> points
                </ClaimPill>
                {mark}
              </span>
            ) : null}{" "}
            <HeadWords text={rest} from={before.split(" ").length + 3} />
          </h1>
          <p className="lede">{claim.text}</p>
          <div className="go-row">{start}</div>
          <p className="fine when-out">{claim["button note"]}</p>
        </div>
      </section>

      {/* 2. Is it true? */}
      <section className="sect proof" id="proof" aria-labelledby="proof-h">
        <div className="mist" aria-hidden="true" />
        <div className="inner rv">
          <h2 id="proof-h">{nums(proof.headline)}</h2>
          <p className="lede">{proof.text}</p>
        </div>
        <ul className="sr">
          {SCHOOLS.map((x) => (
            <li key={x.name}>{x.name}</li>
          ))}
        </ul>
        <Lanterns schools={SCHOOLS} />
      </section>

      {/* 3. What happens when we start? New: the product, on the visitor's own answer */}
      <section className="sect try" id="try" aria-labelledby="try-h">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <h2 className="fn-come" id="try-h">
            {TRY.headline}
          </h2>
          <TryOne words={TRY} action={start} />
        </div>
      </section>

      {/* 4. Will it stick? */}
      <section className="sect how" id="how" aria-labelledby="how-h">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <h2 className="rv" id="how-h">
            {nums(how.headline)}
          </h2>
          <Ways items={pairs(how.ways)} words={artWords(how["art words"])} />
          <TextLink label={how["research link"]} href={ROUTES.research} />
        </div>
      </section>

      {/* 5. Who teaches? */}
      <section className="sect who" id="who" aria-labelledby="who-h">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <h2 className="rv" id="who-h">
            {who.headline}
          </h2>
          <TutorArc photos={tutorPhotos} kinds={tutorKinds} />
        </div>
      </section>

      {/* 6. Did it work for a student like mine? */}
      <section className="sect receipts" id="receipts" aria-labelledby="receipts-h">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <Receipts
            headline={receipts.headline}
            note={RECEIPTS_ARE_SAMPLES ? receipts["sample note"] : undefined}
            headingId="receipts-h"
            rows={RECEIPTS}
          />
        </div>
      </section>

      {/* 7. What does it cost, and what if it doesn't work? The live guarantee, with the prices beside it */}
      <section className="sect offer" id="offer" aria-labelledby="offer-h">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <div className="rv">
            <h2 id="offer-h">{nums(offer.headline)}</h2>
          </div>
          <PricePromise
            deals={deals()}
            line={offer.text}
            ask={section(24).ask}
            signed={SITE.logo}
            stamp={{ unit: offer["stamp unit"], ring: offer["stamp ring"] }}
            words={{ ...DEAL, what }}
            first="private-20"
            from={OPENS_AT}
            action={
              <div className="fn-act">
                {start}
                <p className="fine when-out">{claim["button note"]}</p>
              </div>
            }
            link={<TextLink label={offer.link} href={ROUTES.guarantee} />}
            prices={
              showPrices
                ? { show: true }
                : { show: false, label: DEAL.toPrices, href: ROUTES.pricing }
            }
          />
        </div>
      </section>

      {/* 8. The hard questions */}
      <section className="sect ask" id="ask" aria-labelledby="ask-h">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <h2 className="rv" id="ask-h">
            {askWords.headline}
          </h2>
        </div>
        <AskBar
          email={CONTACT.general}
          sample={askSample}
          more={catchAsked}
          words={{
            label: askWords.label,
            box: askWords.box,
            send: askWords.send,
            typing: askWords.typing,
            busy: askWords.busy,
            broke: askWords.broke,
            note: askWords.note,
          }}
        />
        <div className="inner fn-all">
          <TextLink label={ASK.all} href={ROUTES.faq} />
        </div>
      </section>

      {/* 9. One last way in */}
      <section className="sect fn-end" id="start" aria-labelledby="start-h">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <h2 className="fn-come" id="start-h">
            {close.headline}
          </h2>
          <p className="lede fn-come">{close.text}</p>
          <div className="go-row fn-come">{start}</div>
        </div>
      </section>
    </SitePage>
  );
}
