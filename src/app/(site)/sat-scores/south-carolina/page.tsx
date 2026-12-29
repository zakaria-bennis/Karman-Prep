import { notFound } from "next/navigation";
import { waits } from "@/components/site/routes";
import { articleMeta, StateArticlePage } from "@/components/site/states/state-article-page";
import { SOUTH_CAROLINA } from "@/lib/marketing/search/states/south-carolina";

/* Drawn on every visit: an SAT date that has passed leaves the article the next day. */
export const dynamic = "force-dynamic";
export const metadata = articleMeta(SOUTH_CAROLINA);

export default function SouthCarolinaPage() {
  // for when it has to be held again (HELD_PAGES)
  if (waits("/sat-scores/south-carolina")) notFound();
  return <StateArticlePage article={SOUTH_CAROLINA} />;
}
