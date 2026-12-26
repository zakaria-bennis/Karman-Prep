import SitePage from "@/components/site/SitePage";
import { fraunces } from "@/components/site/display-font";
import { litFonts } from "@/components/site/home/fonts";
import ProgramSections, { programWords } from "@/components/site/program/ProgramSections";
import { jsonLd, pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { formatPrice, MARCH_PROGRAM as MP } from "@/lib/marketing/offer";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { section } from "@/lib/marketing/site-copy";
import { siteOrigin } from "@/lib/marketing/public-pages";
import { openPrograms, type OpenProgram } from "@/lib/reserve/programs";
import { liveWords } from "@/lib/live-words/load";

export const metadata = pageMeta(
  ROUTES.program,
  `Live online SAT classes of up to ${MP.paidSeats} students | Karman Prep`,
  `A ${MP.weeks}-week online SAT course: ${MP.totalClasses} live classes with students at your level, ${MP.fullLengthTests} full-length practice tests and a score guarantee. ${formatPrice(MP.price)}.`
);

/* Drawn on every visit, from the cohorts whose registration is open right now (the same list Reserve
   sells from), so the clock and the start date never name a cohort that has closed (founder, 2026-12-08). */
export const dynamic = "force-dynamic";

/** The last day of a cohort: the Sunday of its final week */
const endOf = (startDate: string) =>
  new Date(Date.parse(`${startDate}T12:00:00Z`) + (MP.weeks * 7 - 1) * 864e5)
    .toISOString()
    .slice(0, 10);

function course(next: OpenProgram | undefined) {
  const opening = section(21).text;
  const starts = next && programWords([next])?.starts;
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: RESERVE.cohort,
    description: starts ? `${opening} ${starts}` : opening,
    provider: { "@type": "Organization", name: "Karman Prep", sameAs: siteOrigin() },
    offers: {
      "@type": "Offer",
      price: MP.price,
      priceCurrency: "USD",
      category: "Paid",
      url: `${siteOrigin()}${ROUTES.program}`,
    },
    // a course with no cohort open has no instance to list
    ...(next && {
      hasCourseInstance: {
        "@type": "CourseInstance",
        courseMode: "Online",
        // hours of live class in all, which a search engine asks for beside the dates
        courseWorkload: `PT${(MP.totalClasses * MP.classMinutes) / 60}H`,
        startDate: next.startDate,
        endDate: endOf(next.startDate),
      },
    }),
  };
}

/* The page is being rebuilt in the home page's world, one section at a time (founder, 2026-11-11). It flies
   the mountain valleys of the route, in full daylight. Its sections are in ProgramSections.tsx. */
export default async function ProgramPage() {
  // words put live from the Page Studio (src/lib/live-words): read before anything is drawn
  await liveWords();
  const cohorts = openPrograms(new Date());
  return (
    <SitePage kind="lit" next="program" className={`${litFonts} ${fraunces.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(course(cohorts[0]))} />
      <ProgramSections cohorts={cohorts} />
    </SitePage>
  );
}
