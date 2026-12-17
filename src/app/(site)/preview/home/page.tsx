// The next home page, at a hidden address for the founder to judge before it replaces "/" (2026-12-04:
// "let me visualize it before I make the permanent change"). Linked from nowhere, kept out of the sitemap
// and out of search. The idea, in prototypes/home-directions/FINAL.md: look through the 280, then fly one
// day. The claim is printed on Karman's paper with the number cut out of it; scrolling dives through the
// zero into the landscape, which runs one day down the page (DayClock); every section flies in from far
// away and leaves past the visitor (preview.css); at sunset the guarantee arrives on the same paper.
// Every word, link and component is the live home page's; only the opening, the order, the light and the
// motion are new.
import type { Metadata } from "next";
import Doubts from "@/components/site/home/Doubts";
import { nextCohortAnswers, nextCohortQuestion, withNextCohort } from "@/lib/marketing/next-cohort";
import { Signature } from "@/components/site/home/Guarantee";
import { nums } from "@/components/site/home/Head";
import Lanterns from "@/components/site/home/Lanterns";
import Receipts from "@/components/site/home/Receipts";
import Ways from "@/components/site/home/Ways";
import { artWords } from "@/components/site/home/WayArt";
import TutorArc from "@/components/site/home/TutorArc";
import { litFonts } from "@/components/site/home/fonts";
import DayClock from "@/components/site/preview/DayClock";
import FlyFallback from "@/components/site/preview/FlyFallback";
import PaperOpening from "@/components/site/preview/PaperOpening";
import PaperSheet from "@/components/site/preview/PaperSheet";
import SitePage from "@/components/site/SitePage";
import { pageMeta } from "@/components/site/meta";
import { Arrow, Btn, TextLink } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { TRACK_RECORD } from "@/lib/marketing/offer";
import { RECEIPTS, RECEIPTS_ARE_SAMPLES } from "@/lib/marketing/receipts";
import { SCHOOLS } from "@/lib/marketing/schools";
import { TUTOR_PHOTOS } from "@/lib/marketing/tutors";
import { pairs, section, SITE } from "@/lib/marketing/site-copy";
import { liveWords } from "@/lib/live-words/load";
import "./preview.css";

const PATH = "/preview/home";

/* Drawn on every visit: the next cohort's answer below changes when a cohort's registration closes. Built
   once, it would keep a closed cohort until the next deploy. A `revalidate` that ends before each close
   (lib/marketing/next-cohort.ts nextCohortAnswers lists the instants) needs a writable page cache, which
   the Worker does not have yet (open-next.config.ts). */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...pageMeta(
    PATH,
    "Karman Prep: SAT prep with a score guarantee",
    "SAT prep taught by PhD students, medical students and university professors, with a score guarantee and tutors who see every answer. Start free: the student portal opens the moment you sign up."
  ),
  robots: { index: false, follow: false },
};

/** A sentence in three pieces around its first number: the words before, the number, the words after. */
function around(text: string, number: RegExp): [string, string, string] {
  const m = text.match(number);
  if (!m || m.index === undefined) return [text, "", ""];
  return [text.slice(0, m.index).trim(), m[0], text.slice(m.index + m[0].length).trim()];
}

/** Words cut out of the paper (paper.ts), with the probe that marks their baseline. */
function Cut({ children }: { children: string }) {
  return (
    <span className="pv-cut" data-cut="">
      <i className="pv-bl" aria-hidden="true" />
      {children}
    </span>
  );
}

