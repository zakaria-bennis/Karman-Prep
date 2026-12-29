import { notFound } from "next/navigation";
import { waits } from "@/components/site/routes";
import { articleMeta, StateArticlePage } from "@/components/site/states/state-article-page";
import { WEST_VIRGINIA } from "@/lib/marketing/search/states/west-virginia";

/* Drawn on every visit: an SAT date that has passed leaves the article the next day. */
export const dynamic = "force-dynamic";
export const metadata = articleMeta(WEST_VIRGINIA);

export default function WestVirginiaPage() {
  // for when it has to be held again (HELD_PAGES)
  if (waits("/sat-scores/west-virginia")) notFound();
  return <StateArticlePage article={WEST_VIRGINIA} />;
}
