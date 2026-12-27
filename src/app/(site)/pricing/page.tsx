import SitePage from "@/components/site/SitePage";
import { Arrow } from "@/components/site/parts";
import { section } from "@/lib/marketing/site-copy";
import PricingPage from "@/components/site/deal/PricingPage";
import { pricingData } from "@/components/site/deal/pricing-data";
import { litFonts } from "@/components/site/home/fonts";
import { fraunces } from "@/components/site/display-font";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { formatPrice, MARCH_PROGRAM, PRO_PLAN } from "@/lib/marketing/offer";
import { liveWords } from "@/lib/live-words/load";

export const metadata = pageMeta(
  ROUTES.pricing,
  "SAT prep cost: every plan and price | Karman Prep",
  `What SAT prep costs at Karman: self-study from ${formatPrice(Math.round(PRO_PLAN.year / 12))} a month on the yearly plan, live classes for ${formatPrice(MARCH_PROGRAM.price)} and private tutoring. All three come with a score guarantee.`
);

/* In the home page's world, on the SAT Program page's frame (founder, 2026-11-12). The landscape keeps
   travelling: pricing flies the stretch after About's. */
/* Read per request, so a cohort whose enrollment has closed drops off the card the next day. */
export const dynamic = "force-dynamic";

export default async function Pricing() {
  // words put live from the Page Studio (src/lib/live-words): read before anything is drawn
  await liveWords();
  const words = section(132);
  return (
    <SitePage kind="lit" next="pricing" className={`${litFonts} ${fraunces.variable}`}>
      <PricingPage
        {...pricingData(new Date())}
        after={
          <div className="lk-row">
            <a className="more" href={ROUTES.freeTest}>
              {words["test link"]}
              <Arrow />
            </a>
            <a className="more" href={ROUTES.satPrep}>
              {words["abroad link"]}
              <Arrow />
            </a>
          </div>
        }
      />
    </SitePage>
  );
}
