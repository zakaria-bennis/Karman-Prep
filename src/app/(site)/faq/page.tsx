import SitePage from "@/components/site/SitePage";
import FaqSections, { faqItems } from "@/components/site/company/FaqSections";
import { litFonts } from "@/components/site/home/fonts";
import { jsonLd, pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { liveWords } from "@/lib/live-words/load";
import "../styles/more-wide.css";

export const metadata = pageMeta(
  ROUTES.faq,
  "SAT prep questions, answered | Karman Prep",
  "Answers about Karman's SAT prep: price, deposit, plans, classes, missed sessions, the guarantee and how to claim it."
);

/* Drawn on every visit, so "When does the next cohort start?" names a cohort still open (the same list
   Reserve sells from), in the page and in its JSON-LD. */
export const dynamic = "force-dynamic";

/* In the home page's world (founder, 2026-11-11). The FAQ flies the last stretch of the route, out over the
   sea at sunset. The JSON-LD lists exactly the questions the page
   shows. */
export default async function FaqPage() {
  // the message box's words are the home page's, which can be changed live (src/lib/live-words)
  await liveWords();
  const now = new Date();
  const schema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems(now).map(([q, a]) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
  return (
    <SitePage kind="lit" next="faq" className={`${litFonts} tight`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      <FaqSections now={now} />
    </SitePage>
  );
}