export default async function PreviewHomePage() {
  // words put live from the Page Studio (src/lib/live-words): read before anything is drawn
  await liveWords();
  const claim = section(1);
  const gain = String(TRACK_RECORD.averageGain);
  /* "Our average student gains" | "280" | "points. Yours doesn't have to be average." */
  const [before, , after] = around(claim.headline, new RegExp(`\\b${gain}\\b`));
  const unit = after.match(/^\S+/)?.[0] ?? "";
  const rest = after.slice(unit.length).trim();
  const proof = section(9);
  const offer = section(10);
  /* "Up to" | "+200" | "points, or your money back." */
  const [upTo, promise, promiseRest] = around(offer.headline, /\+\d+/);
  const promiseUnit = promiseRest.match(/^\S+/)?.[0] ?? "";
  const promiseTail = promiseRest.slice(promiseUnit.length).trim();
  const who = section(12);
  const tutorKinds = pairs(who.credentials);
  const tutorPhotos = TUTOR_PHOTOS.map((t) => ({
    src: t.src,
    kind: Math.max(
      0,
      tutorKinds.findIndex(([name]) => name === t.kind)
    ),
  }));
  const how = section(6);
  const doubts = section(13);
  /* the next cohort's answer: the one true when this page is drawn, and the ones after it, picked in the
     browser when asked. The server-drawn answer is what no-script visitors and crawlers see, so the page
     is drawn per visit (`dynamic` above), never once at build time, when it would freeze. */
  const asks = pairs(doubts.asks);
  const cohortAnswers = nextCohortAnswers(new Date());
  const cohortQuestion = nextCohortQuestion(asks);
  const receipts = section(14);
  return (
    <SitePage kind="home" drive="steps" className={`${litFonts} pv`}>
      <DayClock />
      <FlyFallback />

      {/* 1. The claim, on paper, the number cut out to the sunrise */}
      <section className="pv-open" id="claim" aria-labelledby="claim-h" data-hour="0 0.12">
        <PaperOpening>
          <div className="pv-say">
            <h1 id="claim-h">
              <span className="pv-l1">{before}</span>{" "}
              <span className="pv-num">
                <Cut>{gain}</Cut> <span className="pv-unit">{unit}</span>
              </span>{" "}
              <span className="pv-l3">{rest}</span>
            </h1>
            <p className="pv-source">{TRACK_RECORD.sourceLabel}</p>
            <div className="go-row">
              <Btn label={claim.button} href={ROUTES.signUp} />
              <a className="more" href={ROUTES.guarantee}>
                {SITE["guarantee link"]}
                <Arrow />
              </a>
            </div>
            <p className="fine">{claim["button note"]}</p>
          </div>
        </PaperOpening>
      </section>

      {/* through the zero: the opening's second sentence, met in the clouds */}
      <section className="sect pv-air" data-hour="0.16">
        <div className="mist" aria-hidden="true" />
        <div className="pv-lede-wrap">
          <p className="pv-lede fly">{claim.text}</p>
          {/* the promise in words, for anyone who stops here; the full offer comes at sunset */}
          <p className="pv-vow fly">
            <a className="more" href={ROUTES.guarantee}>
              {offer.headline}
              <Arrow />
            </a>
          </p>
        </div>
      </section>

      {/* 2. The proof, as the valley opens */}
      <section className="sect proof" id="proof" aria-labelledby="proof-h" data-hour="0.25">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <h2 className="fly" id="proof-h">
            {nums(proof.headline)}
          </h2>
          <p className="lede fly">{proof.text}</p>
        </div>
        <ul className="sr">
          {SCHOOLS.map((x) => (
            <li key={x.name}>{x.name}</li>
          ))}
        </ul>
        <Lanterns schools={SCHOOLS} />
      </section>

      {/* 3. Who teaches, late morning */}
      <section className="sect who" id="who" aria-labelledby="who-h" data-hour="0.38">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <h2 className="fly" id="who-h">
            {who.headline}
          </h2>
          <div className="fly pv-block">
            <TutorArc photos={tutorPhotos} kinds={tutorKinds} />
          </div>
        </div>
      </section>

      {/* 4. How we teach, midday over the fjord */}
      <section className="sect how" id="how" aria-labelledby="how-h" data-hour="0.52">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <h2 className="fly" id="how-h">
            {nums(how.headline)}
          </h2>
          <div className="fly pv-block">
            <Ways items={pairs(how.ways)} words={artWords(how["art words"])} />
          </div>
          <TextLink label={how["research link"]} href={ROUTES.research} />
        </div>
      </section>

      {/* 5. The receipts, in the afternoon on the coast */}
      <section
        className="sect receipts"
        id="receipts"
        aria-labelledby="receipts-h"
        data-hour="0.68"
      >
        <div className="mist" aria-hidden="true" />
        <div className="inner fly">
          <Receipts
            headline={receipts.headline}
            note={RECEIPTS_ARE_SAMPLES ? receipts["sample note"] : undefined}
            headingId="receipts-h"
            rows={RECEIPTS}
          />
        </div>
      </section>

      {/* 6. The offer at sunset: the paper again, its number cut out to the sun going down. The live page has
          it third; to put it back there, move this section up to just after #proof and set the hours: offer
          "0.27 0.33", who 0.42, how 0.56, receipts 0.72. The sections carry their own hours, so nothing else
          changes, but the sun then sets on the receipts instead of on the promise. */}
      <section className="pv-offer" id="offer" aria-labelledby="offer-h" data-hour="0.8 0.88">
        <div className="pv-hold">
          <PaperSheet className="fly">
            <div className="pv-promise">
              <h2 id="offer-h">
                <span className="pv-l1">{upTo}</span>{" "}
                <span className="pv-num">
                  <Cut>{promise}</Cut> <span className="pv-unit">{promiseUnit}</span>
                </span>{" "}
                <span className="pv-l3">{promiseTail}</span>
              </h2>
              <p className="pv-line">{offer.text}</p>
              <div className="pv-signed rv">
                <Signature name={SITE.logo} />
              </div>
            </div>
            <dl className="pv-terms">
              {pairs(offer.outcomes).map(([term, text]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
            <div className="pv-full">
              <TextLink label={offer.link} href={ROUTES.guarantee} />
            </div>
          </PaperSheet>
        </div>
      </section>

      {/* 7. Their doubts, after dark */}
      <section className="sect ask" id="ask" aria-labelledby="ask-h" data-hour="0.95">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <h2 className="fly" id="ask-h">
            {doubts.headline}
          </h2>
          <Doubts
            items={withNextCohort(asks, cohortAnswers[0].text)}
            timed={
              cohortQuestion ? { question: cohortQuestion, answers: cohortAnswers } : undefined
            }
            words={{
              label: doubts.label,
              box: doubts.box,
              typing: doubts.typing,
              delivered: doubts.delivered,
              read: doubts.read,
            }}
          />
        </div>
      </section>
    </SitePage>
  );
}
