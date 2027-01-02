// The FAQ page, in the home page's world: a chat that answers the questions people ask most, and any other
// (AskPage.tsx; founder, 2026-12-22), then the close. Words: site-copy.ts, section 71, with the message box's
// own from section 13. Styles: company.css.
import AskPage from "@/components/site/ask/AskPage";
import { ROUTES } from "@/components/site/routes";
import { CONTACT } from "@/lib/marketing/offer";
import { nextCohortAnswer, withNextCohort } from "@/lib/marketing/next-cohort";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import { openPrograms } from "@/lib/reserve/programs";
import { Close } from "./parts";

/** The topics in section 71, each a label holding its own questions, in the order of its "groups" line. */
const TOPICS = ["money", "promise", "classes", "start"] as const;

/** One topic's questions and answers, the next cohort's answer as it is at `now`. */
const topic = (t: (typeof TOPICS)[number], now: Date) =>
  withNextCohort(pairs(section(71)[t]), nextCohortAnswer(openPrograms(now), { closes: true }));

/** Every question and answer on the page, topic by topic. The FAQPage JSON-LD is built from the same list. */
export function faqItems(now: Date): [string, string][] {
  return TOPICS.flatMap((t) => topic(t, now));
}

export default function FaqSections({ now }: { now: Date }) {
  const f = section(71);
  const w = section(13);
  const names = list(f.groups);
  return (
    <>
      <section className="pg-hero fa-hero" id="top">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in co-in">
          <AskPage
            headline={f.headline}
            topics={TOPICS.map((t, i) => ({ name: names[i], items: topic(t, now) }))}
            email={CONTACT.general}
            person={{ ask: f.person, link: f["person link"], href: ROUTES.contact }}
            words={{
              label: f.label,
              box: f.box,
              send: w.send,
              typing: w.typing,
              busy: w.busy,
              broke: w.broke,
              offline: w.offline,
              note: w.note,
            }}
          />
        </div>
      </section>
      <Close id="start" headline={f["close headline"]} text={f["close text"]} button={f.button} />
    </>
  );
}
