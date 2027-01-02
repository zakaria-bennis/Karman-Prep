import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import PrivateSections from "@/components/site/private/PrivateSections";
import { ROUTES } from "@/components/site/routes";
import { formatPrice, MARCH_PROGRAM, PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { openPrograms } from "@/lib/reserve/programs";
import { centralDay } from "@/lib/dates/test-day";
import { liveWords } from "@/lib/live-words/load";
import "../styles/plans-phone.css";
import "../styles/private-wide.css";

export const metadata = pageMeta(
  ROUTES.private,
  "Online SAT tutor: private one-on-one lessons | Karman Prep",
  `One-on-one online SAT tutoring at the hours you choose, with a score guarantee. ${PRIVATE_PACKAGES.map((p) => `${p.hours} sessions for ${formatPrice(p.price)}`).join(", or ")}.`
);

/* In the home page's world, flying the high valleys at sunset. The date is read per request so the booking
   demo and the call form always start from today. */
export const dynamic = "force-dynamic";

export default async function PrivatePage() {
  // words put live from the Page Studio (src/lib/live-words): read before anything is drawn
  await liveWords();
  // today in Central, the site's one clock (src/lib/dates/test-day.ts): the UTC day is already
  // tomorrow from 6 pm Central
  const today = centralDay();
  return (
    <SitePage kind="lit" next="private" className={`sells ${litFonts}`}>
      <PrivateSections
        today={today}
        sat={openPrograms(new Date())[0]?.satDate ?? MARCH_PROGRAM.satDate}
      />
    </SitePage>
  );
}
