import type { CSSProperties } from "react";
import ClaimPill from "@/components/site/home/ClaimPill";
import AskBar from "@/components/site/ask/AskBar";
import Flock from "@/components/site/home/Flock";
import Guarantee from "@/components/site/home/Guarantee";
import HomeIntro from "@/components/site/home/intro/HomeIntro";
import { HeadWords, nums } from "@/components/site/home/Head";
import Lanterns from "@/components/site/home/Lanterns";
import Receipts from "@/components/site/home/Receipts";
import Ways from "@/components/site/home/Ways";
import { artWords } from "@/components/site/home/WayArt";
import TutorArc from "@/components/site/home/TutorArc";
import TutorMoon from "@/components/site/home/TutorMoon";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { jsonLd, pageMeta } from "@/components/site/meta";
import { Btn, TextLink } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { CONTACT, GUARANTEE, MARCH_PROGRAM, TRACK_RECORD, SOCIALS } from "@/lib/marketing/offer";
import { siteOrigin } from "@/lib/marketing/public-pages";
import { RECEIPTS, SHOW_RECEIPTS } from "@/lib/marketing/receipts";
import { SCHOOLS } from "@/lib/marketing/schools";
import { FOUNDER_AT, tutorsShown } from "@/lib/marketing/tutors";
import { pairs, section, SITE } from "@/lib/marketing/site-copy";
import { liveWords } from "@/lib/live-words/load";

/* Drawn on every visit, so words put live from the Page Studio reach the next visitor (src/lib/live-words:
   LIVE_PAGES, guarded by slots-pages.test.ts). Built once, the page would keep the words of the last
   deploy until the next one: the Worker's page cache is read only (open-next.config.ts). The cost per
   visit was measured on the built Worker (PR 328). */
export const dynamic = "force-dynamic";

/** What Karman is, for a search result and the page's own description. */
const ABOUT = `Online SAT prep with a score guarantee: live classes of up to ${MARCH_PROGRAM.paidSeats}, private tutoring and self-study. Start with a free level check and your own study plan.`;

export const metadata = pageMeta(
  ROUTES.home,
  "SAT prep and tutoring with a score guarantee | Karman Prep",
  ABOUT
);

/** The other ways people type the name, so a search for one of them finds the same company. */
const OTHER_NAMES = ["KarmanPrep", "Karman", "Karman SAT Prep"];

const org = () => {
  const url = siteOrigin();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "EducationalOrganization",
        "@id": `${url}/#karman`,
        name: "Karman Prep",
        alternateName: OTHER_NAMES,
        url,
        // the picture beside the name in a search, and the pages that are ours elsewhere
        logo: `${url}/brand/icon-512.png`,
        sameAs: Object.values(SOCIALS),
        email: CONTACT.general,
        description: ABOUT,
      },
      // the name a search shows above the address
      {
        "@type": "WebSite",
        name: "Karman Prep",
        alternateName: OTHER_NAMES,
        url,
        publisher: { "@id": `${url}/#karman` },
      },
    ],
  };
};

/** The headline in three pieces: the words before the number, the number's phrase, the words after. */
function splitClaim(headline: string): [string, string, string] {
  const m = headline.match(/^(.*?)(\d[\d,]*\s+points)(.*)$/);
  return m ? [m[1].trim(), m[2], m[3].trim()] : [headline, "", ""];
}

export default async function HomePage() {
  // words put live from the Page Studio (src/lib/live-words): read before anything is drawn
  await liveWords();
  const claim = section(1);
  const [before, number, after] = splitClaim(claim.headline);
  /* the full stop after the number stays with the pill, so it can never start a line */
  const mark = /^[.,!?]/.test(after) ? after[0] : "";
  const rest = after.slice(mark.length).trim();
  const words = before.split(" ").length;
  const gain = String(TRACK_RECORD.averageGain);
  const proof = section(9);
  const offer = section(10);
  const who = section(12);
  const tutors = tutorsShown(pairs(who.credentials));
  const how = section(6);
  const askWords = section(13);
  /* the conversation opens on a student's real situation and its answer, so the bar never sits empty */
  const askSample = pairs(askWords.opener)[0];
  const receipts = section(14);
  return (
    <SitePage kind="home" className={litFonts} opening={<HomeIntro />}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(org())} />

      {/* 1. The claim */}
      <section className="claim" id="claim">
        <Flock />
        <div className="mist" aria-hidden="true" />
        <div className="say">
          <h1>
            <HeadWords text={before} />{" "}
            {number ? (
              <span className="keep" style={{ "--i": words + 1 } as CSSProperties}>
                <ClaimPill>
                  <span className="num">{gain}</span> points
                </ClaimPill>
                {mark}
              </span>
            ) : null}{" "}
            <HeadWords text={rest} from={words + 2} />
          </h1>
          <div className="go-row">
            <Btn label={claim.button} href={ROUTES.start} />
          </div>
          <p className="fine when-out">{claim["button note"]}</p>
        </div>
      </section>

      {/* 2. The proof */}
      <section className="sect proof" id="proof" aria-labelledby="proof-h">
        <div className="mist" aria-hidden="true" />
        <div className="inner rv">
          <h2 id="proof-h">{nums(proof.headline)}</h2>
          <p className="lede">{proof.text}</p>
          <TextLink label={proof.link} href={ROUTES.collegeScores} />
        </div>
        <ul className="sr">
          {SCHOOLS.map((x) => (
            <li key={x.name}>{x.name}</li>
          ))}
        </ul>
        <Lanterns schools={SCHOOLS} />
      </section>

      {/* 3. The seven ways */}
      <section className="sect how" id="how" aria-labelledby="how-h">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <h2 className="rv" id="how-h">
            {nums(how.headline)}
          </h2>
          <Ways items={pairs(how.ways)} words={artWords(how["art words"])} />
          <div className="lk-row">
            <TextLink label={how["test link"]} href={ROUTES.freeTest} />
            <TextLink label={how["research link"]} href={ROUTES.research} />
          </div>
        </div>
      </section>

      {/* 4. The guarantee */}
      <section className="sect offer" id="offer" aria-labelledby="offer-h">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <div className="rv">
            <h2 id="offer-h">{nums(offer.headline)}</h2>
          </div>
          <Guarantee
            outcomes={pairs(offer.outcomes)}
            words={{
              line: offer.text,
              example: offer.example,
              signed: SITE.logo,
              stamp: `+${GUARANTEE.bands[0].private}`,
              stampUnit: offer["stamp unit"],
              stampRing: offer["stamp ring"],
            }}
          />
          <TextLink label={offer.link} href={ROUTES.guarantee} />
        </div>
      </section>

      {/* 5. The receipts: what students scored, and the texts behind it. Hidden on the live site until
          the rows are real students (receipts.ts) */}
      {SHOW_RECEIPTS ? (
        <section className="sect receipts" id="receipts" aria-labelledby="receipts-h">
          <div className="mist" aria-hidden="true" />
          <div className="inner">
            <Receipts headline={receipts.headline} headingId="receipts-h" rows={RECEIPTS} />
          </div>
        </section>
      ) : null}

      {/* 6. The tutors */}
      <section className="sect who" id="who" aria-labelledby="who-h">
        <div className="mist" aria-hidden="true" />
        <div className="inner">
          <h2 className="rv" id="who-h">
            {who.headline}
          </h2>
          <TutorArc tutors={tutors} />
          <TutorMoon tutors={tutors} first={FOUNDER_AT} />
        </div>
      </section>

      {/* 7. The FAQ: one message bar across the page, answered like a text */}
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
      </section>
    </SitePage>
  );
}
